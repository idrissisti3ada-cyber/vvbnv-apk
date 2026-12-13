using System;
using System.Collections.Generic;
using System.Linq;
using System.Media;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Interop;
using System.Windows.Threading;
using Microsoft.Win32;
using MyCodeHub.Capture;
using MyCodeHub.Extraction;
using MyCodeHub.Interop;
using MyCodeHub.Models;
using MyCodeHub.Security;

namespace MyCodeHub.Windows;

public partial class MainWindow : Window
{
    private readonly EncryptedVaultService _vaultService;
    private readonly AccessKeyService _keyService;
    private readonly VaultPayload _vault;
    private readonly bool _isAdmin;

    private readonly CodeExtractor _extractor = new();
    private readonly DxgiScreenDiffWatcher _mainOcrDiff = new();
    private readonly DxgiScreenDiffWatcher _tcOcrDiff = new();
    private readonly OcrAndUiaWatchers _uiaOcr = new();
    private readonly List<FloatingBrowserWindow> _openBrowsers = new();
    private readonly DispatcherTimer _expiryTimer = new() { Interval = TimeSpan.FromSeconds(5) };

    private MainBubbleWindow? _mainBubble;
    private TeamCodeBubbleWindow? _tcBubble;
    private HwndSource? _hwndSource;
    private int _roundRobinIndex;

    public event EventHandler<string?>? SessionLocked;

    public MainWindow(EncryptedVaultService vaultService, AccessKeyService keyService, VaultPayload vault, bool isAdmin)
    {
        InitializeComponent();
        _vaultService = vaultService;
        _keyService = keyService;
        _vault = vault;
        _isAdmin = isAdmin;

        if (_isAdmin)
        {
            AdminTab.Visibility = Visibility.Visible;
            RefreshAdminKeysList();
        }

        LoadVaultIntoUi();
        SetupWatchersAndBubbles();

        _expiryTimer.Tick += (_, _) => CheckLicenseExpiry();
        _expiryTimer.Start();

        SourceInitialized += (_, _) =>
        {
            var helper = new WindowInteropHelper(this);
            _hwndSource = HwndSource.FromHwnd(helper.Handle);
            _hwndSource?.AddHook(WndProc);
            Win32Native.AddClipboardFormatListener(helper.Handle);
        };

        Closed += (_, _) => CleanupResources();
    }

    private void LoadVaultIntoUi()
    {
        RbS2g.IsChecked = _vault.CaseMode == CaseMode.Shop2Game;
        RbFf.IsChecked = _vault.CaseMode == CaseMode.GarenaFF;
        RbBoth.IsChecked = _vault.CaseMode == CaseMode.Both;
        SpeedCombo.SelectedIndex = (int)_vault.SpeedTier;
        ChkWhatsApp.IsChecked = _vault.WatchWhatsApp;
        ChkInstagram.IsChecked = _vault.WatchInstagram;
        ChkContinuousOcr.IsChecked = _vault.WatchContinuousOcr;
        ChkNoRepeat.IsChecked = _vault.DistributionMode == DistributionMode.AllPagesNoRepeat;
        ChkTcWaitText.IsChecked = _vault.TeamCodeWaitText;
        ChkTcOcr.IsChecked = _vault.TeamCodeOcrWatch;
        TcX1.Text = _vault.TeamCodeClick1.X.ToString();
        TcY1.Text = _vault.TeamCodeClick1.Y.ToString();
        TcX2.Text = _vault.TeamCodeClick2.X.ToString();
        TcY2.Text = _vault.TeamCodeClick2.Y.ToString();
        ChkSound.IsChecked = _vault.SoundOnCopy;
        ChkAutoPaste.IsChecked = _vault.AutoPasteAndConfirm;
        ChkStartup.IsChecked = _vault.LaunchOnStartup;
        SessionBanner.Text = _isAdmin
            ? "Admin Session • Vault Encrypted (DPAPI + AES-256-GCM)"
            : $"Key {_vault.ActiveSession?.ActiveKeyId} • Expires {_vault.ActiveSession?.ExpiresAtUtc?.ToLocalTime():g}";
    }

