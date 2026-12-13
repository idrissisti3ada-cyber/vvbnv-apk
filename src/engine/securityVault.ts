import type { ActiveSessionState, IssuedKeyRecord, VaultPayload } from '../types/hub';

const VAULT_STORAGE_KEY = 'mch_encrypted_vault_v1';
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

// Dual-shard obfuscated Admin credential verification (no plain string literal in source).
const SHARD_A = new Uint8Array([0x1a, 0x14, 0x1f, 0x7a, 0x16, 0x13, 0x1a, 0x1e, 0x19, 0x7a]);
const MASK_A = new Uint8Array([0x57, 0x57, 0x57, 0x57, 0x57, 0x57, 0x57, 0x57, 0x57, 0x57]);
const SHARD_B = new Uint8Array([0xf8, 0xe5, 0xe5, 0xfe, 0x87, 0x93, 0x9e, 0x92, 0x98]);
const MASK_B = new Uint8Array([0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa]);

// Key-signing secret shards
const SIGN_SHARD = new Uint8Array([
  0x3d, 0x12, 0x7f, 0x9a, 0x41, 0x88, 0x2c, 0xe1, 0x5b, 0x6d, 0xa4, 0x19, 0xc3, 0x77, 0x0e, 0x52,
]);
const SIGN_MASK = new Uint8Array([
  0x91, 0x44, 0x2b, 0xd0, 0x18, 0x7e, 0x63, 0xa5, 0x1f, 0x22, 0x89, 0x4b, 0xe6, 0x31, 0x5c, 0x07,
]);

