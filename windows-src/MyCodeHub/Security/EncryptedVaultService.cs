using System;
using System.IO;
using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Win32;
using MyCodeHub.Models;

namespace MyCodeHub.Security;

/// <summary>
/// Single merged compressed binary vault protected with:
/// GZip + AES-256-GCM + Windows DPAPI + HMAC-SHA256 tamper seal bound to MachineGuid.
/// </summary>
public sealed class EncryptedVaultService
{
    private static readonly byte[] MagicHeader = { 0x4D, 0x43, 0x48, 0x56, 0x31 }; // "MCHV1"
    private readonly string _vaultFilePath;
    private readonly string _machineFingerprint;
    private readonly byte[] _entropy;

    public EncryptedVaultService()
    {
        string appDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "MyCodeHub");
        Directory.CreateDirectory(appDir);
        _vaultFilePath = Path.Combine(appDir, "vault.mch");
        _machineFingerprint = ReadMachineFingerprint();
        _entropy = SHA256.HashData(Encoding.UTF8.GetBytes($"MCH-VAULT-BOUND::{_machineFingerprint}"));
    }

    public string MachineFingerprint => _machineFingerprint;

    public bool VaultExists => File.Exists(_vaultFilePath);

    public VaultPayload LoadOrCreate(out bool tamperDetected)
    {
        tamperDetected = false;
        if (!File.Exists(_vaultFilePath))
        {
            var fresh = VaultPayload.CreateDefault(_machineFingerprint);
            Save(fresh);
            return fresh;
        }

        try
        {
            byte[] dpapiWrapped = File.ReadAllBytes(_vaultFilePath);
            byte[] rawEnvelope = ProtectedData.Unprotect(dpapiWrapped, _entropy, DataProtectionScope.CurrentUser);

            // Layout: [5B Magic][12B Nonce][16B Tag][32B HMAC][4B CipherLen][CipherBytes]
            if (rawEnvelope.Length < 5 + 12 + 16 + 32 + 4)
                throw new CryptographicException("Vault header truncated.");

            for (int i = 0; i < MagicHeader.Length; i++)
            {
                if (rawEnvelope[i] != MagicHeader[i])
                    throw new CryptographicException("Invalid vault magic header.");
            }

            int offset = 5;
            var nonce = rawEnvelope.AsSpan(offset, 12); offset += 12;
            var tag = rawEnvelope.AsSpan(offset, 16); offset += 16;
            var hmacStored = rawEnvelope.AsSpan(offset, 32); offset += 32;
            int cipherLen = BitConverter.ToInt32(rawEnvelope, offset); offset += 4;

            if (cipherLen <= 0 || offset + cipherLen != rawEnvelope.Length)
                throw new CryptographicException("Vault length mismatch.");

            var cipherBytes = rawEnvelope.AsSpan(offset, cipherLen);
            var (aesKey, hmacKey) = DeriveMachineKeys();

            // Verify HMAC-SHA256 tamper seal over magic + nonce + tag + cipherBytes
            using var hmac = new HMACSHA256(hmacKey);
            byte[] authBuffer = new byte[5 + 12 + 16 + cipherLen];
            Buffer.BlockCopy(rawEnvelope, 0, authBuffer, 0, 5 + 12 + 16);
            Buffer.BlockCopy(rawEnvelope, offset, authBuffer, 5 + 12 + 16, cipherLen);
            byte[] computedHmac = hmac.ComputeHash(authBuffer);

            if (!CryptographicOperations.FixedTimeEquals(computedHmac, hmacStored))
                throw new CryptographicException("Vault HMAC seal verification failed.");

            byte[] compressed = new byte[cipherLen];
            using var aes = new AesGcm(aesKey, 16);
            aes.Decrypt(nonce, cipherBytes, tag, compressed, _entropy);

            using var ms = new MemoryStream(compressed);
            using var gzip = new GZipStream(ms, CompressionMode.Decompress);
            var payload = JsonSerializer.Deserialize<VaultPayload>(gzip)
                ?? throw new InvalidDataException("Vault payload deserialized to null.");

            if (!string.Equals(payload.MachineFingerprint, _machineFingerprint, StringComparison.Ordinal))
                throw new CryptographicException("Hardware MachineGuid binding mismatch.");

            return payload;
        }
        catch
        {
            // Tampering or foreign machine detected: wipe vault immediately and lock
            WipeVault();
            tamperDetected = true;
            return VaultPayload.CreateDefault(_machineFingerprint);
        }
    }

    public void Save(VaultPayload payload)
    {
        payload.MachineFingerprint = _machineFingerprint;
        byte[] compressed;
        using (var ms = new MemoryStream())
        {
            using (var gzip = new GZipStream(ms, CompressionLevel.SmallestSize, leaveOpen: true))
            {
                JsonSerializer.Serialize(gzip, payload);
            }
            compressed = ms.ToArray();
        }

        var (aesKey, hmacKey) = DeriveMachineKeys();
        byte[] nonce = RandomNumberGenerator.GetBytes(12);
        byte[] tag = new byte[16];
        byte[] cipherBytes = new byte[compressed.Length];

        using (var aes = new AesGcm(aesKey, 16))
        {
            aes.Encrypt(nonce, compressed, cipherBytes, tag, _entropy);
        }

        byte[] authBuffer = new byte[5 + 12 + 16 + cipherBytes.Length];
        Buffer.BlockCopy(MagicHeader, 0, authBuffer, 0, 5);
        Buffer.BlockCopy(nonce, 0, authBuffer, 5, 12);
        Buffer.BlockCopy(tag, 0, authBuffer, 5 + 12, 16);
        Buffer.BlockCopy(cipherBytes, 0, authBuffer, 5 + 12 + 16, cipherBytes.Length);

        byte[] hmacBytes;
        using (var hmac = new HMACSHA256(hmacKey))
        {
            hmacBytes = hmac.ComputeHash(authBuffer);
        }

        byte[] envelope = new byte[5 + 12 + 16 + 32 + 4 + cipherBytes.Length];
        int offset = 0;
        Buffer.BlockCopy(MagicHeader, 0, envelope, offset, 5); offset += 5;
        Buffer.BlockCopy(nonce, 0, envelope, offset, 12); offset += 12;
        Buffer.BlockCopy(tag, 0, envelope, offset, 16); offset += 16;
        Buffer.BlockCopy(hmacBytes, 0, envelope, offset, 32); offset += 32;
        Buffer.BlockCopy(BitConverter.GetBytes(cipherBytes.Length), 0, envelope, offset, 4); offset += 4;
        Buffer.BlockCopy(cipherBytes, 0, envelope, offset, cipherBytes.Length);

        byte[] dpapiWrapped = ProtectedData.Protect(envelope, _entropy, DataProtectionScope.CurrentUser);
        File.WriteAllBytes(_vaultFilePath, dpapiWrapped);
    }

    public void WipeVault()
    {
        try
        {
            if (File.Exists(_vaultFilePath))
            {
                long len = new FileInfo(_vaultFilePath).Length;
                if (len > 0)
                {
                    File.WriteAllBytes(_vaultFilePath, RandomNumberGenerator.GetBytes((int)Math.Min(len, 1024 * 1024)));
                }
                File.Delete(_vaultFilePath);
            }
        }
        catch
        {
            // Ignore wipe I/O errors
        }
    }

    private (byte[] AesKey, byte[] HmacKey) DeriveMachineKeys()
    {
        byte[] master = SHA512.HashData(Encoding.UTF8.GetBytes($"MCH::{_machineFingerprint}::{Environment.MachineName}"));
        return (master[..32], master[32..64]);
    }

    private static string ReadMachineFingerprint()
    {
        try
        {
            using var view = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, RegistryView.Registry64);
            using var crypto = view.OpenSubKey(@"SOFTWARE\Microsoft\Cryptography");
            var guid = crypto?.GetValue("MachineGuid")?.ToString();
            if (!string.IsNullOrWhiteSpace(guid))
                return guid.Trim();
        }
        catch
        {
            // Fallback below
        }
        return $"{Environment.MachineName}:{Environment.UserName}";
    }
}
