using System;
using System.Windows;
using MyCodeHub.Models;
using MyCodeHub.Security;

namespace MyCodeHub.Windows;

public partial class AccessGateWindow : Window
{
    private readonly EncryptedVaultService _vaultService;
    private readonly AccessKeyService _keyService;
    private readonly VaultPayload _vault;

    public event EventHandler<bool>? Unlocked;

    public AccessGateWindow(EncryptedVaultService vaultService, AccessKeyService keyService, VaultPayload vault)
    {
        InitializeComponent();
        _vaultService = vaultService;
        _keyService = keyService;
        _vault = vault;
    }

    private void OnUnlockClicked(object sender, RoutedEventArgs e)
    {
        var result = _keyService.TryUnlock(_vault, KeyInput.Text);
        if (!result.Success)
        {
            ErrorText.Text = result.Message;
            ErrorText.Visibility = Visibility.Visible;
            return;
        }

        _vaultService.Save(_vault);
        Unlocked?.Invoke(this, result.IsAdmin);
    }
}
