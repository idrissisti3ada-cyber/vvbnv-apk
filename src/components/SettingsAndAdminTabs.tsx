import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { generateSingleUseKey } from '../engine/securityVault';
import type { DurationUnit, VaultPayload } from '../types/hub';
import { ToggleSwitch } from './ToggleSwitch';

interface SettingsTabProps {
  vault: VaultPayload;
  vaultByteSize: number;
  onUpdateVault: (updater: (prev: VaultPayload) => VaultPayload) => void;
  onOpenGuide: () => void;
  onLockApp: () => void;
  onSimulateTamper: () => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  vault,
  vaultByteSize,
  onUpdateVault,
  onOpenGuide,
  onLockApp,
  onSimulateTamper,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
          Feedback & Startup
        </h2>
        <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
          <ToggleSwitch
            checked={vault.soundOnCopy}
            onChange={(val) => onUpdateVault((v) => ({ ...v, soundOnCopy: val }))}
            label="Sound chime on copy / confirm"
          />
          <ToggleSwitch
            checked={vault.toastOnCopy}
            onChange={(val) => onUpdateVault((v) => ({ ...v, toastOnCopy: val }))}
            label="Toast notifications on capture"
          />
          <ToggleSwitch
            checked={vault.launchOnStartup}
            onChange={(val) => onUpdateVault((v) => ({ ...v, launchOnStartup: val }))}
            label="Launch on Windows Startup"
          />
          <ToggleSwitch
            checked={vault.autoPasteAndConfirm}
            onChange={(val) => onUpdateVault((v) => ({ ...v, autoPasteAndConfirm: val }))}
            label="Auto-paste & confirm on redeem pages"
          />
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Native Runtime & Encrypted Vault
        </h2>
        <div className="space-y-2 text-xs">
          {[
            { name: 'AES-256-GCM + HMAC-SHA256 Vault', value: `${vaultByteSize} bytes` },
            { name: 'DXGI Desktop Duplication + BitBlt', value: 'Ready' },
            { name: 'Windows.Media.Ocr + UIA + Clipboard', value: 'Configured' },
            { name: 'WebView2 Isolated Profiles', value: `${vault.browserProfiles.length} profiles` },
          ].map((row) => (
            <div
              key={row.name}
              className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
            >
              <span className="text-slate-700 dark:text-slate-300">{row.name}</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">{row.value}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onOpenGuide}
            className="px-3.5 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Bilingual Guide</span>
          </button>
          <button
            type="button"
            onClick={onSimulateTamper}
            className="px-3.5 py-2 rounded-xl text-xs font-medium border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Test Tamper Wipe</span>
          </button>
          <button
            type="button"
            onClick={onLockApp}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Lock App</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface AdminTabProps {
  vault: VaultPayload;
  onUpdateVault: (updater: (prev: VaultPayload) => VaultPayload) => void;
  onWipeVaultAndExit: () => void;
  onNotify: (msg: string) => void;
}

const DURATION_PRESETS = [
  { label: '15 Min', seconds: 900 },
  { label: '1 Hour', seconds: 3600 },
  { label: '6 Hours', seconds: 21600 },
  { label: '24 Hours', seconds: 86400 },
  { label: '3 Days', seconds: 259200 },
  { label: '7 Days', seconds: 604800 },
  { label: '30 Days', seconds: 2592000 },
  { label: 'Unlimited', seconds: 0 },
];

export const AdminTab: React.FC<AdminTabProps> = ({
  vault,
  onUpdateVault,
  onWipeVaultAndExit,
  onNotify,
}) => {
  const [selectedSeconds, setSelectedSeconds] = useState<number>(3600);
  const [isCustom, setIsCustom] = useState(false);
  const [customAmount, setCustomAmount] = useState('45');
  const [customUnit, setCustomUnit] = useState<DurationUnit>('Minutes');
  const [label, setLabel] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleGenerate = async () => {
    let seconds = selectedSeconds;
    if (isCustom) {
      const amt = Math.max(1, parseInt(customAmount, 10) || 1);
      const mult = customUnit === 'Minutes' ? 60 : customUnit === 'Hours' ? 3600 : 86400;
      seconds = amt * mult;
    }

    const cloned = structuredClone(vault);
    const rec = await generateSingleUseKey(cloned, !isCustom && selectedSeconds === 0, seconds, label);
    onUpdateVault(() => cloned);
    setLabel('');
    try {
      await navigator.clipboard.writeText(rec.token);
      setCopiedId(rec.keyId);
      setTimeout(() => setCopiedId(null), 1800);
      onNotify(`Generated & copied single-use key ${rec.token}`);
    } catch {
      onNotify(`Generated key ${rec.token}`);
    }
  };

  const handleDestroyKey = (keyId: string) => {
    onUpdateVault((v) => ({
      ...v,
      revokedOrUsedKeyIds: v.revokedOrUsedKeyIds.includes(keyId)
        ? v.revokedOrUsedKeyIds
        : [...v.revokedOrUsedKeyIds, keyId],
      issuedKeys: v.issuedKeys.map((k) => (k.keyId === keyId ? { ...k, status: 'DESTROYED' } : k)),
    }));
    onNotify(`Destroyed key ${keyId} inside encrypted vault.`);
  };

  const handleRemoveRecord = (keyId: string) => {
    onUpdateVault((v) => ({
      ...v,
      issuedKeys: v.issuedKeys.filter((k) => k.keyId !== keyId),
    }));
  };

  const copyToken = async (keyId: string, token: string) => {
    try {
      await navigator.clipboard.writeText(token);
      setCopiedId(keyId);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      onNotify(token);
    }
  };

  return (
    <div className="space-y-5">
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Single-Use Key Generator
            </h2>
          </div>
          <button
            type="button"
            onClick={onWipeVaultAndExit}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            Wipe Encrypted Vault & Exit
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {DURATION_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setIsCustom(false);
                setSelectedSeconds(p.seconds);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                !isCustom && selectedSeconds === p.seconds
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setIsCustom(true)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              isCustom
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            Custom
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isCustom && (
            <>
              <input
                type="number"
                min={1}
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                aria-label="Custom duration amount"
                className="w-24 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
              />
              <select
                value={customUnit}
                onChange={(e) => setCustomUnit(e.target.value as DurationUnit)}
                aria-label="Custom duration unit"
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
              >
                <option value="Minutes">Minutes</option>
                <option value="Hours">Hours</option>
                <option value="Days">Days</option>
              </select>
            </>
          )}
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Optional user label (e.g. Operator #4)"
            className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
          />
          <button
            type="button"
            onClick={handleGenerate}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Generate Key</span>
          </button>
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Issued Keys ({vault.issuedKeys.length})
        </h3>
        {vault.issuedKeys.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No keys generated yet. Generate a timed or unlimited Base32 key above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 pr-3 font-medium">Access Key Token</th>
                  <th className="py-2 pr-3 font-medium">Label</th>
                  <th className="py-2 pr-3 font-medium">Duration</th>
                  <th className="py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {vault.issuedKeys.map((k) => (
                  <tr key={k.keyId} className="hover:bg-slate-50 dark:hover:bg-slate-950/60">
                    <td className="py-2.5 pr-3 font-semibold">
                      <span
                        className={
                          k.status === 'READY'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : k.status === 'USED'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-red-600 dark:text-red-400'
                        }
                      >
                        {k.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums">{k.token}</td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{k.label || '—'}</td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {k.isUnlimited ? 'Unlimited' : `${Math.round(k.durationSeconds / 60)} min`}
                    </td>
                    <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => copyToken(k.keyId, k.token)}
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === k.keyId ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        <span>Copy</span>
                      </button>
                      {k.status !== 'DESTROYED' && (
                        <button
                          type="button"
                          onClick={() => handleDestroyKey(k.keyId)}
                          className="px-2 py-1 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3 h-3" />
                          <span>Destroy</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveRecord(k.keyId)}
                        className="px-2 py-1 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
