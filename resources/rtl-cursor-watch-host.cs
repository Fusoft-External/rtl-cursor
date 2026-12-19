// Windows-subsystem host for rtl-cursor-watch.ps1.
// Runs directly without any VBS/wscript wrapper so Windows Defender does not
// flag a script launcher and no console window is ever created.
// powershell.exe is a console app: Windows shows its hidden console for ~2s on
// a normal Cursor close (CTRL_CLOSE), but not on End Task. This host has no
// console, so that close flash cannot appear.
// Cursor's Agent worker is also a console node.exe. Windows shows that window
// in the middle of work and again on a normal close. The hook hides it.
//
// csc /nologo /target:winexe /optimize+ /r:"System.Management.Automation.dll" /out:rtl-cursor-watch-host.exe rtl-cursor-watch-host.cs
using Microsoft.Win32;
using System;
using System.IO;
using System.Management.Automation;
using System.Management.Automation.Runspaces;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

internal static class RtlCursorWatchHost
{
    private const uint EVENT_OBJECT_SHOW = 0x8002;
    private const uint EVENT_OBJECT_CREATE = 0x8000;
    private const uint WINEVENT_OUTOFCONTEXT = 0x0000;
    private const uint WINEVENT_SKIPOWNPROCESS = 0x0002;
    private const int SW_HIDE = 0;
    private const uint SWP_NOSIZE = 0x0001;
    private const uint SWP_NOZORDER = 0x0004;
    private const uint SWP_NOACTIVATE = 0x0010;
    private const int PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;

    private delegate void WinEventDelegate(IntPtr hook, uint eventType, IntPtr hwnd, int idObject, int idChild, uint eventThread, uint eventTime);
    private delegate bool EnumWindowsProc(IntPtr hwnd, IntPtr lParam);

    private static WinEventDelegate _eventProc;
    private static EnumWindowsProc _enumProc;
    private static IntPtr _showHook;
    private static IntPtr _createHook;

    [STAThread]
    private static int Main(string[] args)
    {
        if (args == null || args.Length < 1)
        {
            return 1;
        }

        bool registerStartup = false;
        string rawScriptPath = null;
        for (int i = 0; i < args.Length; i++)
        {
            if (string.Equals(args[i], "--register-startup", StringComparison.OrdinalIgnoreCase))
            {
                registerStartup = true;
            }
            else if (rawScriptPath == null)
            {
                rawScriptPath = args[i];
            }
        }

        if (string.IsNullOrEmpty(rawScriptPath))
        {
            return 1;
        }

        string scriptPath;
        string hostPath;
        try
        {
            scriptPath = Path.GetFullPath(rawScriptPath);
            hostPath = Path.GetFullPath(Assembly.GetExecutingAssembly().Location);
        }
        catch
        {
            return 1;
        }

        if (!File.Exists(scriptPath))
        {
            return 1;
        }

        SyncStartupRegistration(hostPath, scriptPath, registerStartup);
        RemoveLegacyVbs(scriptPath);

        Thread hider = new Thread(HideAgentConsoles);
        hider.IsBackground = true;
        hider.SetApartmentState(ApartmentState.STA);
        hider.Start();

        try
        {
            InitialSessionState iss = InitialSessionState.CreateDefault();
            using (Runspace runspace = RunspaceFactory.CreateRunspace(iss))
            {
                runspace.ApartmentState = ApartmentState.STA;
                runspace.Open();
                runspace.SessionStateProxy.SetVariable("PSCommandPath", scriptPath);
                runspace.SessionStateProxy.SetVariable("PSScriptRoot", Path.GetDirectoryName(scriptPath));
                using (PowerShell ps = PowerShell.Create())
                {
                    ps.Runspace = runspace;
                    ps.AddScript(". '" + scriptPath.Replace("'", "''") + "'", false);
                    ps.Invoke();
                }
            }
            return 0;
        }
        catch
        {
            return 2;
        }
    }

