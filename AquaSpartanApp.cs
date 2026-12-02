using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

namespace AquaSpartan
{
    static class Program
    {
        [STAThread]
        static void Main()
        {
            try
            {
                string appDir = AppDomain.CurrentDomain.BaseDirectory;
                string htmlPath = Path.Combine(appDir, "index.html");

                if (!File.Exists(htmlPath))
                {
                    MessageBox.Show("Berkas index.html tidak ditemukan di:\n" + htmlPath,
                                    "Aqua Spartan Swimming Club",
                                    MessageBoxButtons.OK,
                                    MessageBoxIcon.Error);
                    return;
                }

                string fileUrl = "file:///" + htmlPath.Replace('\\', '/');

                // Check paths for Edge
                string edgePath = "";
                string[] possibleEdgePaths = new string[]
                {
                    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Microsoft\Edge\Application\msedge.exe"),
                    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Microsoft\Edge\Application\msedge.exe")
                };

                foreach (string p in possibleEdgePaths)
                {
                    if (File.Exists(p))
                    {
                        edgePath = p;
                        break;
                    }
                }

                // Check paths for Chrome
                string chromePath = "";
                string[] possibleChromePaths = new string[]
                {
                    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Google\Chrome\Application\chrome.exe"),
                    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Google\Chrome\Application\chrome.exe")
                };

                foreach (string p in possibleChromePaths)
                {
                    if (File.Exists(p))
                    {
                        chromePath = p;
                        break;
                    }
                }

                string browserExe = "";
                if (!string.IsNullOrEmpty(edgePath)) browserExe = edgePath;
                else if (!string.IsNullOrEmpty(chromePath)) browserExe = chromePath;

                if (!string.IsNullOrEmpty(browserExe))
                {
                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = browserExe;
                    psi.Arguments = string.Format("--app=\"{0}\" --window-size=1280,850", fileUrl);
                    psi.UseShellExecute = true;
                    Process.Start(psi);
                }
                else
                {
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = fileUrl,
                        UseShellExecute = true
                    });
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show("Terjadi kendala saat membuka aplikasi:\n" + ex.Message,
                                "Aqua Spartan",
                                MessageBoxButtons.OK,
                                MessageBoxIcon.Error);
            }
        }
    }
}
