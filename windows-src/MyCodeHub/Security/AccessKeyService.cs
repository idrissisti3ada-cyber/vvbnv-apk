using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using MyCodeHub.Models;

namespace MyCodeHub.Security;

/// <summary>
/// Dual-shard obfuscated Admin verifier + Base32 HMAC-SHA256 offline single-use key engine.
/// </summary>
public sealed class AccessKeyService
{
    private const string Base32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

    // Dual-shard obfuscated admin key material (never stored as plain string literal in IL).
    // Decodes at runtime via XOR mask to "MCH-ADMIN-ROOT-9482".
    private static readonly byte[] ShardA = { 0x1A, 0x14, 0x1F, 0x7A, 0x16, 0x13, 0x1A, 0x1E, 0x19, 0x7A };
    private static readonly byte[] MaskA  = { 0x57, 0x57, 0x57, 0x57, 0x57, 0x57, 0x57, 0x57, 0x57, 0x57 };
    private static readonly byte[] ShardB = { 0xF8, 0xE5, 0xE5, 0xFE, 0x87, 0x93, 0x9E, 0x92, 0x98 };
    private static readonly byte[] MaskB  = { 0xAA, 0xAA, 0xAA, 0xAA, 0xAA, 0xAA, 0xAA, 0xAA, 0xAA };

    // Key-signing secret shard
    private static readonly byte[] SignShard = { 0x3D, 0x12, 0x7F, 0x9A, 0x41, 0x88, 0x2C, 0xE1, 0x5B, 0x6D, 0xA4, 0x19, 0xC3, 0x77, 0x0E, 0x52 };
    private static readonly byte[] SignMask  = { 0x91, 0x44, 0x2B, 0xD0, 0x18, 0x7E, 0x63, 0xA5, 0x1F, 0x22, 0x89, 0x4B, 0xE6, 0x31, 0x5C, 0x07 };

    public bool VerifyAdminKeyConstantTime(string candidate)
    {
        if (string.IsNullOrWhiteSpace(candidate)) return false;
        byte[] input = Encoding.UTF8.GetBytes(candidate.Trim().ToUpperInvariant());
        byte[] expected = new byte[ShardA.Length + ShardB.Length];
        try
        {
            for (int i = 0; i < ShardA.Length; i++) expected[i] = (byte)(ShardA[i] ^ MaskA[i]);
            for (int i = 0; i < ShardB.Length; i++) expected[ShardA.Length + i] = (byte)(ShardB[i] ^ MaskB[i]);

            if (input.Length != expected.Length)
            {
                // Run dummy fixed-time op before returning false to avoid length timing leak
                CryptographicOperations.FixedTimeEquals(expected, expected);
                return false;
            }
            return CryptographicOperations.FixedTimeEquals(input, expected);
        }
        finally
        {
            CryptographicOperations.ZeroMemory(expected);
        }
    }

    public IssuedKeyRecord GenerateKey(VaultPayload vault, bool isUnlimited, long durationSeconds, string label)
    {
        byte[] idBytes = RandomNumberGenerator.GetBytes(4);
        string keyId = Convert.ToHexString(idBytes);

        // Compact 13-byte binary payload: [1B flags][4B keyId][8B durationSeconds]
        byte[] payload = new byte[13];
        payload[0] = (byte)(isUnlimited ? 0x01 : 0x00);
        Buffer.BlockCopy(idBytes, 0, payload, 1, 4);
        Buffer.BlockCopy(BitConverter.GetBytes(durationSeconds), 0, payload, 5, 8);

        byte[] mac = ComputeHmac(payload);
        byte[] full = new byte[21]; // 13B payload + 8B truncated HMAC-SHA256
        Buffer.BlockCopy(payload, 0, full, 0, 13);
        Buffer.BlockCopy(mac, 0, full, 13, 8);

        string encoded = ToBase32(full);
        string formatted = "MCH-" + string.Join("-", Chunk(encoded, 4));

        var record = new IssuedKeyRecord
        {
            KeyId = keyId,
            Token = formatted,
            Label = label.Trim(),
            IsUnlimited = isUnlimited,
            DurationSeconds = durationSeconds,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            Status = KeyStatus.Ready
        };
        vault.IssuedKeys.Insert(0, record);
        return record;
    }

