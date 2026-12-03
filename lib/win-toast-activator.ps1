# COM local server for dsh-notify-me's approval toasts.
#
# The shell does not dispatch `activationType="protocol"` for an unpackaged
# desktop app reliably. On 19045 and 22631 a click under a stub CustomActivator
# (a CLSID with no LocalServer32) only dismissed the toast and the activation was
# dropped -- microsoft-ui-xaml #1939 fixed that in 18967 (Windows 11) and nothing
# was backported to the 19041/19045 branch, while #74 shows the gap reaches
# 22631. Build 26200 does dispatch it, but that is one build, not a rule. So on
# every build lib/win-toast.js registers this script as the AUMID's
# LocalServer32:
#
#   powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass \
#       -File win-toast-activator.ps1 -ActionDir <actions dir>   (COM appends -Embedding)
#
# The host-warmed copy (lib/win-toast.js starts it under `conhost --headless`
# before every toast) gets one extra argument, `-WatchPid <host pid>`: it polls
# that process and exits with it, so a host that quits or crashes leaves no
# PowerShell behind (#71). The registry copy has no such argument and relies on
# the idle timer alone.
#
# The server implements INotificationActivationCallback -- the interface the
# toast platform calls, and the one the reporter of issue #58 got stuck on. The
# IID below is the real one: Windows ships a proxy for it under
# HKLM\Software\Classes\Interface, so no self-built proxy/stub is needed. The
# GUID quoted in issue #58 (`...-75CFF7E24005`) does not name any interface;
# registering it fails the cross-process QueryInterface and Activate can never
# arrive.
#
# Every activation is recorded as `dsh-notify-me://<invokedArgs>` in the actions
# directory the page already polls, so the approval pipeline downstream of the
# click is the code path the page uses on every build (lib/win-toast.js
# takeActions).
# The process exits after ACTIVE_MINUTES so a long-lived user session does not
# keep a stray PowerShell around; a later click starts it again on demand. The
# idle timer fires on a thread-pool thread, so it posts WM_QUIT to the thread
# that owns the message loop instead of calling PostQuitMessage (which only
# reaches the calling thread, i.e. the pool thread nobody pumps -- issue #71).
#
# Pure ASCII on purpose: Windows PowerShell 5.1 decodes a BOM-less script with
# the ANSI code page, so any non-ASCII byte here would arrive mangled.

$ErrorActionPreference = "Stop"

$actionDir = ""
$watchPid = 0
for ($i = 0; $i -lt $args.Length - 1; $i++) {
    if ($args[$i] -eq "-ActionDir") { $actionDir = $args[$i + 1] }
    if ($args[$i] -eq "-WatchPid") { [int]::TryParse($args[$i + 1], [ref]$watchPid) | Out-Null }
}
if ($actionDir -eq "") { exit 2 }

$CLSID = "F0C6A9D2-4B7E-4D1A-9C53-8E2B6F7A0D41"
$ACTIVE_MINUTES = 10

