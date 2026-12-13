import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Minimize2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { FloatingBrowserTab, RoiRect, VaultPayload, WatchAreaMode } from '../types/hub';
import { ToggleSwitch } from './ToggleSwitch';

interface BrowsersTabProps {
  vault: VaultPayload;
  openTabs: FloatingBrowserTab[];
  onUpdateVault: (updater: (prev: VaultPayload) => VaultPayload) => void;
  onLaunchFloatingTab: (profileIndex: number, url: string) => void;
  onRestoreTab: (instanceId: string) => void;
  onMinimizeTab: (instanceId: string) => void;
  onCloseTab: (instanceId: string) => void;
  onCloseAllTabs: () => void;
}

export const BrowsersTab: React.FC<BrowsersTabProps> = ({
  vault,
  openTabs,
  onUpdateVault,
  onLaunchFloatingTab,
  onRestoreTab,
  onMinimizeTab,
  onCloseTab,
  onCloseAllTabs,
}) => {
  const [selectedProfileIdx, setSelectedProfileIdx] = useState<number>(1);
  const [customUrl, setCustomUrl] = useState('https://shop2game.com');

  const handleAddProfile = () => {
    if (vault.browserProfiles.length >= 8) return;
    const nextIdx = Math.max(0, ...vault.browserProfiles.map((p) => p.index)) + 1;
    onUpdateVault((v) => ({
      ...v,
      browserProfiles: [
        ...v.browserProfiles,
        {
          index: nextIdx,
          id: `profile-${nextIdx}`,
          name: `Account ${nextIdx}`,
          lastUrl: 'https://shop2game.com',
        },
      ],
    }));
  };

  const handleDeleteProfile = (index: number) => {
    if (vault.browserProfiles.length <= 1) return;
    onUpdateVault((v) => ({
      ...v,
      browserProfiles: v.browserProfiles.filter((p) => p.index !== index),
    }));
  };

  return (
    <div className="space-y-5">
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Isolated WebView2 Profiles ({vault.browserProfiles.length}/8)
          </h2>
          <div className="flex items-center gap-3">
            <div className="w-52">
              <ToggleSwitch
                checked={vault.autoPasteAndConfirm}
                onChange={(val) => onUpdateVault((v) => ({ ...v, autoPasteAndConfirm: val }))}
                label="Auto-paste & confirm"
              />
            </div>
            <button
              type="button"
              onClick={handleAddProfile}
              disabled={vault.browserProfiles.length >= 8}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-800 text-white hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {vault.browserProfiles.map((p) => (
            <div
              key={p.id}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  P{p.index} · {p.name}
                </span>
                {vault.browserProfiles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteProfile(p.index)}
                    aria-label={`Delete ${p.name}`}
                    className="text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onLaunchFloatingTab(p.index, 'https://shop2game.com')}
                  className="flex-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                >
                  Float s2g
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchFloatingTab(p.index, 'https://reward.ff.garena.com')}
                  className="flex-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
                >
                  Float reward.ff
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <select
            value={selectedProfileIdx}
            onChange={(e) => setSelectedProfileIdx(Number(e.target.value))}
            aria-label="Select profile to open"
            className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
          >
            {vault.browserProfiles.map((p) => (
              <option key={p.id} value={p.index}>
                P{p.index}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            aria-label="Custom browser URL"
            className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
          />
          <button
            type="button"
            onClick={() => onLaunchFloatingTab(selectedProfileIdx, customUrl)}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer shrink-0"
          >
            Open Floating
          </button>
        </div>
      </div>

      {/* Active Floating Tabs */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Active Floating Windows ({openTabs.length})
          </h3>
          {openTabs.length > 0 && (
            <button
              type="button"
              onClick={onCloseAllTabs}
              className="px-2.5 py-1 rounded-lg text-xs font-medium bg-red-600 hover:bg-red-700 text-white cursor-pointer"
            >
              Close All
            </button>
          )}
        </div>
        {openTabs.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No floating windows open. Launch any profile above.
          </p>
        ) : (
          <div className="space-y-2">
            {openTabs.map((tab) => (
              <div
                key={tab.instanceId}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    P{tab.profileIndex} · {tab.profileName} {tab.confirmed ? '✓' : ''}
                  </div>
                  <div className="font-mono text-slate-500 dark:text-slate-400 truncate">{tab.url}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => (tab.minimized ? onRestoreTab(tab.instanceId) : onMinimizeTab(tab.instanceId))}
                    className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {tab.minimized ? 'Restore' : 'Minimize'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onCloseTab(tab.instanceId)}
                    className="px-2 py-1 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5" />
            <span>External WebView2 / Edge / Chrome ready</span>
          </span>
          <button
            type="button"
            onClick={() => onLaunchFloatingTab(1, 'https://shop2game.com')}
            className="text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <ExternalLink className="w-3 h-3" />
            <span>Quick Open</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface DesktopStageProps {
  vault: VaultPayload;
  openTabs: FloatingBrowserTab[];
  clipboardCode: string;
  tapAnimation: { x1: number; y1: number; x2: number; y2: number; active: boolean } | null;
  pickTargetSlot: 1 | 2 | null;
  roiSelectMode: 'main' | 'teamcode' | null;
  mainBubbleFlash: boolean;
  onUpdateTab: (instanceId: string, patch: Partial<FloatingBrowserTab>) => void;
  onManualFillTab: (instanceId: string) => void;
  onCloseTab: (instanceId: string) => void;
  onMainBubbleSingleTap: () => void;
  onMainBubbleDoubleTap: () => void;
  onMainBubbleTripleTap: () => void;
  onMainBubbleRoi: () => void;
  onTcBubbleSingleTap: () => void;
  onTcBubblePickCoord: () => void;
  onTcBubbleTripleTap: () => void;
  onTcBubbleOcrToggle: () => void;
  onCoordPicked: (x: number, y: number) => void;
  onRoiCommitted: (rect: RoiRect) => void;
  onCancelOverlay: () => void;
}

export const DesktopStage: React.FC<DesktopStageProps> = ({
  vault,
  openTabs,
  clipboardCode,
  tapAnimation,
  pickTargetSlot,
  roiSelectMode,
  mainBubbleFlash,
  onUpdateTab,
  onManualFillTab,
  onCloseTab,
  onMainBubbleSingleTap,
  onMainBubbleDoubleTap,
  onMainBubbleTripleTap,
  onMainBubbleRoi,
  onTcBubbleSingleTap,
  onTcBubblePickCoord,
  onTcBubbleTripleTap,
  onTcBubbleOcrToggle,
  onCoordPicked,
  onRoiCommitted,
  onCancelOverlay,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [roiDraft, setRoiDraft] = useState<{ startX: number; startY: number; curX: number; curY: number } | null>(null);
  const [roiWatchMode, setRoiWatchMode] = useState<WatchAreaMode>('OcrAndText');
  const mainTapTimer = useRef<number | null>(null);
  const mainTapCount = useRef(0);
  const tcTapTimer = useRef<number | null>(null);
  const tcTapCount = useRef(0);

  const handleMainBubbleClick = () => {
    mainTapCount.current += 1;
    if (mainTapTimer.current) window.clearTimeout(mainTapTimer.current);
    mainTapTimer.current = window.setTimeout(() => {
      const count = mainTapCount.current;
      mainTapCount.current = 0;
      if (count === 1) onMainBubbleSingleTap();
      else if (count === 2) onMainBubbleDoubleTap();
      else onMainBubbleTripleTap();
    }, 240);
  };

  const handleTcBubbleClick = () => {
    tcTapCount.current += 1;
    if (tcTapTimer.current) window.clearTimeout(tcTapTimer.current);
    tcTapTimer.current = window.setTimeout(() => {
      const count = tcTapCount.current;
      tcTapCount.current = 0;
      if (count === 1) onTcBubbleSingleTap();
      else if (count === 2) onTcBubblePickCoord();
      else onTcBubbleTripleTap();
    }, 240);
  };

  const handleStageMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = Math.round(e.clientX - rect.left);
    const y = Math.round(e.clientY - rect.top);

    if (pickTargetSlot !== null) {
      onCoordPicked(x, y);
      return;
    }
    if (roiSelectMode !== null) {
      setRoiDraft({ startX: x, startY: y, curX: x, curY: y });
    }
  };

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!roiDraft || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    setRoiDraft({
      ...roiDraft,
      curX: Math.round(e.clientX - rect.left),
      curY: Math.round(e.clientY - rect.top),
    });
  };

  const handleStageMouseUp = () => {
    if (!roiDraft || !roiSelectMode) return;
    const x = Math.min(roiDraft.startX, roiDraft.curX);
    const y = Math.min(roiDraft.startY, roiDraft.curY);
    const width = Math.abs(roiDraft.curX - roiDraft.startX);
    const height = Math.abs(roiDraft.curY - roiDraft.startY);
    setRoiDraft(null);
    onRoiCommitted({
      x,
      y,
      width,
      height,
      isFullScreen: width < 20 || height < 20,
      mode: roiWatchMode,
    });
  };

  return (
    <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
          Desktop Overlay & Floating Browsers
        </h3>
        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
          {clipboardCode || 'Clipboard empty'}
        </span>
      </div>

      <div
        ref={stageRef}
        onMouseDown={handleStageMouseDown}
        onMouseMove={handleStageMouseMove}
        onMouseUp={handleStageMouseUp}
        className={`relative h-[540px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 overflow-hidden select-none ${
          pickTargetSlot !== null || roiSelectMode !== null ? 'cursor-crosshair' : ''
        }`}
      >
        {!vault.mainRoi.isFullScreen && (
          <div
            style={{
              left: vault.mainRoi.x,
              top: vault.mainRoi.y,
              width: vault.mainRoi.width,
              height: vault.mainRoi.height,
            }}
            className="absolute border-2 border-dashed border-blue-500/70 bg-blue-500/5 pointer-events-none rounded"
          >
            <span className="text-[10px] font-mono text-blue-600 dark:text-blue-400 px-1.5 py-0.5 bg-white/80 dark:bg-slate-900/80 rounded-br">
              ROI · {vault.mainRoi.mode}
            </span>
          </div>
        )}

        {vault.teamCodeClick1.isSet && (
          <div
            style={{ left: vault.teamCodeClick1.x - 10, top: vault.teamCodeClick1.y - 10 }}
            className="absolute w-5 h-5 rounded-full border-2 border-violet-500 bg-violet-500/20 pointer-events-none flex items-center justify-center text-[9px] font-mono font-bold text-violet-700 dark:text-violet-300"
          >
            1
          </div>
        )}
        {vault.teamCodeClick2.isSet && (
          <div
            style={{ left: vault.teamCodeClick2.x - 10, top: vault.teamCodeClick2.y - 10 }}
            className="absolute w-5 h-5 rounded-full border-2 border-violet-500 bg-violet-500/20 pointer-events-none flex items-center justify-center text-[9px] font-mono font-bold text-violet-700 dark:text-violet-300"
          >
            2
          </div>
        )}

        {tapAnimation?.active && (
          <>
            <div
              style={{ left: tapAnimation.x1 - 16, top: tapAnimation.y1 - 16 }}
              className="absolute w-8 h-8 rounded-full border-2 border-violet-400 animate-ping pointer-events-none"
            />
            <div
              style={{ left: tapAnimation.x2 - 16, top: tapAnimation.y2 - 16 }}
              className="absolute w-8 h-8 rounded-full border-2 border-emerald-400 animate-ping pointer-events-none"
            />
          </>
        )}

        {/* Main Floating Bubble */}
        <button
          type="button"
          onClick={handleMainBubbleClick}
          onContextMenu={(e) => {
            e.preventDefault();
            onMainBubbleRoi();
          }}
          title="1-Tap: Pause/Resume | 2-Tap: Instant OCR | 3-Tap: Continuous OCR | Right-Click: ROI"
          className={`absolute left-3 top-12 z-20 w-12 h-12 rounded-full shadow-lg border-2 flex flex-col items-center justify-center text-white text-[11px] font-bold transition-transform active:scale-95 cursor-pointer ${
            vault.isPaused
              ? 'bg-slate-600 border-slate-300'
              : vault.watchContinuousOcr
              ? 'bg-emerald-600 border-emerald-300'
              : 'bg-blue-600 border-blue-300'
          }`}
        >
          <span>{mainBubbleFlash ? '✓' : vault.isPaused ? 'II' : vault.watchContinuousOcr ? 'OCR' : 'MCH'}</span>
        </button>

        {/* Purple TC Floating Bubble */}
        <button
          type="button"
          onClick={handleTcBubbleClick}
          onContextMenu={(e) => {
            e.preventDefault();
            onTcBubbleOcrToggle();
          }}
          title="1-Tap: Wait Text | 2-Tap: Pick Click #1/#2 | 3-Tap: TC ROI | Right-Click: TC OCR"
          className="absolute left-3 top-28 z-20 w-12 h-12 rounded-full shadow-lg border-2 border-violet-300 bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold flex flex-col items-center justify-center transition-transform active:scale-95 cursor-pointer"
        >
          <span>TC</span>
        </button>

        {/* Edge-Docked Minimized Bubbles */}
        <div className="absolute left-3 bottom-3 z-20 flex flex-wrap gap-1.5">
          {openTabs
            .filter((t) => t.minimized)
            .map((tab) => (
              <button
                key={tab.instanceId}
                type="button"
                onClick={() => onUpdateTab(tab.instanceId, { minimized: false })}
                className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-bold text-white border shadow cursor-pointer ${
                  tab.confirmed ? 'bg-emerald-600 border-emerald-300' : 'bg-slate-800 border-blue-400'
                }`}
              >
                {tab.confirmed ? `P${tab.profileIndex}✅` : `P${tab.profileIndex}•1`}
              </button>
            ))}
        </div>

        {/* Stacked Floating Mini-Browsers */}
        <div className="absolute inset-y-3 left-18 right-3 flex flex-col gap-3 overflow-y-auto pointer-events-none pr-1">
          {openTabs
            .filter((t) => !t.minimized)
            .map((tab) => (
              <div
                key={tab.instanceId}
                className={`pointer-events-auto rounded-xl bg-white dark:bg-slate-900 border-2 shadow-sm overflow-hidden shrink-0 ${
                  tab.confirmed ? 'border-emerald-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                <div className="px-3 py-1.5 bg-slate-800 text-white flex items-center justify-between gap-2 text-xs">
                  <span
                    className={`px-2 py-0.5 rounded font-semibold truncate ${
                      tab.confirmed ? 'bg-emerald-600' : 'bg-slate-700'
                    }`}
                  >
                    P{tab.profileIndex} · {tab.url.replace(/^https?:\/\//, '')} {tab.confirmed ? '✓' : ''}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onUpdateTab(tab.instanceId, { minimized: true })}
                      aria-label="Minimize to edge bubble"
                      className="p-1 rounded hover:bg-slate-700 cursor-pointer"
                    >
                      <Minimize2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onCloseTab(tab.instanceId)}
                      aria-label="Close floating browser"
                      className="p-1 rounded hover:bg-red-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1 text-[11px]">
                  <input
                    type="text"
                    value={tab.url}
                    onChange={(e) => onUpdateTab(tab.instanceId, { url: e.target.value, confirmed: false })}
                    aria-label="Floating browser URL"
                    className="flex-1 min-w-0 px-2 py-1 rounded bg-slate-100 dark:bg-slate-950 font-mono truncate"
                  />
                  <button
                    type="button"
                    onClick={() => onUpdateTab(tab.instanceId, { url: 'https://shop2game.com', confirmed: false })}
                    className="px-2 py-1 rounded bg-blue-600 text-white font-semibold cursor-pointer"
                  >
                    s2g
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateTab(tab.instanceId, { url: 'https://reward.ff.garena.com', confirmed: false })}
                    className="px-2 py-1 rounded bg-amber-600 text-white font-semibold cursor-pointer"
                  >
                    ff
                  </button>
                  <button
                    type="button"
                    onClick={() => onManualFillTab(tab.instanceId)}
                    className="px-2 py-1 rounded bg-emerald-600 text-white font-semibold cursor-pointer"
                  >
                    Fill
                  </button>
                </div>

                <div className="p-3 space-y-2 text-xs">
                  {tab.url.includes('reward.ff') ? (
                    <div className="grid grid-cols-3 gap-1.5">
                      {[0, 4, 8].map((start) => (
                        <input
                          key={start}
                          readOnly
                          value={(tab.lastCode || '').slice(start, start + 4)}
                          placeholder="XXXX"
                          className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-center"
                        />
                      ))}
                    </div>
                  ) : (
                    <input
                      readOnly
                      value={tab.lastCode || ''}
                      placeholder="15-16 digit voucher PIN"
                      className="w-full px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono"
                    />
                  )}

                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    {tab.confirmed ? (
                      <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Confirmed {tab.confirmedAt}
                      </span>
                    ) : (
                      <span>__fastRedeem ready</span>
                    )}
                    <button
                      type="button"
                      onClick={() => onManualFillTab(tab.instanceId)}
                      className="px-2.5 py-1 rounded bg-slate-900 dark:bg-slate-800 text-white font-medium cursor-pointer"
                    >
                      Confirm
                    </button>
                  </div>
                </div>
              </div>
            ))}
        </div>

        {(pickTargetSlot !== null || roiSelectMode !== null) && (
          <div className="absolute inset-x-0 top-0 z-30 px-3 py-2 bg-slate-900/90 text-white text-xs flex flex-wrap items-center justify-between gap-2">
            <span>
              {pickTargetSlot !== null
                ? `Click anywhere to set Click #${pickTargetSlot}`
                : `Drag rectangle (${roiSelectMode === 'main' ? 'Main ROI' : 'TC ROI'})`}
            </span>
            <div className="flex items-center gap-1.5">
              {roiSelectMode === 'main' && (
                <select
                  value={roiWatchMode}
                  onChange={(e) => setRoiWatchMode(e.target.value as WatchAreaMode)}
                  className="px-2 py-1 rounded bg-slate-800 text-white text-xs"
                >
                  <option value="OcrAndText">OCR & Text</option>
                  <option value="OcrOnly">OCR Only</option>
                  <option value="TextOnly">Text Only</option>
                </select>
              )}
              <button
                type="button"
                onClick={onCancelOverlay}
                className="px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {roiDraft && (
          <div
            style={{
              left: Math.min(roiDraft.startX, roiDraft.curX),
              top: Math.min(roiDraft.startY, roiDraft.curY),
              width: Math.abs(roiDraft.curX - roiDraft.startX),
              height: Math.abs(roiDraft.curY - roiDraft.startY),
            }}
            className="absolute z-30 border-2 border-sky-400 bg-sky-400/20 pointer-events-none"
          />
        )}
      </div>
    </div>
  );
};
