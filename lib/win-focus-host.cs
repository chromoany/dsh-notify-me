// dsh-notify-me's window raiser: a GUI-subsystem executable that brings the DSH
// window forward, used by the focus route when the host cannot afford the
// PowerShell script's startup and Add-Type compile (#77).
//
// Build it from this source with the in-box csc.exe (lib/win-focus-host.js does
// that, caching the binary under %LOCALAPPDATA%\dsh-notify-me\bin). It is a
// /target:winexe binary, so Windows never allocates a console for it, and it
// starts in tens of milliseconds instead of PowerShell's hundreds.
//
// Contract: prints DETAIL: lines and a final FOCUSED=1|0 on stdout, exits 0.
// lib/focus-window.ps1 stays in the tree and remains the fallback whenever the
// build is impossible (no csc.exe, a blocked temp directory, a policy).
//
// ASCII only: csc.exe reads a BOM-less file with the ANSI code page.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace DshNotifyMeHost
{
    internal static class Program
    {
        private static int Main(string[] args)
        {
            int pid = 0;
            for (int i = 0; i < args.Length; i++)
            {
                if ((args[i] == "--pid" || args[i] == "-ProcessId") && i + 1 < args.Length)
                {
                    if (!int.TryParse(args[++i], out pid)) pid = 0;
                }
            }
            return FocusMode.Run(pid);
        }
    }
    /// <summary>stdout may be a pipe (focus) or absent entirely (COM server under DCOM).</summary>
    internal static class Out
    {
        public static void Line(string text)
        {
            try { Console.WriteLine(text); } catch (Exception) { }
        }
    }

    internal static class FocusMode
    {
        private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        [DllImport("user32.dll")]
        private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
        [DllImport("user32.dll")]
        private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
        [DllImport("user32.dll")]
        private static extern bool IsWindowVisible(IntPtr hWnd);
        [DllImport("user32.dll")]
        private static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);
        [DllImport("user32.dll")]
        private static extern bool IsIconic(IntPtr hWnd);
        [DllImport("user32.dll")]
        private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
        [DllImport("user32.dll")]
        private static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool SetForegroundWindow(IntPtr hWnd);
        [DllImport("user32.dll")]
        private static extern bool BringWindowToTop(IntPtr hWnd);
        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
        [DllImport("user32.dll")]
        private static extern bool PeekMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax, uint wRemoveMsg);
        [DllImport("kernel32.dll")]
        private static extern uint GetCurrentThreadId();
        [DllImport("user32.dll")]
        private static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")]
        private static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
        [DllImport("user32.dll")]
        private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
        [DllImport("user32.dll")]
        private static extern int GetWindowLong(IntPtr hWnd, int nIndex);

        [StructLayout(LayoutKind.Sequential)]
        private struct RECT
        {
            public int Left;
            public int Top;
            public int Right;
            public int Bottom;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct POINT
        {
            public int X;
            public int Y;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct MSG
        {
            public IntPtr hwnd;
            public uint message;
            public IntPtr wParam;
            public IntPtr lParam;
            public uint time;
            public POINT pt;
        }

        private const uint GW_OWNER = 4;
        private const int GWL_EXSTYLE = -20;
        private const int WS_EX_TOOLWINDOW = 0x00000080;
        private const int SW_SHOW = 5;
        private const int SW_RESTORE = 9;
        private const uint SWP_NOSIZE = 0x0001;
        private const uint SWP_NOMOVE = 0x0002;
        private const uint SWP_NOACTIVATE = 0x0010;
        private const uint SWP_SHOWWINDOW = 0x0040;
        private static readonly IntPtr HwndTopmost = new IntPtr(-1);
        private static readonly IntPtr HwndNotopmost = new IntPtr(-2);
        private const byte VkMenu = 0x12;
        private const uint KeyeventfKeyup = 0x0002;
        private const string TargetClass = "Chrome_WidgetWin_1";

        private sealed class WinInfo
        {
            public IntPtr Hwnd;
            public int Pid;
            public bool Visible;
            public bool HasOwner;
            public bool Iconic;
            public bool ProcMatch;
            public bool ClassTarget;
            public string ClassName;
            public string Title;
            public long Area;
        }

        private static string ClassOf(IntPtr hWnd)
        {
            StringBuilder sb = new StringBuilder(256);
            GetClassName(hWnd, sb, sb.Capacity);
            return sb.ToString();
        }

        private static string TitleOf(IntPtr hWnd)
        {
            StringBuilder sb = new StringBuilder(512);
            GetWindowText(hWnd, sb, sb.Capacity);
            return sb.ToString();
        }

        private static long AreaOf(IntPtr hWnd)
        {
            RECT r;
            if (!GetWindowRect(hWnd, out r)) return -1;
            long w = (long)r.Right - (long)r.Left;
            long h = (long)r.Bottom - (long)r.Top;
            if (w < 0) w = -w;
            if (h < 0) h = -h;
            return w * h;
        }

        private static string Ascii(string text)
        {
            if (string.IsNullOrEmpty(text)) return "";
            StringBuilder sb = new StringBuilder(text.Length);
            for (int i = 0; i < text.Length; i++) {
                char c = text[i];
                sb.Append(c >= 0x20 && c <= 0x7E ? c : '?');
            }
            return sb.ToString();
        }

        private static bool IsDeepSeekProcess(string name)
        {
            if (string.IsNullOrEmpty(name)) return false;
            return name.IndexOf("DeepSeek", StringComparison.OrdinalIgnoreCase) >= 0
                || name.IndexOf("Harness", StringComparison.OrdinalIgnoreCase) >= 0;
        }

        private static bool TitleMatches(string title)
        {
            return !string.IsNullOrEmpty(title)
                && title.IndexOf("DeepSeek", StringComparison.OrdinalIgnoreCase) >= 0;
        }

        private static List<WinInfo> ListWindows(int explicitPid, HashSet<int> processPids)
        {
            List<WinInfo> list = new List<WinInfo>();
            EnumWindows(delegate(IntPtr hWnd, IntPtr lParam)
            {
                WinInfo wi = new WinInfo();
                wi.Hwnd = hWnd;
                uint pid;
                GetWindowThreadProcessId(hWnd, out pid);
                wi.Pid = (int)pid;
                wi.Visible = IsWindowVisible(hWnd);
                wi.HasOwner = GetWindow(hWnd, GW_OWNER) != IntPtr.Zero;
                wi.Iconic = IsIconic(hWnd);
                wi.ClassName = ClassOf(hWnd);
                wi.Title = TitleOf(hWnd);
                wi.Area = AreaOf(hWnd);
                wi.ClassTarget = string.Equals(wi.ClassName, TargetClass, StringComparison.Ordinal);
                wi.ProcMatch = explicitPid > 0
                    ? wi.Pid == explicitPid
                    : processPids.Contains(wi.Pid);
                if (wi.HasOwner) return true;
                bool tool = (GetWindowLong(hWnd, GWL_EXSTYLE) & WS_EX_TOOLWINDOW) != 0;
                if (tool) return true;
                bool titleMatch = TitleMatches(wi.Title);
                if (explicitPid > 0) {
                    if (wi.Pid != explicitPid) return true;
                } else if (!wi.ProcMatch) {
                    if (!titleMatch) return true;
                }
                // A window hidden with SW_HIDE (the tray toggle) is still the
                // window the user wants back. Keep it only when it belongs to the
                // DSH process, so a hidden window that merely mentions DeepSeek in
                // its title is not shown to the user (issue #40).
                if (!wi.Visible && !wi.ProcMatch) return true;
                list.Add(wi);
                return true;
            }, IntPtr.Zero);
            return list;
        }

        private static int Compare(WinInfo a, WinInfo b)
        {
            int c = a.ProcMatch.CompareTo(b.ProcMatch);
            if (c != 0) return -c;
            c = a.Visible.CompareTo(b.Visible);
            if (c != 0) return -c;
            c = a.ClassTarget.CompareTo(b.ClassTarget);
            if (c != 0) return -c;
            return b.Area.CompareTo(a.Area);
        }

        private static void AltTap()
        {
            keybd_event(VkMenu, 0, 0, UIntPtr.Zero);
            Thread.Sleep(15);
            keybd_event(VkMenu, 0, KeyeventfKeyup, UIntPtr.Zero);
            Thread.Sleep(15);
        }

        private static void AltForeground(IntPtr hWnd)
        {
            AltTap();
            SetForegroundWindow(hWnd);
        }

        // The Alt tap alone only works for a process Windows already considers
        // allowed to take the foreground (a direct child of the foreground
        // window, say). Attaching this thread's input to the foreground thread
        // removes that condition: while attached the two share the foreground
        // lock, so SetForegroundWindow is honoured (the old PS script relied on
        // being spawned directly by the foreground terminal; the helper appears
        // one generation further down the process tree).
        private static bool AttachForeground(IntPtr hWnd)
        {
            // AttachThreadInput needs a message queue on this thread; a
            // console-less GUI process starts without one, so ask for it.
            MSG queueProbe;
            PeekMessage(out queueProbe, IntPtr.Zero, 0, 0, 0);

            IntPtr fg = GetForegroundWindow();
            uint fgPid;
            uint fgThread = GetWindowThreadProcessId(fg, out fgPid);
            uint self = GetCurrentThreadId();
            bool attached = fgThread != 0
                && fgThread != self
                && AttachThreadInput(self, fgThread, true);
            int attachError = Marshal.GetLastWin32Error();
            Out.Line("DETAIL: attach input to foreground thread=" + fgThread.ToString()
                + " self=" + self.ToString() + " attached=" + (attached ? "True" : "False")
                + " error=" + attachError.ToString());
            try {
                bool raised = SetForegroundWindow(hWnd);
                int raiseError = Marshal.GetLastWin32Error();
                BringWindowToTop(hWnd);
                Out.Line("DETAIL: SetForegroundWindow returned=" + (raised ? "True" : "False")
                    + " error=" + raiseError.ToString());
                return WaitForeground(hWnd, 140);
            } finally {
                if (attached) AttachThreadInput(self, fgThread, false);
            }
        }

        private static bool WaitForeground(IntPtr hWnd, int timeoutMs)
        {
            Stopwatch sw = Stopwatch.StartNew();
            while (sw.ElapsedMilliseconds < timeoutMs) {
                if (GetForegroundWindow() == hWnd) return true;
                Thread.Sleep(25);
            }
            return GetForegroundWindow() == hWnd;
        }

        public static int Run(int explicitPid)
        {
            Stopwatch total = Stopwatch.StartNew();
            // A GUI-subsystem process starts without a message queue, and both
            // keybd_event's foreground grant and AttachThreadInput are tied to
            // the calling thread's input state. Touch the queue once up front
            // so the helper behaves like the console host PowerShell script.
            MSG queueProbe;
            PeekMessage(out queueProbe, IntPtr.Zero, 0, 0, 0);
            try {
                HashSet<int> processPids = new HashSet<int>();
                if (explicitPid <= 0) {
                    foreach (Process p in Process.GetProcesses()) {
                        try {
                            if (IsDeepSeekProcess(p.ProcessName)) processPids.Add(p.Id);
                        } catch (Exception) { }
                        finally { p.Dispose(); }
                    }
                    StringBuilder pids = new StringBuilder();
                    foreach (int id in processPids) {
                        if (pids.Length > 0) pids.Append(',');
                        pids.Append(id);
                    }
                    Out.Line("DETAIL: auto-detect mode, matched process pids: " + pids.ToString());
                } else {
                    Out.Line("DETAIL: explicit mode, target pid: " + explicitPid.ToString());
                }

                List<WinInfo> windows = ListWindows(explicitPid, processPids);
                if (windows.Count == 0) {
                    Out.Line("DETAIL: no candidate window found");
                    Out.Line("DETAIL: elapsed_ms=" + total.ElapsedMilliseconds.ToString());
                    Out.Line("FOCUSED=0");
                    return 0;
                }
                windows.Sort(Compare);
                int index = 0;
                foreach (WinInfo c in windows) {
                    index++;
                    Out.Line("DETAIL: candidate #" + index.ToString()
                        + " hwnd=0x" + c.Hwnd.ToInt64().ToString("X")
                        + " pid=" + c.Pid.ToString()
                        + " class=" + Ascii(c.ClassName)
                        + " area=" + c.Area.ToString()
                        + " iconic=" + (c.Iconic ? "True" : "False")
                        + " visible=" + (c.Visible ? "True" : "False")
                        + " procMatch=" + (c.ProcMatch ? "True" : "False")
                        + " title=" + Ascii(c.Title.Length > 70 ? c.Title.Substring(0, 70) + "..." : c.Title));
                }

                WinInfo chosen = windows[0];
                Out.Line("DETAIL: selected hwnd=0x" + chosen.Hwnd.ToInt64().ToString("X")
                    + " pid=" + chosen.Pid.ToString()
                    + " class=" + Ascii(chosen.ClassName)
                    + " area=" + chosen.Area.ToString()
                    + " visible=" + (chosen.Visible ? "True" : "False"));

                IntPtr hwnd = chosen.Hwnd;
                if (!chosen.Visible) {
                    Out.Line("DETAIL: step 0: window is tray-hidden, ShowWindow(SW_SHOW)");
                    ShowWindow(hwnd, SW_SHOW);
                    Thread.Sleep(50);
                }
                IntPtr fg0 = GetForegroundWindow();
                bool iconic = IsIconic(hwnd);
                Out.Line("DETAIL: initial foreground=0x" + fg0.ToInt64().ToString("X") + " iconic=" + (iconic ? "True" : "False"));

                bool focused = false;
                if (fg0 == hwnd) {
                    focused = true;
                    Out.Line("DETAIL: step 1: window is already foreground, nothing to do");
                } else {
                    if (iconic) {
                        Out.Line("DETAIL: step 2: window is iconic, ShowWindow(SW_RESTORE) + attach input + SetForegroundWindow");
                        ShowWindow(hwnd, SW_RESTORE);
                        Thread.Sleep(50);
                        Out.Line("DETAIL: after ShowWindow(SW_RESTORE) iconic="
                            + (IsIconic(hwnd) ? "True" : "False")
                            + " foreground=0x" + GetForegroundWindow().ToInt64().ToString("X"));
                        AltForeground(hwnd);
                        focused = WaitForeground(hwnd, 220);
                    }
                    if (!focused) {
                        Out.Line("DETAIL: step 3: attach input to foreground thread + SetForegroundWindow");
                        focused = AttachForeground(hwnd);
                    }
                    if (!focused) {
                        // Surface the window without activating it. A plain
                        // HWND_TOP raise is ignored for another process's window,
                        // but the topmost band is honoured: pulse HWND_TOPMOST
                        // briefly, then drop back to HWND_NOTOPMOST, which leaves
                        // the window at the top of the normal band. A
                        // minimize/restore pair instead sinks the window (issue
                        // #42).
                        Out.Line("DETAIL: step 4: SetWindowPos(HWND_TOPMOST) pulse without activation");
                        uint flags = SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE | SWP_SHOWWINDOW;
                        SetWindowPos(hwnd, HwndTopmost, 0, 0, 0, 0, flags);
                        Thread.Sleep(120);
                        SetWindowPos(hwnd, HwndNotopmost, 0, 0, 0, 0, flags);
                        Thread.Sleep(60);
                    }
                    if (!focused) {
                        Out.Line("DETAIL: step 5: final Alt tap + attach input + SetForegroundWindow");
                        AltForeground(hwnd);
                        focused = WaitForeground(hwnd, 120) || AttachForeground(hwnd);
                    }
                }

                IntPtr fg1 = GetForegroundWindow();
                Out.Line("DETAIL: final foreground=0x" + fg1.ToInt64().ToString("X")
                    + " target=0x" + hwnd.ToInt64().ToString("X")
                    + " iconic=" + (IsIconic(hwnd) ? "True" : "False"));
                focused = fg1 == hwnd;
                Out.Line("DETAIL: elapsed_ms=" + total.ElapsedMilliseconds.ToString());
                Out.Line(focused ? "FOCUSED=1" : "FOCUSED=0");
                return 0;
            } catch (Exception error) {
                Out.Line("DETAIL: exception " + Ascii(error.Message));
                Out.Line("DETAIL: elapsed_ms=" + total.ElapsedMilliseconds.ToString());
                Out.Line("FOCUSED=0");
                return 0;
            }
        }
    }
}
