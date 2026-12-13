using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Threading;
using MyCodeHub.Interop;
using MyCodeHub.Models;

namespace MyCodeHub.Windows;

/// <summary>
/// Always-on-top translucent draggable Main Floating Bubble:
/// 1-tap: Pause/Resume | 2-tap: Instant OCR | 3-tap: Continuous OCR | Right-click/Long-press: ROI Selector
/// </summary>
public sealed class MainBubbleWindow : Window
{
    private readonly Border _circle;
    private readonly TextBlock _iconText;
    private int _tapCount;
    private readonly DispatcherTimer _tapTimer;
    private readonly DispatcherTimer _longPressTimer;
    private Point _dragStart;
    private bool _moved;

    public event Action? SingleTapped;
    public event Action? DoubleTapped;
    public event Action? TripleTapped;
    public event Action? RoiRequested;

    public MainBubbleWindow(double left, double top)
    {
        Width = 60; Height = 60;
        Left = left; Top = top;
        WindowStyle = WindowStyle.None;
        AllowsTransparency = true;
        Topmost = true;
        ShowInTaskbar = false;
        Background = Brushes.Transparent;

        _iconText = new TextBlock
        {
            Text = "MCH",
            Foreground = Brushes.White,
            FontWeight = FontWeights.Bold,
            FontSize = 13,
            HorizontalAlignment = HorizontalAlignment.Center,
            VerticalAlignment = VerticalAlignment.Center
        };

        _circle = new Border
        {
            Width = 54, Height = 54,
            CornerRadius = new CornerRadius(27),
            Background = new SolidColorBrush(Color.FromArgb(225, 37, 99, 235)),
            BorderBrush = new SolidColorBrush(Color.FromRgb(147, 197, 253)),
            BorderThickness = new Thickness(2),
            Child = _iconText
        };
        Content = _circle;

        _tapTimer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(260) };
        _tapTimer.Tick += (_, _) =>
        {
            _tapTimer.Stop();
            int taps = _tapCount;
            _tapCount = 0;
            if (taps == 1) SingleTapped?.Invoke();
            else if (taps == 2) DoubleTapped?.Invoke();
            else if (taps >= 3) TripleTapped?.Invoke();
        };

        _longPressTimer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(550) };
        _longPressTimer.Tick += (_, _) =>
        {
            _longPressTimer.Stop();
            _tapTimer.Stop();
            _tapCount = 0;
            RoiRequested?.Invoke();
        };

        MouseLeftButtonDown += (_, e) =>
        {
            _moved = false;
            _dragStart = e.GetPosition(this);
            _longPressTimer.Start();
        };
        MouseMove += (_, e) =>
        {
            if (e.LeftButton == MouseButtonState.Pressed)
            {
                var pos = e.GetPosition(this);
                if (Math.Abs(pos.X - _dragStart.X) > 4 || Math.Abs(pos.Y - _dragStart.Y) > 4)
                {
                    _moved = true;
                    _longPressTimer.Stop();
                    DragMove();
                }
            }
        };
        MouseLeftButtonUp += (_, _) =>
        {
            _longPressTimer.Stop();
            if (_moved) return;
            _tapCount++;
            _tapTimer.Stop();
            _tapTimer.Start();
        };
        MouseRightButtonUp += (_, _) => RoiRequested?.Invoke();
    }

    public void UpdateVisualState(bool paused, bool continuousOcr)
    {
        if (paused)
        {
            _circle.Background = new SolidColorBrush(Color.FromArgb(225, 100, 116, 139));
            _iconText.Text = "II";
        }
        else if (continuousOcr)
        {
            _circle.Background = new SolidColorBrush(Color.FromArgb(230, 5, 150, 105));
            _iconText.Text = "OCR";
        }
        else
        {
            _circle.Background = new SolidColorBrush(Color.FromArgb(225, 37, 99, 235));
            _iconText.Text = "MCH";
        }
    }

    public void FlashConfirmedCheck()
    {
        string prev = _iconText.Text;
        _iconText.Text = "✓";
        var t = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(600) };
        t.Tick += (_, _) => { t.Stop(); _iconText.Text = prev; };
        t.Start();
    }

    public Win32Native.RECT GetScreenRect() => new()
    {
        Left = (int)Left,
        Top = (int)Top,
        Right = (int)(Left + Width),
        Bottom = (int)(Top + Height)
    };
}

/// <summary>
/// Always-on-top purple TC Bubble:
/// 1-tap: Wait Text ON/OFF | 2-tap #1/#2: Pick Click #1 / #2 | 3-tap: TC ROI | Right-click/Long-press: TC OCR Watcher
/// </summary>
public sealed class TeamCodeBubbleWindow : Window
{
    private readonly Border _circle;
    private readonly TextBlock _label;
    private int _tapCount;
    private int _pickToggle;
    private readonly DispatcherTimer _tapTimer;
    private readonly DispatcherTimer _longPressTimer;
    private Point _dragStart;
    private bool _moved;

    public event Action? ToggleWaitText;
    public event Action<int>? PickCoordinate; // 1 or 2
    public event Action? RoiRequested;
    public event Action? ToggleOcrWatcher;