$source = @'
using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace DshNotifyMe
{
    [ComImport]
    [Guid("00000001-0000-0000-C000-000000000046")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IClassFactory
    {
        [PreserveSig]
        int CreateInstance(IntPtr outer, ref Guid riid, out IntPtr obj);
        [PreserveSig]
        int LockServer(bool lockIt);
    }

    [ComVisible(true)]
    [Guid("53E31837-6600-4A81-9395-75CFFE746F94")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface INotificationActivationCallback
    {
        void Activate(
            [MarshalAs(UnmanagedType.LPWStr)] string appUserModelId,
            [MarshalAs(UnmanagedType.LPWStr)] string invokedArgs,
            IntPtr data,
            uint count);
    }

    public static class Inbox
    {
        public static string ActionDir = "";

        public static void Record(string invokedArgs)
        {
            string dir = ActionDir;
            if (dir == null || dir.Length == 0) return;
            string text = invokedArgs == null ? "" : invokedArgs.Trim();
            if (text.Length == 0) return;
            if (!text.StartsWith("dsh-notify-me://", StringComparison.OrdinalIgnoreCase)) {
                text = "dsh-notify-me://" + text;
            }
            Directory.CreateDirectory(dir);
            string name = DateTime.UtcNow.Ticks.ToString() + "-" + Guid.NewGuid().ToString("N");
            File.WriteAllText(Path.Combine(dir, name), text, new UTF8Encoding(false));
            Server.Touch();
        }
    }

    [ComVisible(true)]
    [ClassInterface(ClassInterfaceType.None)]
    public class NotifyActivator : INotificationActivationCallback
    {
        public void Activate(string appUserModelId, string invokedArgs, IntPtr data, uint count)
        {
            try { Inbox.Record(invokedArgs); } catch (Exception) { }
        }
    }

    [ComVisible(true)]
    [ClassInterface(ClassInterfaceType.None)]
    public class Factory : IClassFactory
    {
        public int CreateInstance(IntPtr outer, ref Guid riid, out IntPtr obj)
        {
            obj = IntPtr.Zero;
            if (outer != IntPtr.Zero) return unchecked((int)0x80040110);
            IntPtr unk = Marshal.GetIUnknownForObject(new NotifyActivator());
            try { return Marshal.QueryInterface(unk, ref riid, out obj); }
            finally { Marshal.Release(unk); }
        }

        public int LockServer(bool lockIt) { return 0; }
    }

    public static class Server
    {
        [DllImport("ole32.dll")]
        static extern int CoRegisterClassObject(ref Guid clsid, IClassFactory factory, uint ctx, uint flags, out uint cookie);
        [DllImport("ole32.dll")]
        static extern int CoRevokeClassObject(uint cookie);
        [DllImport("user32.dll")]
        static extern int GetMessage(out MSG msg, IntPtr hwnd, uint min, uint max);
        [DllImport("user32.dll")]
        static extern bool TranslateMessage(ref MSG msg);
        [DllImport("user32.dll")]
        static extern IntPtr DispatchMessage(ref MSG msg);
        [DllImport("user32.dll")]
        static extern bool PeekMessage(out MSG msg, IntPtr hwnd, uint min, uint max, uint remove);
        [DllImport("user32.dll")]
        static extern bool PostThreadMessage(uint idThread, uint msg, IntPtr wParam, IntPtr lParam);
        [DllImport("kernel32.dll")]
        static extern uint GetCurrentThreadId();

        [StructLayout(LayoutKind.Sequential)]
        public struct MSG
        {
            public IntPtr hwnd;
            public uint message;
            public IntPtr wParam;
            public IntPtr lParam;
            public uint time;
            public int x;
            public int y;
        }

        const uint WM_QUIT = 0x0012;
        const uint PM_NOREMOVE = 0x0000;

        static readonly object Gate = new object();
        static Timer Idle;
        static Timer Watch;
        static int IdleMs = 600000;
        static uint MainThreadId;
        static bool Stopping;

        // Called on a thread-pool thread by the idle timer. Posting WM_QUIT to
        // this thread would drop it on a queue nothing services, leaving the
        // loop below (and the process) alive for good; the queue that matters
        // is the one Run created for the thread that pumps it. If the post
        // fails there is nothing left to unwind, so leave instead of lingering.
        static void Quit(object state)
        {
            lock (Gate) {
                if (Stopping) return;
                Stopping = true;
            }
            if (!PostThreadMessage(MainThreadId, WM_QUIT, IntPtr.Zero, IntPtr.Zero)) {
                Environment.Exit(0);
            }
        }

        public static void Touch()
        {
            lock (Gate) {
                if (Idle == null || Stopping) return;
                Idle.Change(Timeout.Infinite, Timeout.Infinite);
                Idle.Change(IdleMs, Timeout.Infinite);
            }
        }

        // A warm server started by the host must not outlive it: the host process
        // exiting is the one shutdown signal that also covers a crash, where no
        // disposal code runs at all (issue #71 was a leftover PowerShell).
        static void WatchHost(object state)
        {
            try {
                using (Process host = Process.GetProcessById((int)state)) {
                    if (!host.HasExited) return;
                }
            } catch (ArgumentException) {
                // Already gone between polls: the pid no longer names a process.
            } catch (InvalidOperationException) {
            }
            Quit(null);
        }

        public static int Run(string actionDir, string clsid, int idleMs, int watchPid)
        {
            Inbox.ActionDir = actionDir;
            IdleMs = idleMs;
            Guid id = new Guid(clsid);
            uint cookie;
            int hr = CoRegisterClassObject(ref id, new Factory(), 4 /* CLSCTX_LOCAL_SERVER */, 1 /* REGCLS_MULTIPLEUSE */, out cookie);
            if (hr != 0) {
                Console.Error.WriteLine("CoRegisterClassObject failed 0x" + hr.ToString("X8"));
                return 3;
            }
            // A thread has no message queue until it asks for one, and
            // PostThreadMessage refuses a thread that has none. Create it
            // before the timer is armed so a short idle window cannot fire
            // between the two.
            MainThreadId = GetCurrentThreadId();
            MSG warmup;
            PeekMessage(out warmup, IntPtr.Zero, 0, 0, PM_NOREMOVE);
            Idle = new Timer(new TimerCallback(Quit), null, IdleMs, Timeout.Infinite);
            if (watchPid > 0) {
                Watch = new Timer(new TimerCallback(WatchHost), watchPid, 1000, 1000);
            }
            MSG msg;
            while (GetMessage(out msg, IntPtr.Zero, 0, 0) > 0) {
                TranslateMessage(ref msg);
                DispatchMessage(ref msg);
            }
            lock (Gate) {
                Stopping = true;
                Idle.Dispose();
                if (Watch != null) Watch.Dispose();
            }
            CoRevokeClassObject(cookie);
            return 0;
        }
    }
}
'@

try {
    Add-Type -TypeDefinition $source -Language CSharp | Out-Null
} catch {
    [Console]::Error.WriteLine("dsh-notify-me activator: Add-Type failed: " + $_.Exception.ToString())
    exit 4
}

exit [DshNotifyMe.Server]::Run($actionDir, $CLSID, $ACTIVE_MINUTES * 60 * 1000, $watchPid)
