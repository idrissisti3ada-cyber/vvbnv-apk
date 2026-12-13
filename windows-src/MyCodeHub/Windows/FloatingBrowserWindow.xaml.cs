using System;
using System.IO;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Input;
using System.Windows.Media;
using Microsoft.Web.WebView2.Core;
using MyCodeHub.Interop;
using MyCodeHub.Models;
using MyCodeHub.Web;

namespace MyCodeHub.Windows;

public partial class FloatingBrowserWindow : Window
{
    public BrowserProfileConfig Profile { get; }
    private bool _isInitialized;
    private bool _isConfirmed;
    private EdgeBubbleWindow? _edgeBubble;

    public event EventHandler? ConfirmedNotification;
    public event EventHandler? WindowClosed;

    public FloatingBrowserWindow(BrowserProfileConfig profile)
    {
        InitializeComponent();
        Profile = profile;
        Left = profile.Left;
        Top = profile.Top;
        Width = profile.Width;
        Height = profile.Height;
        UrlBox.Text = profile.LastUrl;
        UpdateTitleBadge();
        Loaded += async (_, _) => await InitializeWebViewAsync();
        LocationChanged += (_, _) => { Profile.Left = Left; Profile.Top = Top; };
        SizeChanged += (_, _) => { Profile.Width = Width; Profile.Height = Height; };
    }

    private async Task InitializeWebViewAsync()
    {
        if (_isInitialized) return;
        string userDataFolder = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "MyCodeHub", "WebViewProfiles", Profile.Id);
        Directory.CreateDirectory(userDataFolder);

        var env = await CoreWebView2Environment.CreateAsync(null, userDataFolder);
        await WebView.EnsureCoreWebView2Async(env);
        _isInitialized = true;

        await WebView.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync(WebView2ScriptBridge.FastRedeemBootstrapScript);
        WebView.CoreWebView2.WebMessageReceived += OnWebMessageReceived;
        WebView.CoreWebView2.SourceChanged += (_, _) =>
        {
            Dispatcher.Invoke(() =>
            {
                UrlBox.Text = WebView.CoreWebView2.Source;
                Profile.LastUrl = UrlBox.Text;
                UpdateTitleBadge();
            });
        };

