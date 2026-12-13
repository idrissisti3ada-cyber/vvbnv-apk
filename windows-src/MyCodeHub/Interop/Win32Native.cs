using System;
using System.Diagnostics;
using System.Runtime.InteropServices;

namespace MyCodeHub.Interop;

public static class Win32Native
{
    public const int WM_CLIPBOARDUPDATE = 0x031D;
    public const uint CF_UNICODETEXT = 13;

    public const uint GMEM_MOVEABLE = 0x0002;
    public const uint INPUT_MOUSE = 0;
    public const uint MOUSEEVENTF_MOVE = 0x0001;
    public const uint MOUSEEVENTF_LEFTDOWN = 0x0002;
    public const uint MOUSEEVENTF_LEFTUP = 0x0004;
    public const uint MOUSEEVENTF_VIRTUALDESK = 0x4000;
    public const uint MOUSEEVENTF_ABSOLUTE = 0x8000;

    public const int SM_XVIRTUALSCREEN = 76;
    public const int SM_YVIRTUALSCREEN = 77;
    public const int SM_CXVIRTUALSCREEN = 78;
    public const int SM_CYVIRTUALSCREEN = 79;

    [StructLayout(LayoutKind.Sequential)]
    public struct INPUT
    {
        public uint type;
        public InputUnion u;
    }

