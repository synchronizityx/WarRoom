using System.Diagnostics;
using System.Net.Sockets;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        var root = FindRoot();
        if (root == null)
        {
            Fail("Could not find the WarRoom project folder.");
            return;
        }

        Environment.SetEnvironmentVariable(
            "PATH",
            @"C:\Program Files\nodejs;C:\Program Files\Git\cmd;" + Environment.GetEnvironmentVariable("PATH"));

        if (!PortOpen(8787))
        {
            var npx = FindOnPath("npx.cmd") ?? FindOnPath("npx.exe") ?? @"C:\Program Files\nodejs\npx.cmd";
            if (!File.Exists(npx) && FindOnPath("npx.cmd") == null)
            {
                Fail("Node.js npx was not found. Install Node, then launch WarRoom again.");
                return;
            }

            Process.Start(new ProcessStartInfo
            {
                FileName = npx,
                Arguments = "tsx src/server/index.ts",
                WorkingDirectory = root,
                UseShellExecute = false,
                CreateNoWindow = true,
            });

            var ready = false;
            for (var i = 0; i < 40; i++)
            {
                if (PortOpen(8787)) { ready = true; break; }
                Thread.Sleep(250);
            }
            if (!ready)
            {
                Fail("WarRoom server did not start on port 8787.");
                return;
            }
        }

        var browser = FindBrowser();
        if (browser == null)
        {
            Process.Start(new ProcessStartInfo
            {
                FileName = "http://127.0.0.1:8787/?pc=1",
                UseShellExecute = true,
            });
            return;
        }

        Process.Start(new ProcessStartInfo
        {
            FileName = browser,
            Arguments = "--app=http://127.0.0.1:8787/?pc=1 --window-size=1280,720 --window-position=80,40 --disable-features=Translate",
            UseShellExecute = false,
        });
    }

    private static string? FindRoot()
    {
        var here = AppContext.BaseDirectory;
        var candidates = new[]
        {
            Path.GetFullPath(Path.Combine(here, "..", "..", "..", "..")),
            Path.GetFullPath(Path.Combine(here, "..")),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Projects", "WarRoom"),
            Directory.GetCurrentDirectory(),
        };
        foreach (var dir in candidates)
        {
            if (File.Exists(Path.Combine(dir, "src", "server", "index.ts"))) return dir;
        }
        return null;
    }

    private static bool PortOpen(int port)
    {
        try
        {
            using var tcp = new TcpClient();
            var result = tcp.BeginConnect("127.0.0.1", port, null, null);
            var ok = result.AsyncWaitHandle.WaitOne(400);
            if (!ok) return false;
            tcp.EndConnect(result);
            return true;
        }
        catch
        {
            return false;
        }
    }

    private static string? FindBrowser()
    {
        var paths = new[]
        {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Microsoft", "Edge", "Application", "msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Microsoft", "Edge", "Application", "msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Google", "Chrome", "Application", "chrome.exe"),
        };
        return paths.FirstOrDefault(File.Exists);
    }

    private static string? FindOnPath(string name)
    {
        var path = Environment.GetEnvironmentVariable("PATH") ?? "";
        foreach (var dir in path.Split(Path.PathSeparator))
        {
            try
            {
                var full = Path.Combine(dir.Trim(), name);
                if (File.Exists(full)) return full;
            }
            catch { /* skip bad PATH entries */ }
        }
        return null;
    }

    private static void Fail(string message)
    {
        NativeMessageBox(IntPtr.Zero, message, "WarRoom", 0x10);
    }

    [System.Runtime.InteropServices.DllImport("user32.dll", CharSet = System.Runtime.InteropServices.CharSet.Unicode)]
    private static extern int NativeMessageBox(IntPtr hWnd, string text, string caption, uint type);
}
