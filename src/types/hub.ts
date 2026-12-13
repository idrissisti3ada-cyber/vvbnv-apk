export type CaseMode = 'Shop2Game' | 'GarenaFF' | 'Both';

export type SpeedTier = 'Normal' | 'Fast' | 'UltraFast' | 'ExtremeUltraFast';

export type DistributionMode = 'OneCodePerPage' | 'AllPagesNoRepeat';

export type WatchAreaMode = 'OcrAndText' | 'OcrOnly' | 'TextOnly';

export type KeyStatus = 'READY' | 'USED' | 'DESTROYED';

export type DurationUnit = 'Minutes' | 'Hours' | 'Days';

export type MainTab = 'Cases' | 'teamcode' | 'Browsers' | 'Settings' | 'Admin' | 'WindowsBuild';

export type GuideLanguage = 'Both' | 'English' | 'Arabic';

export type GuideCategory =
  | 'All'
  | 'Setup & Keys'
  | 'Cases & Speed'
  | 'Watchers & OCR'
  | 'Main Bubble'
  | 'Order & Fill All'
  | 'teamcode'
  | 'Browsers'
  | 'Settings & Admin';

export interface SpeedPresetConfig {
  tier: SpeedTier;
  label: string;
  initialConfirmDelayMs: number;
  ocrIntervalMs: number;
  waveStaggerMs: number;
  confirmRetriesMs: number[];
  elevateThreads: boolean;
  preInjectMutationHelper: boolean;
  summary: string;
}

export const SPEED_PRESETS: Record<SpeedTier, SpeedPresetConfig> = {
  Normal: {
    tier: 'Normal',
    label: 'Normal',
    initialConfirmDelayMs: 80,
    ocrIntervalMs: 650,
    waveStaggerMs: 1200,
    confirmRetriesMs: [80, 220],
    elevateThreads: false,
    preInjectMutationHelper: false,
    summary: 'Balanced timing (80ms confirm, 650ms OCR, 1200ms wave)',
  },
  Fast: {
    tier: 'Fast',
    label: 'Fast',
    initialConfirmDelayMs: 40,
    ocrIntervalMs: 250,
    waveStaggerMs: 500,
    confirmRetriesMs: [40, 100, 200],
    elevateThreads: false,
    preInjectMutationHelper: true,
    summary: 'Snappy everyday timing (40ms confirm, 250ms OCR, 500ms wave)',
  },
  UltraFast: {
    tier: 'UltraFast',
    label: 'Ultra Fast',
    initialConfirmDelayMs: 20,
    ocrIntervalMs: 20,
    waveStaggerMs: 20,
    confirmRetriesMs: [20, 45],
    elevateThreads: true,
    preInjectMutationHelper: true,
    summary: '20ms confirm · 20ms OCR · 20ms wave stagger',
  },
  ExtremeUltraFast: {
    tier: 'ExtremeUltraFast',
    label: 'Extreme Ultra Fast',
    initialConfirmDelayMs: 0,
    ocrIntervalMs: 15,
    waveStaggerMs: 120,
    confirmRetriesMs: [4, 10, 25],
    elevateThreads: true,
    preInjectMutationHelper: true,
    summary: 'DXGI diff + pre-injected __fastRedeem (0ms, 4/10/25ms retries)',
  },
};

export interface RoiRect {
  x: number;
  y: number;
  width: number;
  height: number;
  isFullScreen: boolean;
  mode: WatchAreaMode;
}

export interface PointCoord {
  x: number;
  y: number;
  isSet: boolean;
}

export interface BrowserProfileConfig {
  index: number;
  id: string;
  name: string;
  lastUrl: string;
}

export interface FloatingBrowserTab {
  instanceId: string;
  profileIndex: number;
  profileName: string;
  url: string;
  x: number;
  y: number;
  width: number;
  height: number;
  minimized: boolean;
  confirmed: boolean;
  lastCode?: string;
  confirmedAt?: string;
}

export interface IssuedKeyRecord {
  keyId: string;
  token: string;
  label: string;
  isUnlimited: boolean;
  durationSeconds: number;
  createdAtUtc: string;
  activatedAtUtc: string | null;
  expiresAtUtc: string | null;
  status: KeyStatus;
}

export interface ActiveSessionState {
  isAdmin: boolean;
  activeKeyId: string;
  expiresAtUtc: string | null;
}

export interface VaultPayload {
  schemaVersion: number;
  deviceFingerprint: string;
  caseMode: CaseMode;
  speedTier: SpeedTier;
  distributionMode: DistributionMode;
  customPriorityOrder: number[];
  noRepeatProcessedCodes: string[];

  watchWhatsApp: boolean;
  watchInstagram: boolean;
  watchContinuousOcr: boolean;
  isPaused: boolean;
  mainRoi: RoiRect;
  mainBubblePos: { x: number; y: number };

  teamCodeEnabled: boolean;
  teamCodeWaitText: boolean;
  teamCodeOcrWatch: boolean;
  teamCodeClick1: PointCoord;
  teamCodeClick2: PointCoord;
  teamCodeDelayMs: number;
  teamCodeRoi: RoiRect;
  teamCodeBubblePos: { x: number; y: number };

  autoPasteAndConfirm: boolean;
  browserProfiles: BrowserProfileConfig[];

  soundOnCopy: boolean;
  toastOnCopy: boolean;
  launchOnStartup: boolean;
  darkTheme: boolean;

  issuedKeys: IssuedKeyRecord[];
  revokedOrUsedKeyIds: string[];
  activeSession: ActiveSessionState | null;
}

export interface ExtractedCodeItem {
  code: string;
  targetPlatform: 'Shop2Game' | 'GarenaFF';
  sourceOrder: number;
  rawSnippet: string;
}