    public TeamCodeBubbleWindow(double left, double top)
    {
        Width = 58; Height = 58;
        Left = left; Top = top;
        WindowStyle = WindowStyle.None;
        AllowsTransparency = true;
        Topmost = true;
        ShowInTaskbar = false;
        Background = Brushes.Transparent;

        _label = new TextBlock
        {
            Text = "TC",
            Foreground = Brushes.White,
            FontWeight = FontWeights.Bold,
            FontSize = 14,
            HorizontalAlignment = HorizontalAlignment.Center,
            VerticalAlignment = VerticalAlignment.Center
        };

        _circle = new Border
        {
            Width = 52, Height = 52,
            CornerRadius = new CornerRadius(26),
            Background = new SolidColorBrush(Color.FromArgb(230, 124, 58, 237)),
            BorderBrush = new SolidColorBrush(Color.FromRgb(216, 180, 254)),
            BorderThickness = new Thickness(2),
            Child = _label
        };
        Content = _circle;

        _tapTimer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(260) };
        _tapTimer.Tick += (_, _) =>
        {
            _tapTimer.Stop();
            int taps = _tapCount;
            _tapCount = 0;
            if (taps == 1) ToggleWaitText?.Invoke();
            else if (taps == 2)
            {
                _pickToggle = (_pickToggle % 2) + 1;
                PickCoordinate?.Invoke(_pickToggle);
            }
            else if (taps >= 3) RoiRequested?.Invoke();
        };

        _longPressTimer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(550) };
        _longPressTimer.Tick += (_, _) =>
        {
            _longPressTimer.Stop();
            _tapTimer.Stop();
            _tapCount = 0;
            ToggleOcrWatcher?.Invoke();
        };

        MouseLeftButtonDown += (_, e) =>
        {
            _moved = false;
            _dragStart = e.GetPosition(this);
            _longPressTimer.Start();
        };
        MouseMove += (_, e) =>
        {
            if (e.LeftButton == MouseButtonState.Pressed)
            {
                var pos = e.GetPosition(this);
                if (Math.Abs(pos.X - _dragStart.X) > 4 || Math.Abs(pos.Y - _dragStart.Y) > 4)
                {
                    _moved = true;
                    _longPressTimer.Stop();
                    DragMove();
                }
            }
        };
        MouseLeftButtonUp += (_, _) =>
        {
            _longPressTimer.Stop();
            if (_moved) return;
            _tapCount++;
            _tapTimer.Stop();
            _tapTimer.Start();
        };
        MouseRightButtonUp += (_, _) => ToggleOcrWatcher?.Invoke();
    }

    public Win32Native.RECT GetScreenRect() => new()
    {
        Left = (int)Left,
        Top = (int)Top,
        Right = (int)(Left + Width),
        Bottom = (int)(Top + Height)
    };
}

/// <summary>
/// Full virtual-screen transparent overlay to drag an ROI rectangle or pick a click coordinate.
/// </summary>
public sealed class RoiSelectorOverlay : Window
{
    public RoiSelectorOverlay(Action<RoiRect> onSelected, bool showWatchModes)
    {
        Left = SystemParameters.VirtualScreenLeft;
        Top = SystemParameters.VirtualScreenTop;
        Width = SystemParameters.VirtualScreenWidth;
        Height = SystemParameters.VirtualScreenHeight;
        WindowStyle = WindowStyle.None;
        AllowsTransparency = true;
        Topmost = true;
        Cursor = Cursors.Cross;
        Background = new SolidColorBrush(Color.FromArgb(60, 15, 23, 42));

        var canvas = new Canvas();
        var selectionBox = new Border
        {
            BorderBrush = Brushes.DeepSkyBlue,
            BorderThickness = new Thickness(2),
            Background = new SolidColorBrush(Color.FromArgb(40, 56, 189, 248)),
            Visibility = Visibility.Collapsed
        };
        canvas.Children.Add(selectionBox);
        Content = canvas;

        Point start = default;
        bool dragging = false;

        MouseLeftButtonDown += (_, e) =>
        {
            start = e.GetPosition(canvas);
            dragging = true;
            selectionBox.Visibility = Visibility.Visible;
            Canvas.SetLeft(selectionBox, start.X);
            Canvas.SetTop(selectionBox, start.Y);
            selectionBox.Width = 0;
            selectionBox.Height = 0;
        };

        MouseMove += (_, e) =>
        {
            if (!dragging) return;
            var cur = e.GetPosition(canvas);
            Canvas.SetLeft(selectionBox, Math.Min(start.X, cur.X));
            Canvas.SetTop(selectionBox, Math.Min(start.Y, cur.Y));
            selectionBox.Width = Math.Abs(cur.X - start.X);
            selectionBox.Height = Math.Abs(cur.Y - start.Y);
        };

        MouseLeftButtonUp += (_, _) =>
        {
            if (!dragging) return;
            dragging = false;
            var roi = new RoiRect
            {
                X = (int)(Left + Canvas.GetLeft(selectionBox)),
                Y = (int)(Top + Canvas.GetTop(selectionBox)),
                Width = (int)selectionBox.Width,
                Height = (int)selectionBox.Height,
                IsFullScreen = selectionBox.Width < 16 || selectionBox.Height < 16,
                Mode = WatchAreaMode.OcrAndText
            };
            Close();
            onSelected(roi);
        };

        KeyDown += (_, e) => { if (e.Key == Key.Escape) Close(); };
    }
}