    private static void SyncStartupRegistration(string hostPath, string scriptPath, bool createIfMissing)
    {
        try
        {
            string command = "\"" + hostPath + "\" \"" + scriptPath + "\"";
            using (RegistryKey runKey = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run"))
            {
                if (runKey == null) return;
                string existing = runKey.GetValue("RtlCursorWatch") as string;
                if (createIfMissing ||
                    (!string.IsNullOrEmpty(existing) &&
                     existing.IndexOf("rtl-cursor-watch.vbs", StringComparison.OrdinalIgnoreCase) >= 0))
                {
                    if (!string.Equals(existing, command, StringComparison.Ordinal))
                    {
                        runKey.SetValue("RtlCursorWatch", command, RegistryValueKind.String);
                    }
                }
            }
        }
        catch
        {
        }
    }

    private static void RemoveLegacyVbs(string scriptPath)
    {
        try
        {
            string dir = Path.GetDirectoryName(scriptPath);
            if (string.IsNullOrEmpty(dir)) return;
            string legacyVbs = Path.Combine(dir, "rtl-cursor-watch.vbs");
            if (File.Exists(legacyVbs))
            {
                File.Delete(legacyVbs);
            }
        }
        catch
        {
        }
    }

    private static void HideAgentConsoles()
    {
        _eventProc = OnConsoleEvent;
        _enumProc = OnEnumWindow;
        uint flags = WINEVENT_OUTOFCONTEXT | WINEVENT_SKIPOWNPROCESS;
        _showHook = SetWinEventHook(EVENT_OBJECT_SHOW, EVENT_OBJECT_SHOW, IntPtr.Zero, _eventProc, 0, 0, flags);
        _createHook = SetWinEventHook(EVENT_OBJECT_CREATE, EVENT_OBJECT_CREATE, IntPtr.Zero, _eventProc, 0, 0, flags);
        SetTimer(IntPtr.Zero, UIntPtr.Zero, 50, IntPtr.Zero);
        HideVisibleAgentConsoles();
        MSG msg;
        while (GetMessage(out msg, IntPtr.Zero, 0, 0) > 0)
        {
            if (msg.message == 0x0113)
            {
                HideVisibleAgentConsoles();
            }
            TranslateMessage(ref msg);
            DispatchMessage(ref msg);
        }
        if (_showHook != IntPtr.Zero) UnhookWinEvent(_showHook);
        if (_createHook != IntPtr.Zero) UnhookWinEvent(_createHook);
    }

    private static void OnConsoleEvent(IntPtr hook, uint eventType, IntPtr hwnd, int idObject, int idChild, uint eventThread, uint eventTime)
    {
        if (hwnd == IntPtr.Zero || idObject != 0 || idChild != 0) return;
        try { Consider(hwnd); }
        catch { }
    }

    private static bool OnEnumWindow(IntPtr hwnd, IntPtr lParam)
    {
        try { Consider(hwnd); }
        catch { }
        return true;
    }

    private static void HideVisibleAgentConsoles()
    {
        EnumWindows(_enumProc, IntPtr.Zero);
    }

    private static void HideConsole(IntPtr hwnd)
    {
        ShowWindow(hwnd, SW_HIDE);
        SetWindowPos(hwnd, IntPtr.Zero, -32000, -32000, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
    }

    private static void Consider(IntPtr hwnd)
    {
        StringBuilder className = new StringBuilder(64);
        if (GetClassName(hwnd, className, className.Capacity) == 0) return;
        if (!string.Equals(className.ToString(), "ConsoleWindowClass", StringComparison.Ordinal)) return;
        uint pid;
        GetWindowThreadProcessId(hwnd, out pid);
        // Hide before identifying. A process snapshot left the console visible
        // long enough to flash on a normal close.
        if (!LooksLikeAgentConsole(pid)) return;
        HideConsole(hwnd);
    }

    private static bool LooksLikeAgentConsole(uint pid)
    {
        uint current = pid;
        for (int depth = 0; depth < 6 && current != 0; depth++)
        {
            string path = ImagePath(current);
            if (path.IndexOf("cursor-agent", StringComparison.OrdinalIgnoreCase) >= 0 ||
                path.IndexOf("agent-cli", StringComparison.OrdinalIgnoreCase) >= 0)
            {
                return true;
            }
            uint parent = ParentProcessId(current);
            if (parent == 0 || parent == current) break;
            current = parent;
        }
        return false;
    }

    private static uint ParentProcessId(uint pid)
    {
        IntPtr handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
        if (handle == IntPtr.Zero) return 0;
        try
        {
            PROCESS_BASIC_INFORMATION info = new PROCESS_BASIC_INFORMATION();
            int returned;
            int status = NtQueryInformationProcess(handle, 0, ref info, Marshal.SizeOf(info), out returned);
            if (status != 0) return 0;
            return (uint)info.InheritedFromUniqueProcessId.ToInt64();
        }
        finally
        {
            CloseHandle(handle);
        }
    }

    private static string ImagePath(uint pid)
    {
        IntPtr handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
        if (handle == IntPtr.Zero) return "";
        try
        {
            StringBuilder buffer = new StringBuilder(520);
            int size = buffer.Capacity;
            if (!QueryFullProcessImageName(handle, 0, buffer, ref size)) return "";
            return buffer.ToString();
        }
        finally
        {
            CloseHandle(handle);
        }
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct PROCESS_BASIC_INFORMATION
    {
        public IntPtr Reserved1;
        public IntPtr PebBaseAddress;
        public IntPtr Reserved2_0;
        public IntPtr Reserved2_1;
        public IntPtr UniqueProcessId;
        public IntPtr InheritedFromUniqueProcessId;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MSG
    {
        public IntPtr hwnd;
        public uint message;
        public IntPtr wParam;
        public IntPtr lParam;
        public uint time;
        public int x;
        public int y;
    }

    [DllImport("user32.dll")]
    private static extern IntPtr SetWinEventHook(uint eventMin, uint eventMax, IntPtr module, WinEventDelegate callback, uint processId, uint threadId, uint flags);
    [DllImport("user32.dll")]
    private static extern bool UnhookWinEvent(IntPtr hook);
    [DllImport("user32.dll")]
    private static extern bool EnumWindows(EnumWindowsProc callback, IntPtr lParam);
    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    private static extern int GetClassName(IntPtr hwnd, StringBuilder className, int maxCount);
    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint processId);
    [DllImport("user32.dll")]
    private static extern bool ShowWindow(IntPtr hwnd, int command);
    [DllImport("user32.dll")]
    private static extern bool SetWindowPos(IntPtr hwnd, IntPtr insertAfter, int x, int y, int width, int height, uint flags);
    [DllImport("user32.dll")]
    private static extern UIntPtr SetTimer(IntPtr hwnd, UIntPtr eventId, uint elapsed, IntPtr timerProc);
    [DllImport("user32.dll")]
    private static extern int GetMessage(out MSG message, IntPtr hwnd, uint min, uint max);
    [DllImport("user32.dll")]
    private static extern bool TranslateMessage(ref MSG message);
    [DllImport("user32.dll")]
    private static extern IntPtr DispatchMessage(ref MSG message);
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr OpenProcess(int access, bool inherit, uint processId);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool QueryFullProcessImageName(IntPtr process, int flags, StringBuilder path, ref int size);
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool CloseHandle(IntPtr handle);
    [DllImport("ntdll.dll")]
    private static extern int NtQueryInformationProcess(IntPtr process, int infoClass, ref PROCESS_BASIC_INFORMATION info, int size, out int returned);
}