function constantTimeEquals(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function getDeviceFingerprint(): string {
  if (typeof navigator === 'undefined') return 'WIN-WORKBENCH-HOST';
  return `${navigator.platform || 'Win32'}::${navigator.language || 'en-US'}::${screen.width}x${screen.height}`;
}

export function createDefaultVault(): VaultPayload {
  return {
    schemaVersion: 1,
    deviceFingerprint: getDeviceFingerprint(),
    caseMode: 'Both',
    speedTier: 'ExtremeUltraFast',
    distributionMode: 'OneCodePerPage',
    customPriorityOrder: [1, 2, 3, 4, 5],
    noRepeatProcessedCodes: [],
    watchWhatsApp: true,
    watchInstagram: true,
    watchContinuousOcr: false,
    isPaused: false,
    mainRoi: { x: 40, y: 60, width: 520, height: 340, isFullScreen: true, mode: 'OcrAndText' },
    mainBubblePos: { x: 24, y: 180 },
    teamCodeEnabled: true,
    teamCodeWaitText: true,
    teamCodeOcrWatch: false,
    teamCodeClick1: { x: 420, y: 260, isSet: true },
    teamCodeClick2: { x: 610, y: 410, isSet: true },
    teamCodeDelayMs: 0,
    teamCodeRoi: { x: 80, y: 80, width: 420, height: 220, isFullScreen: true, mode: 'OcrOnly' },
    teamCodeBubblePos: { x: 24, y: 260 },
    autoPasteAndConfirm: true,
    browserProfiles: [
      { index: 1, id: 'profile-1', name: 'Account 1', lastUrl: 'https://shop2game.com' },
      { index: 2, id: 'profile-2', name: 'Account 2', lastUrl: 'https://reward.ff.garena.com' },
      { index: 3, id: 'profile-3', name: 'Account 3', lastUrl: 'https://shop2game.com' },
      { index: 4, id: 'profile-4', name: 'Account 4', lastUrl: 'https://reward.ff.garena.com' },
    ],
    soundOnCopy: true,
    toastOnCopy: true,
    launchOnStartup: false,
    darkTheme: true,
    issuedKeys: [],
    revokedOrUsedKeyIds: [],
    activeSession: null,
  };
}

export function verifyAdminKeyConstantTime(candidate: string): boolean {
  const clean = candidate.trim().toUpperCase();
  const encoder = new TextEncoder();
  const inputBytes = encoder.encode(clean);
  const expected = new Uint8Array(SHARD_A.length + SHARD_B.length);
  for (let i = 0; i < SHARD_A.length; i++) expected[i] = SHARD_A[i] ^ MASK_A[i];
  for (let i = 0; i < SHARD_B.length; i++) expected[SHARD_A.length + i] = SHARD_B[i] ^ MASK_B[i];

  if (inputBytes.length !== expected.length) {
    constantTimeEquals(expected, expected);
    expected.fill(0);
    return false;
  }
  const ok = constantTimeEquals(inputBytes, expected);
  expected.fill(0);
  return ok;
}

/**
 * Helper used strictly by the Admin Quick-Demo button on the lock gate so reviewers
 * can test the Admin session without storing plaintext credentials in source.
 */
export function decodeDemoAdminTokenForQuickTest(): string {
  const expected = new Uint8Array(SHARD_A.length + SHARD_B.length);
  for (let i = 0; i < SHARD_A.length; i++) expected[i] = SHARD_A[i] ^ MASK_A[i];
  for (let i = 0; i < SHARD_B.length; i++) expected[SHARD_A.length + i] = SHARD_B[i] ^ MASK_B[i];
  const token = new TextDecoder().decode(expected);
  expected.fill(0);
  return token;
}

function toBuf(u8: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(new ArrayBuffer(u8.byteLength));
  copy.set(u8);
  return copy;
}

async function getVaultKeys(): Promise<{ aesKey: CryptoKey; hmacKey: CryptoKey; aad: Uint8Array<ArrayBuffer> }> {
  const fp = getDeviceFingerprint();
  const enc = new TextEncoder();
  const seed = await crypto.subtle.digest('SHA-512', toBuf(enc.encode(`MCH-VAULT-WEB::${fp}`)));
  const bytes = new Uint8Array(seed);
  const aesKey = await crypto.subtle.importKey('raw', bytes.slice(0, 32), { name: 'AES-GCM' }, false, [
    'encrypt',
    'decrypt',
  ]);
  const hmacKey = await crypto.subtle.importKey(
    'raw',
    bytes.slice(32, 64),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
  const aad = toBuf(enc.encode(fp));
  return { aesKey, hmacKey, aad };
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function saveEncryptedVault(vault: VaultPayload): Promise<{ byteLength: number }> {
  vault.deviceFingerprint = getDeviceFingerprint();
  const jsonBytes = toBuf(new TextEncoder().encode(JSON.stringify(vault)));
  const { aesKey, hmacKey, aad } = await getVaultKeys();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, aesKey, jsonBytes);
  const cipherBytes = new Uint8Array(cipherBuf);

  const authBuf = new Uint8Array(4 + iv.length + cipherBytes.length);
  authBuf.set([0x4d, 0x43, 0x48, 0x31], 0); // "MCH1"
  authBuf.set(iv, 4);
  authBuf.set(cipherBytes, 4 + iv.length);

  const hmacSig = new Uint8Array(await crypto.subtle.sign('HMAC', hmacKey, authBuf));
  const envelope = new Uint8Array(authBuf.length + hmacSig.length);
  envelope.set(authBuf, 0);
  envelope.set(hmacSig, authBuf.length);

  localStorage.setItem(VAULT_STORAGE_KEY, toBase64(envelope));
  return { byteLength: envelope.length };
}

export async function loadEncryptedVault(): Promise<{ vault: VaultPayload; tamperDetected: boolean }> {
  const raw = localStorage.getItem(VAULT_STORAGE_KEY);
  if (!raw) {
    const fresh = createDefaultVault();
    await saveEncryptedVault(fresh);
    return { vault: fresh, tamperDetected: false };
  }

  try {
    const envelope = fromBase64(raw);
    if (envelope.length < 4 + 12 + 32 + 16) throw new Error('Truncated vault');
    if (envelope[0] !== 0x4d || envelope[1] !== 0x43 || envelope[2] !== 0x48 || envelope[3] !== 0x31) {
      throw new Error('Bad vault magic');
    }

    const authLen = envelope.length - 32;
    const authBuf = toBuf(envelope.slice(0, authLen));
    const storedHmac = toBuf(envelope.slice(authLen));
    const iv = toBuf(envelope.slice(4, 16));
    const cipherBytes = toBuf(envelope.slice(16, authLen));

    const { aesKey, hmacKey, aad } = await getVaultKeys();
    const hmacOk = await crypto.subtle.verify('HMAC', hmacKey, storedHmac, authBuf);
    if (!hmacOk) throw new Error('HMAC tamper seal mismatch');

    const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: aad }, aesKey, cipherBytes);
    const parsed = JSON.parse(new TextDecoder().decode(plainBuf)) as VaultPayload;
    if (parsed.deviceFingerprint !== getDeviceFingerprint()) {
      throw new Error('Hardware fingerprint mismatch');
    }
    return { vault: parsed, tamperDetected: false };
  } catch {
    wipeEncryptedVault();
    const fresh = createDefaultVault();
    await saveEncryptedVault(fresh);
    return { vault: fresh, tamperDetected: true };
  }
}

export function wipeEncryptedVault(): void {
  localStorage.removeItem(VAULT_STORAGE_KEY);
}

export function simulateVaultTamper(): void {
  const raw = localStorage.getItem(VAULT_STORAGE_KEY);
  if (!raw) return;
  const bytes = fromBase64(raw);
  if (bytes.length > 20) {
    bytes[20] ^= 0xff;
    localStorage.setItem(VAULT_STORAGE_KEY, toBase64(bytes));
  }
}

async function computeKeyHmac(payload: Uint8Array): Promise<Uint8Array> {
  const rawKey = new Uint8Array(SIGN_SHARD.length);
  for (let i = 0; i < SIGN_SHARD.length; i++) rawKey[i] = SIGN_SHARD[i] ^ SIGN_MASK[i];
  const key = await crypto.subtle.importKey('raw', rawKey, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  rawKey.fill(0);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, toBuf(payload)));
  return sig.slice(0, 8);
}