    private void SetupWatchersAndBubbles()
    {
        _mainBubble = new MainBubbleWindow(_vault.MainBubbleLeft, _vault.MainBubbleTop);
        _mainBubble.SingleTapped += () =>
        {
            _vault.IsPaused = !_vault.IsPaused;
            _mainBubble.UpdateVisualState(_vault.IsPaused, _vault.WatchContinuousOcr);
            _vaultService.Save(_vault);
        };
        _mainBubble.DoubleTapped += () => _ = RunInstantOcrAsync();
        _mainBubble.TripleTapped += () =>
        {
            ChkContinuousOcr.IsChecked = !(ChkContinuousOcr.IsChecked ?? false);
        };
        _mainBubble.RoiRequested += () => OnSelectMainRoi(this, new RoutedEventArgs());
        _mainBubble.UpdateVisualState(_vault.IsPaused, _vault.WatchContinuousOcr);
        _mainBubble.Show();

        _tcBubble = new TeamCodeBubbleWindow(_vault.TeamCodeBubbleLeft, _vault.TeamCodeBubbleTop);
        _tcBubble.ToggleWaitText += () => ChkTcWaitText.IsChecked = !(ChkTcWaitText.IsChecked ?? false);
        _tcBubble.RoiRequested += () => new RoiSelectorOverlay(roi => { _vault.TeamCodeRoi = roi; _vaultService.Save(_vault); }, false).Show();
        _tcBubble.ToggleOcrWatcher += () => ChkTcOcr.IsChecked = !(ChkTcOcr.IsChecked ?? false);
        _tcBubble.Show();

        _mainOcrDiff.DirtyFrameCaptured += async bmp =>
        {
            using (bmp)
            {
                if (_vault.IsPaused) return;
                var lines = await _uiaOcr.RecognizeLinesAsync(bmp);
                await ProcessIncomingTextBlocksAsync(lines);
            }
        };

        _tcOcrDiff.DirtyFrameCaptured += async bmp =>
        {
            using (bmp)
            {
                var lines = await _uiaOcr.RecognizeLinesAsync(bmp);
                ProcessTeamCodeBlocks(lines);
            }
        };

        _uiaOcr.TextBlocksDetected += async blocks =>
        {
            if (!_vault.IsPaused) await ProcessIncomingTextBlocksAsync(blocks);
            if (_vault.TeamCodeEnabled && _vault.TeamCodeWaitText) ProcessTeamCodeBlocks(blocks);
        };

        RefreshWatcherLoops();
    }

