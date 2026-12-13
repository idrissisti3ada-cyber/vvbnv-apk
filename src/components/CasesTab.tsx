import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Scan,
  SquareDashedMousePointer,
} from 'lucide-react';
import { SPEED_PRESETS } from '../types/hub';
import type {
  CaseMode,
  DistributionMode,
  ExtractedCodeItem,
  SpeedTier,
  VaultPayload,
} from '../types/hub';
import { ToggleSwitch } from './ToggleSwitch';

interface CasesTabProps {
  vault: VaultPayload;
  onUpdateVault: (updater: (prev: VaultPayload) => VaultPayload) => void;
  onProcessInputBlocks: (blocks: string[], bypassBaseline?: boolean) => ExtractedCodeItem[];
  onCaptureBaseline: (blocks: string[]) => void;
  onInstantOcr: () => void;
  onStartRoiSelect: (target: 'main') => void;
  onOpenProfilesTab: () => void;
  onOpenGuide: () => void;
  onFloatQuickPage: (url: string) => void;
  lastExtracted: ExtractedCodeItem[];
  sessionSeenCount: number;
  baselineCount: number;
}

const EDGE_CASE_SAMPLE = `https://shop2game.com 14:32 12/05/2026
1.12ن3k45.67😯8@90sh9😝87;65
5-4512.8890-1122-3344
CODE 12345678
AB12
CD34 #' abc
EF56 تيتي 😝
S H 1 9 A B 3 4 C D 5 6`;

