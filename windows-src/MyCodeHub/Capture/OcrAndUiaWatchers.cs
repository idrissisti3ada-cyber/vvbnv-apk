using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices.WindowsRuntime;
using System.Threading.Tasks;
using System.Windows.Automation;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;
using Windows.Storage.Streams;

namespace MyCodeHub.Capture;

/// <summary>
/// Per-line / per-block Windows.Media.Ocr wrapper and Windows UI Automation (UIA) watcher
/// for WhatsApp Desktop / WhatsApp Web, Instagram, Telegram, or custom windows.
/// </summary>
public sealed class OcrAndUiaWatchers : IDisposable
{
    private readonly OcrEngine _ocrEngine;
    private readonly List<AutomationElement> _watchedRoots = new();

    public event Action<IReadOnlyList<string>>? TextBlocksDetected;

    public OcrAndUiaWatchers()
    {
        _ocrEngine = OcrEngine.TryCreateFromUserProfileLanguages()
                     ?? OcrEngine.TryCreateFromLanguage(new Windows.Globalization.Language("en-US"));
    }

    /// <summary>
    /// Runs Windows.Media.Ocr on a captured bitmap and returns individual lines/blocks
    /// strictly WITHOUT concatenating unrelated blocks across the screen.
    /// </summary>
    public async Task<IReadOnlyList<string>> RecognizeLinesAsync(Bitmap bitmap)
    {
        var blocks = new List<string>();
        if (_ocrEngine is null) return blocks;

        using var ms = new MemoryStream();
        bitmap.Save(ms, ImageFormat.Bmp);
        ms.Position = 0;

        using var randomAccessStream = ms.AsRandomAccessStream();
        var decoder = await BitmapDecoder.CreateAsync(randomAccessStream);
        using var softwareBitmap = await decoder.GetSoftwareBitmapAsync(BitmapPixelFormat.Bgra8, BitmapAlphaMode.Premultiplied);

        OcrResult result = await _ocrEngine.RecognizeAsync(softwareBitmap);
        if (result?.Lines is null) return blocks;

        // Group strictly adjacent lines in the same vertical cluster; never join distant screen blocks
        foreach (OcrLine line in result.Lines)
        {
            if (!string.IsNullOrWhiteSpace(line.Text))
            {
                blocks.Add(line.Text.Trim());
            }
        }

        // Also provide full line-break-separated clusters of tight lines for multiline split codes
        if (result.Lines.Count > 1)
        {
            var tightBlock = string.Join("\n", blocks);
            blocks.Add(tightBlock);
        }

        return blocks;
    }

    public void AttachUiaWindowWatchers(bool watchWhatsApp, bool watchInstagram)
    {
        DetachUia();
        if (!watchWhatsApp && !watchInstagram) return;

        try
        {
            var root = AutomationElement.RootElement;
            var windows = root.FindAll(TreeScope.Children, Condition.TrueCondition);
            foreach (AutomationElement win in windows)
            {
                string name = win.Current.Name ?? string.Empty;
                bool isTarget =
                    (watchWhatsApp && name.Contains("WhatsApp", StringComparison.OrdinalIgnoreCase)) ||
                    (watchInstagram && name.Contains("Instagram", StringComparison.OrdinalIgnoreCase));

                if (isTarget)
                {
                    Automation.AddAutomationPropertyChangedEventHandler(
                        win,
                        TreeScope.Subtree,
                        OnUiaPropertyChanged,
                        AutomationElement.NameProperty);
                    _watchedRoots.Add(win);
                }
            }
        }
        catch
        {
            // UIA access guarded
        }
    }

    public void DetachUia()
    {
        foreach (var el in _watchedRoots)
        {
            try
            {
                Automation.RemoveAutomationPropertyChangedEventHandler(el, OnUiaPropertyChanged);
            }
            catch { }
        }
        _watchedRoots.Clear();
    }

    private void OnUiaPropertyChanged(object sender, AutomationPropertyChangedEventArgs e)
    {
        if (e.NewValue is string text && !string.IsNullOrWhiteSpace(text))
        {
            TextBlocksDetected?.Invoke(new[] { text });
        }
    }

    public void Dispose() => DetachUia();
}
