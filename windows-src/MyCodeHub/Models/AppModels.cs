using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace MyCodeHub.Models;

public enum CaseMode
{
    Shop2Game,
    GarenaFF,
    Both
}

public enum SpeedTier
{
    Normal,
    Fast,
    UltraFast,
    ExtremeUltraFast
}

public enum DistributionMode
{
    OneCodePerPage,
    AllPagesNoRepeat
}

public enum WatchAreaMode
{
    OcrAndText,
    OcrOnly,
    TextOnly
}

public enum KeyStatus
{
    Ready,
    Used,
    Destroyed
}

public enum DurationUnit
{
    Minutes,
    Hours,
    Days
}

public sealed record SpeedPresetConfig(
    SpeedTier Tier,
    string Label,
    int InitialConfirmDelayMs,
    int OcrIntervalMs,
    int WaveStaggerMs,
    int[] ConfirmRetryDelaysMs,
    bool ElevateThreads,
    bool PreInjectMutationHelper
)
{
    public static SpeedPresetConfig Get(SpeedTier tier) => tier switch
    {
        SpeedTier.Normal => new(
            SpeedTier.Normal, "Normal", 80, 650, 1200, new[] { 80, 220 }, false, false),
        SpeedTier.Fast => new(
            SpeedTier.Fast, "Fast", 40, 250, 500, new[] { 40, 100, 200 }, false, true),
        SpeedTier.UltraFast => new(
            SpeedTier.UltraFast, "Ultra Fast", 20, 20, 20, new[] { 20, 45 }, true, true),
        SpeedTier.ExtremeUltraFast => new(
            SpeedTier.ExtremeUltraFast, "Extreme Ultra Fast", 0, 15, 120, new[] { 4, 10, 25 }, true, true),
        _ => Get(SpeedTier.UltraFast)
    };
}

public sealed class RoiRect
{
    public int X { get; set; }
    public int Y { get; set; }
    public int Width { get; set; }
    public int Height { get; set; }
    public bool IsFullScreen { get; set; } = true;
    public WatchAreaMode Mode { get; set; } = WatchAreaMode.OcrAndText;
}

public sealed class PointCoord
{
    public int X { get; set; }
    public int Y { get; set; }
    public bool IsSet { get; set; }
}

public sealed class BrowserProfileConfig
{
    public int Index { get; set; }
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string LastUrl { get; set; } = "https://shop2game.com";
    public double Left { get; set; } = 120;
    public double Top { get; set; } = 120;
    public double Width { get; set; } = 460;
    public double Height { get; set; } = 600;
}

public sealed class IssuedKeyRecord
{
    public string KeyId { get; set; } = string.Empty;
    public string Token { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public bool IsUnlimited { get; set; }
    public long DurationSeconds { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset? ActivatedAtUtc { get; set; }
    public DateTimeOffset? ExpiresAtUtc { get; set; }
    public KeyStatus Status { get; set; } = KeyStatus.Ready;
}

public sealed class ActiveSessionState
{
    public bool IsAdmin { get; set; }
    public string? ActiveKeyId { get; set; }
    public DateTimeOffset? ExpiresAtUtc { get; set; }
}

public sealed class VaultPayload
{
    public int SchemaVersion { get; set; } = 1;
    public string MachineFingerprint { get; set; } = string.Empty;
    public CaseMode CaseMode { get; set; } = CaseMode.Both;
    public SpeedTier SpeedTier { get; set; } = SpeedTier.ExtremeUltraFast;
    public DistributionMode DistributionMode { get; set; } = DistributionMode.OneCodePerPage;
    public List<int> CustomPriorityOrder { get; set; } = new() { 1, 2, 3, 4, 5 };
    public HashSet<string> NoRepeatProcessedCodes { get; set; } = new(StringComparer.OrdinalIgnoreCase);

    public bool WatchWhatsApp { get; set; } = true;
    public bool WatchInstagram { get; set; } = true;
    public bool WatchContinuousOcr { get; set; } = false;
    public bool IsPaused { get; set; } = false;
    public RoiRect MainRoi { get; set; } = new();
    public double MainBubbleLeft { get; set; } = 48;
    public double MainBubbleTop { get; set; } = 220;

    // Decoupled TeamCode configuration
    public bool TeamCodeEnabled { get; set; } = true;
    public bool TeamCodeWaitText { get; set; } = true;
    public bool TeamCodeOcrWatch { get; set; } = false;
    public PointCoord TeamCodeClick1 { get; set; } = new();
    public PointCoord TeamCodeClick2 { get; set; } = new();
    public int TeamCodeDelayMs { get; set; } = 0;
    public RoiRect TeamCodeRoi { get; set; } = new();
    public double TeamCodeBubbleLeft { get; set; } = 48;
    public double TeamCodeBubbleTop { get; set; } = 310;

    // Multi-profile browser settings
    public bool AutoPasteAndConfirm { get; set; } = true;
    public List<BrowserProfileConfig> BrowserProfiles { get; set; } = new();

    // App preferences
    public bool SoundOnCopy { get; set; } = true;
    public bool ToastOnCopy { get; set; } = true;
    public bool LaunchOnStartup { get; set; } = false;
    public bool DarkTheme { get; set; } = true;

    // Key registry & active session
    public List<IssuedKeyRecord> IssuedKeys { get; set; } = new();
    public HashSet<string> RevokedOrUsedKeyIds { get; set; } = new(StringComparer.OrdinalIgnoreCase);
    public ActiveSessionState? ActiveSession { get; set; }

    public static VaultPayload CreateDefault(string machineFingerprint)
    {
        var payload = new VaultPayload { MachineFingerprint = machineFingerprint };
        for (int i = 1; i <= 4; i++)
        {
            payload.BrowserProfiles.Add(new BrowserProfileConfig
            {
                Index = i,
                Id = $"profile-{i}",
                Name = $"Account {i}",
                LastUrl = i % 2 == 1 ? "https://shop2game.com" : "https://reward.ff.garena.com",
                Left = 100 + (i - 1) * 40,
                Top = 90 + (i - 1) * 30
            });
        }
        return payload;
    }
}

public sealed record ExtractedCodeItem(
    string Code,
    CaseMode TargetPlatform,
    int SourceOrder,
    string RawSnippet
);
