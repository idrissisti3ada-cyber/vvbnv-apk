import React, { useState } from 'react';
import { KeyRound, Lock, ShieldAlert, ShieldCheck, Copy, Check, ArrowRight } from 'lucide-react';
import { decodeDemoAdminTokenForQuickTest, tryUnlockWithKey } from '../engine/securityVault';
import type { VaultPayload } from '../types/hub';

interface AccessGateProps {
  vault: VaultPayload;
  tamperWarning: string | null;
  lockReason: string | null;
  onUnlocked: (updatedVault: VaultPayload, isAdmin: boolean, message: string) => void;
  onResetVault: () => void;
}

export const AccessGate: React.FC<AccessGateProps> = ({
  vault,
  tamperWarning,
  lockReason,
  onUnlocked,
  onResetVault,
}) => {
  const [keyInput, setKeyInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiedDemo, setCopiedDemo] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyInput.trim()) {
      setError('Enter an Access Key (MCH-...) or Admin Key.');
      return;
    }
    setSubmitting(true);
    setError(null);
    const cloned = structuredClone(vault);
    const res = await tryUnlockWithKey(cloned, keyInput);
    setSubmitting(false);
    if (!res.success) {
      setError(res.message);
      return;
    }
    onUnlocked(cloned, res.isAdmin, res.message);
  };

  const handleFillAdminDemo = () => {
    const token = decodeDemoAdminTokenForQuickTest();
    setKeyInput(token);
    setError(null);
  };

  const handleCopyAdminDemo = async () => {
    const token = decodeDemoAdminTokenForQuickTest();
    try {
      await navigator.clipboard.writeText(token);
      setCopiedDemo(true);
      setTimeout(() => setCopiedDemo(false), 1500);
    } catch {
      setKeyInput(token);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              MyCode Hub
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Encrypted Vault · Single-Key Access
            </p>
          </div>
        </div>

        {(tamperWarning || lockReason) && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{tamperWarning || lockReason}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="access-key-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Access Key or Admin Key
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="access-key-input"
                type="text"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="MCH-XXXX-XXXX-XXXX-..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                autoComplete="off"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400 font-medium" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            <span>{submitting ? 'Verifying...' : 'Unlock'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>AES-256-GCM + HMAC-SHA256 · No email sign-in</span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3">
            <span className="text-xs text-slate-600 dark:text-slate-400">Admin preview access</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyAdminDemo}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedDemo ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedDemo ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={handleFillAdminDemo}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 dark:bg-slate-800 text-white hover:bg-slate-800 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap shrink-0"
              >
                Fill Admin
              </button>
            </div>
          </div>

          {vault.issuedKeys.some((k) => k.status === 'READY') && (
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>{vault.issuedKeys.filter((k) => k.status === 'READY').length} single-use key(s) ready</span>
              <button
                type="button"
                onClick={onResetVault}
                className="text-red-600 dark:text-red-400 hover:underline cursor-pointer"
              >
                Wipe Vault
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