        WebView.CoreWebView2.Navigate(Profile.LastUrl);
    }

    private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        try
        {
            using var doc = JsonDocument.Parse(e.WebMessageAsJson);
            if (doc.RootElement.TryGetProperty("type", out var t) && t.GetString() == "confirmed")
            {
                Dispatcher.Invoke(() =>
                {
                    _isConfirmed = true;
                    UpdateTitleBadge();
                    _edgeBubble?.SetConfirmed(true);
                    ConfirmedNotification?.Invoke(this, EventArgs.Empty);
                });
            }
        }
        catch { }
    }

    public async Task ExecuteFastRedeemAsync(string code, SpeedPresetConfig speed)
    {
        if (!_isInitialized || WebView.CoreWebView2 is null) return;
        if (speed.InitialConfirmDelayMs > 0)
            await Task.Delay(speed.InitialConfirmDelayMs);

        string retriesJson = JsonSerializer.Serialize(speed.ConfirmRetryDelaysMs);
        string codeJson = JsonSerializer.Serialize(code);
        string call = $"window.__fastRedeem && window.__fastRedeem({codeJson}, {retriesJson});";

        await Dispatcher.InvokeAsync(async () =>
        {
            try
            {
                await WebView.CoreWebView2.ExecuteScriptAsync(call);
            }
            catch { }
        });
    }

    public bool MatchesTarget(CaseMode target)
    {
        string url = (Profile.LastUrl ?? string.Empty).ToLowerInvariant();
        return target switch
        {
            CaseMode.Shop2Game => url.Contains("shop2game"),
            CaseMode.GarenaFF => url.Contains("reward.ff") || url.Contains("garena"),
            _ => true
        };
    }

    public Win32Native.RECT GetScreenRect() => new()
    {
        Left = (int)Left,
        Top = (int)Top,
        Right = (int)(Left + Width),
        Bottom = (int)(Top + Height)
    };

    private void UpdateTitleBadge()
    {
        string host = Uri.TryCreate(Profile.LastUrl, UriKind.Absolute, out var uri) ? uri.Host : Profile.LastUrl;
        ProfileTitleText.Text = _isConfirmed ? $"P{Profile.Index} • {host} ✓" : $"P{Profile.Index} • {host}";
        ConfirmBadge.Background = new SolidColorBrush(_isConfirmed ? Color.FromRgb(22, 163, 74) : Color.FromRgb(51, 65, 85));
        FrameBorder.BorderBrush = new SolidColorBrush(_isConfirmed ? Color.FromRgb(34, 197, 94) : Color.FromRgb(51, 65, 85));
    }

    private void OnTitleDrag(object sender, MouseButtonEventArgs e)
    {
        if (e.LeftButton == MouseButtonState.Pressed) DragMove();
    }

    private void OnUrlKeyDown(object sender, KeyEventArgs e)
    {
        if (e.Key == Key.Enter) NavigateTo(UrlBox.Text);
    }

    private void OnGoClicked(object sender, RoutedEventArgs e) => NavigateTo(UrlBox.Text);
    private void OnLoadS2g(object sender, RoutedEventArgs e) => NavigateTo("https://shop2game.com");
    private void OnLoadFf(object sender, RoutedEventArgs e) => NavigateTo("https://reward.ff.garena.com");

    public void NavigateTo(string url)
    {
        if (!url.StartsWith("http", StringComparison.OrdinalIgnoreCase))
            url = "https://" + url;
        Profile.LastUrl = url;
        _isConfirmed = false;
        UpdateTitleBadge();
        if (_isInitialized) WebView.CoreWebView2.Navigate(url);
    }

    private async void OnManualFill(object sender, RoutedEventArgs e)
    {
        string? clip = Win32Native.GetClipboardTextFast();
        if (!string.IsNullOrWhiteSpace(clip))
        {
            await ExecuteFastRedeemAsync(clip.Trim(), SpeedPresetConfig.Get(SpeedTier.ExtremeUltraFast));
        }
    }

    public void MinimizeToBubble()
    {
        Hide();
        _edgeBubble ??= new EdgeBubbleWindow(Profile.Index, () => RestoreFromBubble());
        _edgeBubble.SetConfirmed(_isConfirmed);
        _edgeBubble.Show();
    }

    public void RestoreFromBubble()
    {
        _edgeBubble?.Hide();
        Show();
        Activate();
    }

    private void OnMinimizeToBubble(object sender, RoutedEventArgs e) => MinimizeToBubble();

    private void OnCloseClicked(object sender, RoutedEventArgs e)
    {
        _edgeBubble?.Close();
        Close();
        WindowClosed?.Invoke(this, EventArgs.Empty);
    }
}

public sealed class EdgeBubbleWindow : Window
{
    private readonly System.Windows.Controls.TextBlock _label;
    private readonly System.Windows.Controls.Border _pill;
    private readonly int _index;

    public EdgeBubbleWindow(int index, Action onRestore)
    {
        _index = index;
        Width = 64; Height = 36;
        WindowStyle = WindowStyle.None;
        AllowsTransparency = true;
        Topmost = true;
        Background = Brushes.Transparent;
        Left = 14;
        Top = 120 + (index - 1) * 44;

        _label = new System.Windows.Controls.TextBlock
        {
            Text = $"P{index}•1",
            Foreground = Brushes.White,
            FontWeight = FontWeights.Bold,
            FontSize = 12,
            HorizontalAlignment = HorizontalAlignment.Center,
            VerticalAlignment = VerticalAlignment.Center
        };

        _pill = new System.Windows.Controls.Border
        {
            CornerRadius = new CornerRadius(18),
            Background = new SolidColorBrush(Color.FromRgb(30, 41, 59)),
            BorderBrush = new SolidColorBrush(Color.FromRgb(59, 130, 246)),
            BorderThickness = new Thickness(1.5),
            Child = _label
        };

        Content = _pill;
        MouseLeftButtonUp += (_, _) => onRestore();
        MouseRightButtonDown += (_, _) => DragMove();
    }

    public void SetConfirmed(bool confirmed)
    {
        _label.Text = confirmed ? $"P{_index}✅" : $"P{_index}•1";
        _pill.Background = new SolidColorBrush(confirmed ? Color.FromRgb(22, 163, 74) : Color.FromRgb(30, 41, 59));
    }
}