    [StructLayout(LayoutKind.Explicit)]
    public struct InputUnion
    {
        [FieldOffset(0)] public MOUSEINPUT mi;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct MOUSEINPUT
    {
        public int dx;
        public int dy;
        public uint mouseData;
        public uint dwFlags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct POINT
    {
        public int X;
        public int Y;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct RECT
    {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool AddClipboardFormatListener(IntPtr hwnd);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool RemoveClipboardFormatListener(IntPtr hwnd);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool OpenClipboard(IntPtr hWndNewOwner);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool EmptyClipboard();

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool CloseClipboard();

    [DllImport("user32.dll", SetLastError = true)]
    public static extern IntPtr SetClipboardData(uint uFormat, IntPtr hMem);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern IntPtr GetClipboardData(uint uFormat);

    [DllImport("user32.dll")]
    public static extern bool IsClipboardFormatAvailable(uint format);

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern IntPtr GlobalAlloc(uint uFlags, UIntPtr dwBytes);

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern IntPtr GlobalLock(IntPtr hMem);

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool GlobalUnlock(IntPtr hMem);

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern IntPtr GlobalFree(IntPtr hMem);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

    [DllImport("user32.dll")]
    public static extern int GetSystemMetrics(int nIndex);

    [DllImport("user32.dll")]
    public static extern bool GetCursorPos(out POINT lpPoint);

    [DllImport("user32.dll")]
    public static extern IntPtr MonitorFromPoint(POINT pt, uint dwFlags);

    [DllImport("winmm.dll")]
    public static extern uint timeBeginPeriod(uint uPeriod);

    [DllImport("winmm.dll")]
    public static extern uint timeEndPeriod(uint uPeriod);

    [DllImport("kernel32.dll")]
    public static extern IntPtr GetCurrentThread();

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool SetThreadPriority(IntPtr hThread, int nPriority);

    public const int THREAD_PRIORITY_ABOVE_NORMAL = 1;
    public const int THREAD_PRIORITY_HIGHEST = 2;

    /// <summary>
    /// Writes text to the Windows clipboard atomically with zero .NET retry loop overhead.
    /// </summary>
    public static bool SetClipboardTextFast(string text)
    {
        if (string.IsNullOrEmpty(text)) return false;

        int byteCount = (text.Length + 1) * sizeof(char);
        IntPtr hGlobal = GlobalAlloc(GMEM_MOVEABLE, (UIntPtr)byteCount);
        if (hGlobal == IntPtr.Zero) return false;

        IntPtr target = GlobalLock(hGlobal);
        if (target == IntPtr.Zero)
        {
            GlobalFree(hGlobal);
            return false;
        }

        try
        {
            Marshal.Copy(text.ToCharArray(), 0, target, text.Length);
            Marshal.WriteInt16(target, text.Length * sizeof(char), 0);
        }
        finally
        {
            GlobalUnlock(hGlobal);
        }

        for (int attempt = 0; attempt < 4; attempt++)
        {
            if (OpenClipboard(IntPtr.Zero))
            {
                try
                {
                    EmptyClipboard();
                    if (SetClipboardData(CF_UNICODETEXT, hGlobal) != IntPtr.Zero)
                    {
                        return true;
                    }
                }
                finally
                {
                    CloseClipboard();
                }
            }
            Thread.SpinWait(500);
        }

        GlobalFree(hGlobal);
        return false;
    }

    public static string? GetClipboardTextFast()
    {
        if (!IsClipboardFormatAvailable(CF_UNICODETEXT)) return null;
        if (!OpenClipboard(IntPtr.Zero)) return null;
        try
        {
            IntPtr handle = GetClipboardData(CF_UNICODETEXT);
            if (handle == IntPtr.Zero) return null;
            IntPtr ptr = GlobalLock(handle);
            if (ptr == IntPtr.Zero) return null;
            try
            {
                return Marshal.PtrToStringUni(ptr);
            }
            finally
            {
                GlobalUnlock(handle);
            }
        }
        finally
        {
            CloseClipboard();
        }
    }

    /// <summary>
    /// Converts virtual desktop pixel coordinates (multi-monitor & PerMonitorV2 DPI aware)
    /// into normalized 0..65535 SendInput coordinates.
    /// </summary>
    public static (int NormX, int NormY) ToVirtualDesktopAbsolute(int pixelX, int pixelY)
    {
        int vx = GetSystemMetrics(SM_XVIRTUALSCREEN);
        int vy = GetSystemMetrics(SM_YVIRTUALSCREEN);
        int vw = Math.Max(1, GetSystemMetrics(SM_CXVIRTUALSCREEN));
        int vh = Math.Max(1, GetSystemMetrics(SM_CYVIRTUALSCREEN));

        int nx = (int)Math.Round(((pixelX - vx) * 65535.0) / Math.Max(1, vw - 1));
        int ny = (int)Math.Round(((pixelY - vy) * 65535.0) / Math.Max(1, vh - 1));
        return (Math.Clamp(nx, 0, 65535), Math.Clamp(ny, 0, 65535));
    }

    private static INPUT CreateMouseInput(int normX, int normY, uint flags) => new()
    {
        type = INPUT_MOUSE,
        u = new InputUnion
        {
            mi = new MOUSEINPUT
            {
                dx = normX,
                dy = normY,
                mouseData = 0,
                dwFlags = flags | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK,
                time = 0,
                dwExtraInfo = IntPtr.Zero
            }
        }
    };

    /// <summary>
    /// Ultra-low-latency atomic dual coordinate clicker.
    /// At 0ms packs all 6 mouse events into a single SendInput call;
    /// at 1..20ms uses timeBeginPeriod(1) + Stopwatch spin-wait for microsecond precision.
    /// </summary>
    public static void ExecuteTeamCodeClickSequence(int x1, int y1, int x2, int y2, int delayMs)
    {
        var (nx1, ny1) = ToVirtualDesktopAbsolute(x1, y1);
        var (nx2, ny2) = ToVirtualDesktopAbsolute(x2, y2);
        int cbSize = Marshal.SizeOf<INPUT>();

        if (delayMs <= 0)
        {
            var packed = new[]
            {
                CreateMouseInput(nx1, ny1, MOUSEEVENTF_MOVE),
                CreateMouseInput(nx1, ny1, MOUSEEVENTF_LEFTDOWN),
                CreateMouseInput(nx1, ny1, MOUSEEVENTF_LEFTUP),
                CreateMouseInput(nx2, ny2, MOUSEEVENTF_MOVE),
                CreateMouseInput(nx2, ny2, MOUSEEVENTF_LEFTDOWN),
                CreateMouseInput(nx2, ny2, MOUSEEVENTF_LEFTUP)
            };
            SendInput((uint)packed.Length, packed, cbSize);
            return;
        }

        _ = timeBeginPeriod(1);
        try
        {
            var click1 = new[]
            {
                CreateMouseInput(nx1, ny1, MOUSEEVENTF_MOVE),
                CreateMouseInput(nx1, ny1, MOUSEEVENTF_LEFTDOWN),
                CreateMouseInput(nx1, ny1, MOUSEEVENTF_LEFTUP)
            };
            SendInput((uint)click1.Length, click1, cbSize);

            if (delayMs <= 20)
            {
                long targetTicks = (long)(delayMs * (Stopwatch.Frequency / 1000.0));
                long start = Stopwatch.GetTimestamp();
                while (Stopwatch.GetTimestamp() - start < targetTicks)
                {
                    Thread.SpinWait(64);
                }
            }
            else
            {
                Thread.Sleep(delayMs);
            }

            var click2 = new[]
            {
                CreateMouseInput(nx2, ny2, MOUSEEVENTF_MOVE),
                CreateMouseInput(nx2, ny2, MOUSEEVENTF_LEFTDOWN),
                CreateMouseInput(nx2, ny2, MOUSEEVENTF_LEFTUP)
            };
            SendInput((uint)click2.Length, click2, cbSize);
        }
        finally
        {
            _ = timeEndPeriod(1);
        }
    }
}