export const CasesTab: React.FC<CasesTabProps> = ({
  vault,
  onUpdateVault,
  onProcessInputBlocks,
  onCaptureBaseline,
  onInstantOcr,
  onStartRoiSelect,
  onOpenProfilesTab,
  onFloatQuickPage,
  lastExtracted,
  sessionSeenCount,
  baselineCount,
}) => {
  const [sandboxText, setSandboxText] = useState(EDGE_CASE_SAMPLE);
  const [priorityDraft, setPriorityDraft] = useState(vault.customPriorityOrder.join(', '));
  const [gestureGuideOpen, setGestureGuideOpen] = useState(false);

  const setCaseMode = (mode: CaseMode) => onUpdateVault((v) => ({ ...v, caseMode: mode }));
  const setSpeedTier = (tier: SpeedTier) => onUpdateVault((v) => ({ ...v, speedTier: tier }));
  const setDistribution = (mode: DistributionMode) =>
    onUpdateVault((v) => ({ ...v, distributionMode: mode }));

  const handleSavePriority = () => {
    const parsed = priorityDraft
      .split(/[\s,]+/)
      .map((s) => parseInt(s, 10))
      .filter((n) => !Number.isNaN(n) && n >= 1);
    if (parsed.length > 0) {
      onUpdateVault((v) => ({ ...v, customPriorityOrder: parsed }));
      setPriorityDraft(parsed.join(', '));
    }
  };

  const handleStepPriority = (delta: number) => {
    const current = [...vault.customPriorityOrder];
    if (delta < 0 && current.length > 1) current.pop();
    else if (delta > 0) current.push(current.length + 1);
    setPriorityDraft(current.join(', '));
    onUpdateVault((v) => ({ ...v, customPriorityOrder: current }));
  };

  const handlePresetPriority = (type: 'natural' | 'reverse') => {
    const len = Math.max(3, vault.customPriorityOrder.length);
    const next =
      type === 'natural'
        ? Array.from({ length: len }, (_, i) => i + 1)
        : Array.from({ length: len }, (_, i) => len - i);
    setPriorityDraft(next.join(', '));
    onUpdateVault((v) => ({ ...v, customPriorityOrder: next }));
  };

  const handleGenerate25Batch = () => {
    const lines: string[] = [];
    for (let i = 1; i <= 25; i++) {
      const p1 = String(1000 + i * 17).slice(0, 4);
      const p2 = String(2000 + i * 31).slice(0, 4);
      const p3 = String(3000 + i * 43).slice(0, 4);
      const p4 = String(4000 + i * 59).slice(0, 4);
      lines.push(`${i}. ${p1}-${p2}.${p3} ${p4}`);
    }
    setSandboxText(lines.join('\n'));
  };

  return (
    <div className="space-y-5">
      {/* Mode & Quick Actions Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          {(
            [
              { id: 'Shop2Game', label: 'Shop2Game' },
              { id: 'GarenaFF', label: 'Garena FF' },
              { id: 'Both', label: 'Both' },
            ] as { id: CaseMode; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setCaseMode(item.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                vault.caseMode === item.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onFloatQuickPage(
                vault.caseMode === 'GarenaFF' ? 'https://reward.ff.garena.com' : 'https://shop2game.com'
              )
            }
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Float Page
          </button>
          <button
            type="button"
            onClick={onOpenProfilesTab}
            className="px-3.5 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            Profiles
          </button>
        </div>
      </div>

      {/* Speed Presets */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Speed Tier
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Confirm {SPEED_PRESETS[vault.speedTier].initialConfirmDelayMs}ms · OCR{' '}
            {SPEED_PRESETS[vault.speedTier].ocrIntervalMs}ms · Wave{' '}
            {SPEED_PRESETS[vault.speedTier].waveStaggerMs}ms
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {(Object.keys(SPEED_PRESETS) as SpeedTier[]).map((tierKey) => {
            const preset = SPEED_PRESETS[tierKey];
            const active = vault.speedTier === tierKey;
            return (
              <button
                key={tierKey}
                type="button"
                onClick={() => setSpeedTier(tierKey)}
                className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {preset.label}
                </div>
                <div className="mt-1 text-base font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                  {preset.initialConfirmDelayMs}ms
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  OCR {preset.ocrIntervalMs}ms
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Watchers & Distribution Split */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Watchers & ROI */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Watchers & Screen Area
            </h2>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              {vault.mainRoi.isFullScreen
                ? 'Full Screen'
                : `${vault.mainRoi.width}×${vault.mainRoi.height}`}
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
            <ToggleSwitch
              checked={vault.watchWhatsApp}
              onChange={(val) => onUpdateVault((v) => ({ ...v, watchWhatsApp: val }))}
              label="WhatsApp UIA"
            />
            <ToggleSwitch
              checked={vault.watchInstagram}
              onChange={(val) => onUpdateVault((v) => ({ ...v, watchInstagram: val }))}
              label="Instagram UIA"
            />
            <ToggleSwitch
              checked={vault.watchContinuousOcr}
              onChange={(val) => onUpdateVault((v) => ({ ...v, watchContinuousOcr: val }))}
              label="Continuous OCR Watcher"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => onStartRoiSelect('main')}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 dark:bg-slate-800 text-white hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <SquareDashedMousePointer className="w-3.5 h-3.5" />
              <span>Select Area</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateVault((v) => ({ ...v, mainRoi: { ...v.mainRoi, isFullScreen: true } }))
              }
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Full</span>
            </button>
            <button
              type="button"
              onClick={onInstantOcr}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Scan className="w-3.5 h-3.5" />
              <span>Instant OCR</span>
            </button>
          </div>
        </div>

        {/* Distribution & Priority Order */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Distribution & Order
            </h2>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>History: {vault.noRepeatProcessedCodes.length}</span>
              <button
                type="button"
                onClick={() => onUpdateVault((v) => ({ ...v, noRepeatProcessedCodes: [] }))}
                className="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setDistribution('OneCodePerPage')}
              className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                vault.distributionMode === 'OneCodePerPage'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              1 Code / Page
            </button>
            <button
              type="button"
              onClick={() => setDistribution('AllPagesNoRepeat')}
              className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                vault.distributionMode === 'AllPagesNoRepeat'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              All · No Repeat
            </button>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-400">Priority Order</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleStepPriority(-1)}
                  className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono cursor-pointer"
                >
                  -1
                </button>
                <button
                  type="button"
                  onClick={() => handleStepPriority(1)}
                  className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono cursor-pointer"
                >
                  +1
                </button>
                <button
                  type="button"
                  onClick={() => handlePresetPriority('natural')}
                  className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  1..N
                </button>
                <button
                  type="button"
                  onClick={() => handlePresetPriority('reverse')}
                  className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  Rev
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={priorityDraft}
                onChange={(e) => setPriorityDraft(e.target.value)}
                aria-label="Priority order list"
                className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
              />
              <button
                type="button"
                onClick={handleSavePriority}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer shrink-0"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Extraction Sandbox */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Live Extraction & Dispatch Tester
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Baseline {baselineCount} · Session {sessionSeenCount}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleGenerate25Batch}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              25-Code Batch
            </button>
            <button
              type="button"
              onClick={() => onCaptureBaseline(sandboxText.split('\n\n'))}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Lock Baseline
            </button>
            <button
              type="button"
              onClick={() => onProcessInputBlocks(sandboxText.split('\n\n'), true)}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
            >
              Extract & Dispatch
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea
            value={sandboxText}
            onChange={(e) => setSandboxText(e.target.value)}
            rows={6}
            className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
            aria-label="OCR and watcher text input sandbox"
          />
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 overflow-y-auto max-h-40 space-y-1.5">
            {lastExtracted.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Extracted codes appear here in exact single-pass priority order and auto-fill matching open tabs.
              </p>
            ) : (
              lastExtracted.map((item, idx) => (
                <div
                  key={`${item.code}-${idx}`}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums"
                >
                  <span className="font-semibold">
                    #{idx + 1} · {item.code}
                  </span>
                  <span
                    className={
                      item.targetPlatform === 'Shop2Game'
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }
                  >
                    {item.targetPlatform}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Gesture Guide */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setGestureGuideOpen((v) => !v)}
          className="w-full px-5 py-3 flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
        >
          <span>Main Floating Bubble Gestures</span>
          {gestureGuideOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {gestureGuideOpen && (
          <div className="px-5 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-slate-600 dark:text-slate-400">
            <div><strong className="text-slate-900 dark:text-slate-100">1-Tap:</strong> Pause/Resume</div>
            <div><strong className="text-slate-900 dark:text-slate-100">2-Tap:</strong> Instant OCR</div>
            <div><strong className="text-slate-900 dark:text-slate-100">3-Tap:</strong> Continuous OCR</div>
            <div><strong className="text-slate-900 dark:text-slate-100">Right-Click:</strong> Watch ROI</div>
          </div>
        )}
      </div>
    </div>
  );
};