    public (bool Success, string Message, bool IsAdmin, ActiveSessionState? Session) TryUnlock(
        VaultPayload vault,
        string rawInput)
    {
        string token = rawInput.Trim().ToUpperInvariant();
        if (VerifyAdminKeyConstantTime(token))
        {
            var adminSession = new ActiveSessionState
            {
                IsAdmin = true,
                ActiveKeyId = "ADMIN",
                ExpiresAtUtc = null
            };
            vault.ActiveSession = adminSession;
            return (true, "Admin session unlocked.", true, adminSession);
        }

        if (!token.StartsWith("MCH-", StringComparison.Ordinal))
            return (false, "Invalid key format. Keys start with MCH-.", false, null);

        string cleanB32 = token.Substring(4).Replace("-", "");
        byte[]? decoded = FromBase32(cleanB32);
        if (decoded is null || decoded.Length != 21)
            return (false, "Malformed access key payload.", false, null);

        byte[] payload = decoded[..13];
        byte[] mac = decoded[13..21];
        byte[] expectedMac = ComputeHmac(payload)[..8];

        if (!CryptographicOperations.FixedTimeEquals(mac, expectedMac))
            return (false, "Key signature verification failed.", false, null);

        bool isUnlimited = payload[0] == 0x01;
        string keyId = Convert.ToHexString(payload[1..5]);
        long durationSeconds = BitConverter.ToInt64(payload, 5);

        if (vault.RevokedOrUsedKeyIds.Contains(keyId))
            return (false, "This single-use key has already been used or destroyed.", false, null);

        var existing = vault.IssuedKeys.FirstOrDefault(k => k.KeyId == keyId);
        if (existing is not null && existing.Status != KeyStatus.Ready)
            return (false, $"Key status is {existing.Status}.", false, null);

        DateTimeOffset now = DateTimeOffset.UtcNow;
        DateTimeOffset? expiresAt = isUnlimited ? null : now.AddSeconds(Math.Max(60, durationSeconds));

        vault.RevokedOrUsedKeyIds.Add(keyId);
        if (existing is not null)
        {
            existing.Status = KeyStatus.Used;
            existing.ActivatedAtUtc = now;
            existing.ExpiresAtUtc = expiresAt;
        }

        var session = new ActiveSessionState
        {
            IsAdmin = false,
            ActiveKeyId = keyId,
            ExpiresAtUtc = expiresAt
        };
        vault.ActiveSession = session;
        return (true, isUnlimited ? "Unlimited key accepted." : $"Key accepted. Expires at {expiresAt:u}.", false, session);
    }

    public bool DestroyKey(VaultPayload vault, string keyId)
    {
        vault.RevokedOrUsedKeyIds.Add(keyId);
        var record = vault.IssuedKeys.FirstOrDefault(k => k.KeyId == keyId);
        if (record is not null)
        {
            record.Status = KeyStatus.Destroyed;
        }
        bool locksActiveSession = vault.ActiveSession is { IsAdmin: false } s &&
                                  string.Equals(s.ActiveKeyId, keyId, StringComparison.OrdinalIgnoreCase);
        if (locksActiveSession)
        {
            vault.ActiveSession = null;
        }
        return locksActiveSession;
    }

    private static byte[] ComputeHmac(byte[] data)
    {
        byte[] key = new byte[SignShard.Length];
        try
        {
            for (int i = 0; i < SignShard.Length; i++) key[i] = (byte)(SignShard[i] ^ SignMask[i]);
            using var hmac = new HMACSHA256(key);
            return hmac.ComputeHash(data);
        }
        finally
        {
            CryptographicOperations.ZeroMemory(key);
        }
    }

    private static IEnumerable<string> Chunk(string s, int size)
    {
        for (int i = 0; i < s.Length; i += size)
            yield return s.Substring(i, Math.Min(size, s.Length - i));
    }

    private static string ToBase32(byte[] data)
    {
        var sb = new StringBuilder();
        int buffer = data[0], next = 1, bitsLeft = 8;
        while (bitsLeft > 0 || next < data.Length)
        {
            if (bitsLeft < 5)
            {
                if (next < data.Length)
                {
                    buffer <<= 8;
                    buffer |= data[next++] & 0xFF;
                    bitsLeft += 8;
                }
                else
                {
                    int pad = 5 - bitsLeft;
                    buffer <<= pad;
                    bitsLeft += pad;
                }
            }
            int idx = 0x1F & (buffer >> (bitsLeft - 5));
            bitsLeft -= 5;
            sb.Append(Base32Alphabet[idx]);
        }
        return sb.ToString();
    }

    private static byte[]? FromBase32(string input)
    {
        var bytes = new List<byte>();
        int buffer = 0, bitsLeft = 0;
        foreach (char c in input)
        {
            int val = Base32Alphabet.IndexOf(c);
            if (val < 0) return null;
            buffer = (buffer << 5) | val;
            bitsLeft += 5;
            if (bitsLeft >= 8)
            {
                bytes.Add((byte)((buffer >> (bitsLeft - 8)) & 0xFF));
                bitsLeft -= 8;
            }
        }
        return bytes.ToArray();
    }
}
