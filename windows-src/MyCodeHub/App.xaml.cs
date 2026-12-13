using System;
using System.Threading;
using System.Windows;
using MyCodeHub.Models;
using MyCodeHub.Security;
using MyCodeHub.Windows;

namespace MyCodeHub;

public partial class App : Application
{
    private Mutex? _instanceMutex;
    private readonly EncryptedVaultService _vaultService = new();
    private readonly AccessKeyService _keyService = new();
    private VaultPayload _vault = null!;

    protected override void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);

        _instanceMutex = new Mutex(true, "Global\\MyCodeHub_SingleInstance", out bool createdNew);
        if (!createdNew)
        {
            MessageBox.Show("MyCode Hub is already running.", "MyCode Hub", MessageBoxButton.OK, MessageBoxImage.Information);
            Shutdown();
            return;
        }

        _vault = _vaultService.LoadOrCreate(out bool tampered);
        if (tampered)
        {
            MessageBox.Show(
                "Vault integrity check failed or hardware binding changed. The encrypted vault was wiped and locked.",
                "Security Lock",
                MessageBoxButton.OK,
                MessageBoxImage.Warning);
        }

        ShowGateOrMain();
    }

    private void ShowGateOrMain()
    {
        if (_vault.ActiveSession is { } session)
        {
            if (session.IsAdmin || session.ExpiresAtUtc is null || session.ExpiresAtUtc > DateTimeOffset.UtcNow)
            {
                OpenMainDashboard(session.IsAdmin);
                return;
            }
            _vault.ActiveSession = null;
            _vaultService.Save(_vault);
        }

        var gate = new AccessGateWindow(_vaultService, _keyService, _vault);
        gate.Unlocked += (_, isAdmin) =>
        {
            gate.Close();
            OpenMainDashboard(isAdmin);
        };
        gate.Show();
    }

    private void OpenMainDashboard(bool isAdmin)
    {
        var main = new MainWindow(_vaultService, _keyService, _vault, isAdmin);
        main.SessionLocked += (_, reason) =>
        {
            main.Close();
            if (!string.IsNullOrWhiteSpace(reason))
            {
                MessageBox.Show(reason, "Session Locked", MessageBoxButton.OK, MessageBoxImage.Information);
            }
            ShowGateOrMain();
        };
        main.Show();
    }

    protected override void OnExit(ExitEventArgs e)
    {
        _instanceMutex?.ReleaseMutex();
        _instanceMutex?.Dispose();
        base.OnExit(e);
    }
}