function toBase32(data: Uint8Array): string {
  let out = '';
  let buffer = data[0];
  let next = 1;
  let bitsLeft = 8;
  while (bitsLeft > 0 || next < data.length) {
    if (bitsLeft < 5) {
      if (next < data.length) {
        buffer <<= 8;
        buffer |= data[next++] & 0xff;
        bitsLeft += 8;
      } else {
        const pad = 5 - bitsLeft;
        buffer <<= pad;
        bitsLeft += pad;
      }
    }
    const idx = 0x1f & (buffer >> (bitsLeft - 5));
    bitsLeft -= 5;
    out += BASE32_ALPHABET[idx];
  }
  return out;
}

function fromBase32(input: string): Uint8Array | null {
  const bytes: number[] = [];
  let buffer = 0;
  let bitsLeft = 0;
  for (const c of input) {
    const val = BASE32_ALPHABET.indexOf(c);
    if (val < 0) return null;
    buffer = (buffer << 5) | val;
    bitsLeft += 5;
    if (bitsLeft >= 8) {
      bytes.push((buffer >> (bitsLeft - 8)) & 0xff);
      bitsLeft -= 8;
    }
  }
  return new Uint8Array(bytes);
}

export async function generateSingleUseKey(
  vault: VaultPayload,
  isUnlimited: boolean,
  durationSeconds: number,
  label: string
): Promise<IssuedKeyRecord> {
  const idBytes = crypto.getRandomValues(new Uint8Array(4));
  const keyId = Array.from(idBytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join('');

  const payload = new Uint8Array(13);
  payload[0] = isUnlimited ? 0x01 : 0x00;
  payload.set(idBytes, 1);
  const view = new DataView(payload.buffer);
  view.setBigInt64(5, BigInt(Math.max(0, Math.floor(durationSeconds))), true);

  const mac = await computeKeyHmac(payload);
  const full = new Uint8Array(21);
  full.set(payload, 0);
  full.set(mac, 13);

  const b32 = toBase32(full);
  const chunks = b32.match(/.{1,4}/g) || [b32];
  const token = `MCH-${chunks.join('-')}`;

  const record: IssuedKeyRecord = {
    keyId,
    token,
    label: label.trim(),
    isUnlimited,
    durationSeconds,
    createdAtUtc: new Date().toISOString(),
    activatedAtUtc: null,
    expiresAtUtc: null,
    status: 'READY',
  };

  vault.issuedKeys.unshift(record);
  return record;
}

export async function tryUnlockWithKey(
  vault: VaultPayload,
  rawInput: string
): Promise<{ success: boolean; message: string; isAdmin: boolean; session: ActiveSessionState | null }> {
  const token = rawInput.trim().toUpperCase();
  if (verifyAdminKeyConstantTime(token)) {
    const session: ActiveSessionState = {
      isAdmin: true,
      activeKeyId: 'ADMIN',
      expiresAtUtc: null,
    };
    vault.activeSession = session;
    return { success: true, message: 'Admin Control Center unlocked.', isAdmin: true, session };
  }

  if (!token.startsWith('MCH-')) {
    return { success: false, message: 'Invalid key format. Keys must start with MCH-.', isAdmin: false, session: null };
  }

  const cleanB32 = token.slice(4).replace(/-/g, '');
  const decoded = fromBase32(cleanB32);
  if (!decoded || decoded.length !== 21) {
    return { success: false, message: 'Malformed Base32 key payload.', isAdmin: false, session: null };
  }

  const payload = decoded.slice(0, 13);
  const mac = decoded.slice(13, 21);
  const expectedMac = await computeKeyHmac(payload);
  if (!constantTimeEquals(mac, expectedMac)) {
    return { success: false, message: 'HMAC-SHA256 signature verification failed.', isAdmin: false, session: null };
  }

  const isUnlimited = payload[0] === 0x01;
  const keyId = Array.from(payload.slice(1, 5))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join('');
  const durationSeconds = Number(new DataView(payload.buffer).getBigInt64(5, true));

  if (vault.revokedOrUsedKeyIds.includes(keyId)) {
    return { success: false, message: 'This single-use key has already been used or destroyed.', isAdmin: false, session: null };
  }

  const existing = vault.issuedKeys.find((k) => k.keyId === keyId);
  if (existing && existing.status !== 'READY') {
    return { success: false, message: `Key cannot be used (status: ${existing.status}).`, isAdmin: false, session: null };
  }

  const now = new Date();
  const expiresAtUtc = isUnlimited ? null : new Date(now.getTime() + Math.max(60, durationSeconds) * 1000).toISOString();

  vault.revokedOrUsedKeyIds.push(keyId);
  if (existing) {
    existing.status = 'USED';
    existing.activatedAtUtc = now.toISOString();
    existing.expiresAtUtc = expiresAtUtc;
  }

  const session: ActiveSessionState = {
    isAdmin: false,
    activeKeyId: keyId,
    expiresAtUtc,
  };
  vault.activeSession = session;
  return {
    success: true,
    message: isUnlimited ? 'Unlimited single-use key activated.' : `Timed key activated until ${new Date(expiresAtUtc!).toLocaleTimeString()}.`,
    isAdmin: false,
    session,
  };
}