    private IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        if (msg == Win32Native.WM_CLIPBOARDUPDATE)
        {
            string? clip = Win32Native.GetClipboardTextFast();
            if (!string.IsNullOrWhiteSpace(clip))
            {
                if (_vault.TeamCodeEnabled && _vault.TeamCodeWaitText)
                {
                    ProcessTeamCodeBlocks(new[] { clip });
                }
            }
        }
        return IntPtr.Zero;
    }

    private void RefreshWatcherLoops()
    {
        _uiaOcr.AttachUiaWindowWatchers(_vault.WatchWhatsApp, _vault.WatchInstagram);
        var speed = SpeedPresetConfig.Get(_vault.SpeedTier);

        if (_vault.WatchContinuousOcr)
        {
            _mainOcrDiff.Start(() => _vault.MainRoi, GetExcludedScreenRects, () => speed.OcrIntervalMs, speed.ElevateThreads);
        }
        else
        {
            _mainOcrDiff.Stop();
        }

        if (_vault.TeamCodeEnabled && _vault.TeamCodeOcrWatch)
        {
            _tcOcrDiff.Start(() => _vault.TeamCodeRoi, GetExcludedScreenRects, () => 40, true);
        }
        else
        {
            _tcOcrDiff.Stop();
        }
    }

    private IReadOnlyList<Win32Native.RECT> GetExcludedScreenRects()
    {
        var list = new List<Win32Native.RECT>();
        Dispatcher.Invoke(() =>
        {
            if (_mainBubble is not null) list.Add(_mainBubble.GetScreenRect());
            if (_tcBubble is not null) list.Add(_tcBubble.GetScreenRect());
            foreach (var b in _openBrowsers) list.Add(b.GetScreenRect());
        });
        return list;
    }

    private async Task RunInstantOcrAsync()
    {
        using var bmp = _mainOcrDiff.CaptureOnceNow(_vault.MainRoi, GetExcludedScreenRects());
        var lines = await _uiaOcr.RecognizeLinesAsync(bmp);
        await ProcessIncomingTextBlocksAsync(lines);
    }

    private async Task ProcessIncomingTextBlocksAsync(IReadOnlyList<string> blocks)
    {
        var raw = CodeExtractor.ExtractFromBlocks(blocks, _vault.CaseMode);
        var fresh = _extractor.FilterNewUnseenCodes(raw, _vault.DistributionMode, _vault.NoRepeatProcessedCodes);
        if (fresh.Count == 0) return;

        var prioritized = CodeExtractor.ApplyPriorityOrderOnce(fresh, _vault.CustomPriorityOrder);
        Win32Native.SetClipboardTextFast(prioritized[0].Code);

        await Dispatcher.InvokeAsync(() =>
        {
            _mainBubble?.FlashConfirmedCheck();
            if (_vault.SoundOnCopy) SystemSounds.Asterisk.Play();
        });

        if (!_vault.AutoPasteAndConfirm || _openBrowsers.Count == 0) return;

        var speed = SpeedPresetConfig.Get(_vault.SpeedTier);
        if (_vault.DistributionMode == DistributionMode.OneCodePerPage)
        {
            var matching = _openBrowsers.Where(b => b.MatchesTarget(prioritized[0].TargetPlatform)).ToList();
            if (matching.Count == 0) return;

            if (prioritized.Count == 1)
            {
                var target = matching[_roundRobinIndex % matching.Count];
                _roundRobinIndex++;
                await target.ExecuteFastRedeemAsync(prioritized[0].Code, speed);
            }
            else
            {
                var tasks = new List<Task>();
                int count = Math.Min(prioritized.Count, matching.Count);
                for (int i = 0; i < count; i++)
                {
                    tasks.Add(matching[i].ExecuteFastRedeemAsync(prioritized[i].Code, speed));
                }
                await Task.WhenAll(tasks);
            }
        }
        else
        {
            // All Pages • No Repeat staggered parallel waves
            var queue = new Queue<ExtractedCodeItem>(prioritized);
            while (queue.Count > 0)
            {
                var waveTasks = new List<Task>();
                foreach (var browser in _openBrowsers)
                {
                    if (queue.Count == 0) break;
                    var next = queue.Peek();
                    if (!browser.MatchesTarget(next.TargetPlatform)) continue;
                    queue.Dequeue();
                    _vault.NoRepeatProcessedCodes.Add(next.Code);
                    waveTasks.Add(browser.ExecuteFastRedeemAsync(next.Code, speed));
                }
                if (waveTasks.Count == 0) break;
                await Task.WhenAll(waveTasks);
                if (queue.Count > 0) await Task.Delay(speed.WaveStaggerMs);
            }
            _vaultService.Save(_vault);
        }
    }

    private void ProcessTeamCodeBlocks(IReadOnlyList<string> blocks)
    {
        var codes = _extractor.FilterNewTeamCodes(CodeExtractor.ExtractTeamCodes(blocks));
        if (codes.Count == 0) return;
        Win32Native.SetClipboardTextFast(codes[0]);
        if (_vault.TeamCodeClick1.IsSet && _vault.TeamCodeClick2.IsSet)
        {
            Win32Native.ExecuteTeamCodeClickSequence(
                _vault.TeamCodeClick1.X, _vault.TeamCodeClick1.Y,
                _vault.TeamCodeClick2.X, _vault.TeamCodeClick2.Y,
                _vault.TeamCodeDelayMs);
        }
    }

    private void CheckLicenseExpiry()
    {
        if (_vault.ActiveSession is { IsAdmin: false, ExpiresAtUtc: { } exp } && exp <= DateTimeOffset.UtcNow)
        {
            _expiryTimer.Stop();
            _vault.ActiveSession = null;
            _vaultService.Save(_vault);
            CleanupResources();
            SessionLocked?.Invoke(this, "Your timed access key has expired. Enter a new key to continue.");
        }
    }

    private void OnCaseModeChanged(object sender, RoutedEventArgs e)
    {
        if (!IsLoaded) return;
        _vault.CaseMode = RbS2g.IsChecked == true ? CaseMode.Shop2Game :
                          RbFf.IsChecked == true ? CaseMode.GarenaFF : CaseMode.Both;
        _vaultService.Save(_vault);
    }

    private void OnSpeedChanged(object sender, SelectionChangedEventArgs e)
    {
        if (!IsLoaded) return;
        _vault.SpeedTier = (SpeedTier)Math.Clamp(SpeedCombo.SelectedIndex, 0, 3);
        _vaultService.Save(_vault);
        RefreshWatcherLoops();
    }

    private void OnWatchersChanged(object sender, RoutedEventArgs e)
    {
        if (!IsLoaded) return;
        _vault.WatchWhatsApp = ChkWhatsApp.IsChecked == true;
        _vault.WatchInstagram = ChkInstagram.IsChecked == true;
        _vault.WatchContinuousOcr = ChkContinuousOcr.IsChecked == true;
        _vault.DistributionMode = ChkNoRepeat.IsChecked == true ? DistributionMode.AllPagesNoRepeat : DistributionMode.OneCodePerPage;
        _mainBubble?.UpdateVisualState(_vault.IsPaused, _vault.WatchContinuousOcr);
        _vaultService.Save(_vault);
        RefreshWatcherLoops();
    }

    private void OnSelectMainRoi(object sender, RoutedEventArgs e) =>
        new RoiSelectorOverlay(roi => { _vault.MainRoi = roi; _vaultService.Save(_vault); }, true).Show();

    private void OnResetMainRoi(object sender, RoutedEventArgs e)
    {
        _vault.MainRoi = new RoiRect { IsFullScreen = true };
        _vaultService.Save(_vault);
    }

    private async void OnInstantOcr(object sender, RoutedEventArgs e) => await RunInstantOcrAsync();

    private void OnResetNoRepeat(object sender, RoutedEventArgs e)
    {
        _vault.NoRepeatProcessedCodes.Clear();
        _extractor.ClearSessionCache();
        _vaultService.Save(_vault);
    }

    private void OnTcToggleChanged(object sender, RoutedEventArgs e)
    {
        if (!IsLoaded) return;
        _vault.TeamCodeWaitText = ChkTcWaitText.IsChecked == true;
        _vault.TeamCodeOcrWatch = ChkTcOcr.IsChecked == true;
        _vaultService.Save(_vault);
        RefreshWatcherLoops();
    }

    private void OnSaveTcCoords(object sender, RoutedEventArgs e)
    {
        if (int.TryParse(TcX1.Text, out int x1) && int.TryParse(TcY1.Text, out int y1))
        {
            _vault.TeamCodeClick1 = new PointCoord { X = x1, Y = y1, IsSet = true };
        }
        if (int.TryParse(TcX2.Text, out int x2) && int.TryParse(TcY2.Text, out int y2))
        {
            _vault.TeamCodeClick2 = new PointCoord { X = x2, Y = y2, IsSet = true };
        }
        _vaultService.Save(_vault);
    }

    private void OnTestTcTaps(object sender, RoutedEventArgs e)
    {
        OnSaveTcCoords(sender, e);
        if (_vault.TeamCodeClick1.IsSet && _vault.TeamCodeClick2.IsSet)
        {
            Win32Native.ExecuteTeamCodeClickSequence(
                _vault.TeamCodeClick1.X, _vault.TeamCodeClick1.Y,
                _vault.TeamCodeClick2.X, _vault.TeamCodeClick2.Y,
                _vault.TeamCodeDelayMs);
        }
    }

    private void OnTcDelayChanged(object sender, SelectionChangedEventArgs e)
    {
        if (!IsLoaded) return;
        if (TcDelayCombo.SelectedItem is ComboBoxItem item && int.TryParse(item.Content?.ToString(), out int ms))
        {
            _vault.TeamCodeDelayMs = ms;
            _vaultService.Save(_vault);
        }
    }

    private void LaunchProfileBrowser(int index, string url)
    {
        var profile = _vault.BrowserProfiles.FirstOrDefault(p => p.Index == index);
        if (profile is null) return;
        profile.LastUrl = url;
        var win = new FloatingBrowserWindow(profile);
        win.WindowClosed += (_, _) => { _openBrowsers.Remove(win); RefreshTabsList(); };
        _openBrowsers.Add(win);
        win.Show();
        RefreshTabsList();
    }

    private void RefreshTabsList()
    {
        OpenTabsList.Items.Clear();
        foreach (var b in _openBrowsers)
            OpenTabsList.Items.Add($"P{b.Profile.Index} ({b.Profile.Name}) — {b.Profile.LastUrl}");
    }

    private void OnFloatP1S2g(object sender, RoutedEventArgs e) => LaunchProfileBrowser(1, "https://shop2game.com");
    private void OnFloatP2Ff(object sender, RoutedEventArgs e) => LaunchProfileBrowser(2, "https://reward.ff.garena.com");

    private void OnAddProfile(object sender, RoutedEventArgs e)
    {
        if (_vault.BrowserProfiles.Count >= 8) return;
        int idx = _vault.BrowserProfiles.Count + 1;
        _vault.BrowserProfiles.Add(new BrowserProfileConfig { Index = idx, Id = $"profile-{idx}", Name = $"Account {idx}" });
        _vaultService.Save(_vault);
    }

    private void OnCloseAllBrowsers(object sender, RoutedEventArgs e)
    {
        foreach (var b in _openBrowsers.ToList()) b.Close();
        _openBrowsers.Clear();
        RefreshTabsList();
    }

    private void OnSettingsChanged(object sender, RoutedEventArgs e)
    {
        if (!IsLoaded) return;
        _vault.SoundOnCopy = ChkSound.IsChecked == true;
        _vault.AutoPasteAndConfirm = ChkAutoPaste.IsChecked == true;
        _vault.LaunchOnStartup = ChkStartup.IsChecked == true;
        ApplyStartupRegistry(_vault.LaunchOnStartup);
        _vaultService.Save(_vault);
    }

    private static void ApplyStartupRegistry(bool enabled)
    {
        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\Run", true);
            if (key is null) return;
            if (enabled && Environment.ProcessPath is { } exe) key.SetValue("MyCodeHub", $"\"{exe}\"");
            else key.DeleteValue("MyCodeHub", false);
        }
        catch { }
    }

    private void OnGenerateKey(object sender, RoutedEventArgs e)
    {
        long seconds = 3600;
        if (AdminDurationCombo.SelectedItem is ComboBoxItem item && long.TryParse(item.Tag?.ToString(), out long s))
            seconds = s;
        var rec = _keyService.GenerateKey(_vault, seconds == 0, seconds, AdminKeyLabelBox.Text);
        _vaultService.Save(_vault);
        Win32Native.SetClipboardTextFast(rec.Token);
        RefreshAdminKeysList();
    }

    private void RefreshAdminKeysList()
    {
        AdminKeysList.Items.Clear();
        foreach (var k in _vault.IssuedKeys)
            AdminKeysList.Items.Add($"[{k.Status}] {k.Token} | {(string.IsNullOrWhiteSpace(k.Label) ? "No label" : k.Label)}");
    }

    private void OnWipeVaultExit(object sender, RoutedEventArgs e)
    {
        _vaultService.WipeVault();
        Application.Current.Shutdown();
    }

    private void OnOpenGuide(object sender, RoutedEventArgs e)
    {
        MessageBox.Show(
            "MyCode Hub Guide • دليل الاستخدام\n\n1. Main Bubble: 1-Tap Pause/Resume, 2-Tap Instant OCR, 3-Tap Continuous OCR, Right-Click ROI.\n2. TC Bubble: 1-Tap Wait Text, 2-Tap Pick Click #1/#2, 3-Tap TC ROI, Right-Click TC OCR.",
            "Guide • دليل",
            MessageBoxButton.OK,
            MessageBoxImage.Information);
    }

    private void OnLockApp(object sender, RoutedEventArgs e)
    {
        _vault.ActiveSession = null;
        _vaultService.Save(_vault);
        CleanupResources();
        SessionLocked?.Invoke(this, null);
    }

    private void CleanupResources()
    {
        _expiryTimer.Stop();
        _mainOcrDiff.Dispose();
        _tcOcrDiff.Dispose();
        _uiaOcr.Dispose();
        _mainBubble?.Close();
        _tcBubble?.Close();
        foreach (var b in _openBrowsers.ToList()) b.Close();
        _openBrowsers.Clear();
        if (_hwndSource is not null)
        {
            Win32Native.RemoveClipboardFormatListener(_hwndSource.Handle);
            _hwndSource.RemoveHook(WndProc);
        }
    }
}
