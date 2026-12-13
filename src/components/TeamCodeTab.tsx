import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  MousePointerClick,
  RotateCcw,
  SquareDashedMousePointer,
  Trash2,
} from 'lucide-react';
import { extractTeamCodesFromBlocks } from '../engine/codeExtractor';
import type { VaultPayload } from '../types/hub';
import { ToggleSwitch } from './ToggleSwitch';

interface TeamCodeTabProps {
  vault: VaultPayload;
  onUpdateVault: (updater: (prev: VaultPayload) => VaultPayload) => void;
  onTestSavedTaps: () => void;
  onStartPickCoord: (slot: 1 | 2) => void;
  onStartRoiSelect: () => void;
  onTeamCodeDetected: (code: string) => void;
}

const DELAY_OPTIONS = [0, 1, 5, 10, 20, 60, 120, 250, 500];

export const TeamCodeTab: React.FC<TeamCodeTabProps> = ({
  vault,
  onUpdateVault,
  onTestSavedTaps,
  onStartPickCoord,
  onStartRoiSelect,
  onTeamCodeDetected,
}) => {
  const [x1, setX1] = useState(String(vault.teamCodeClick1.x));
  const [y1, setY1] = useState(String(vault.teamCodeClick1.y));
  const [x2, setX2] = useState(String(vault.teamCodeClick2.x));
  const [y2, setY2] = useState(String(vault.teamCodeClick2.y));
  const [tcSample, setTcSample] = useState(
    'Join room: 123........4567\nIgnore 123456 and 12345678\nAlt: 9.8.7.6.5.4.3'
  );
  const [tcExtracted, setTcExtracted] = useState<string[]>([]);
  const [guideOpen, setGuideOpen] = useState(false);

  const saveCoord = (slot: 1 | 2) => {
    if (slot === 1) {
      const nx = parseInt(x1, 10) || 0;
      const ny = parseInt(y1, 10) || 0;
      onUpdateVault((v) => ({ ...v, teamCodeClick1: { x: nx, y: ny, isSet: true } }));
    } else {
      const nx = parseInt(x2, 10) || 0;
      const ny = parseInt(y2, 10) || 0;
      onUpdateVault((v) => ({ ...v, teamCodeClick2: { x: nx, y: ny, isSet: true } }));
    }
  };

  const clearCoord = (slot: 1 | 2) => {
    if (slot === 1) {
      setX1('0');
      setY1('0');
      onUpdateVault((v) => ({ ...v, teamCodeClick1: { x: 0, y: 0, isSet: false } }));
    } else {
      setX2('0');
      setY2('0');
      onUpdateVault((v) => ({ ...v, teamCodeClick2: { x: 0, y: 0, isSet: false } }));
    }
  };

  const handleExtractTc = () => {
    const found = extractTeamCodesFromBlocks([tcSample]);
    setTcExtracted(found);
    if (found.length > 0 && vault.teamCodeEnabled) {
      onTeamCodeDetected(found[0]);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toggles */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-2">
        <ToggleSwitch
          checked={vault.teamCodeEnabled}
          onChange={(val) => onUpdateVault((v) => ({ ...v, teamCodeEnabled: val }))}
          label="Master Enabled"
          accent="violet"
        />
        <ToggleSwitch
          checked={vault.teamCodeWaitText}
          onChange={(val) => onUpdateVault((v) => ({ ...v, teamCodeWaitText: val }))}
          label="Wait Text / Clipboard"
          accent="violet"
        />
        <ToggleSwitch
          checked={vault.teamCodeOcrWatch}
          onChange={(val) => onUpdateVault((v) => ({ ...v, teamCodeOcrWatch: val }))}
          label="OCR Watch"
          accent="violet"
        />
      </div>

      {/* Coordinates & Delay */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Click Coordinates
          </h2>

          {[
            {
              slot: 1 as const,
              title: 'Click #1 (Join Field)',
              coord: vault.teamCodeClick1,
              xv: x1,
              yv: y1,
              setX: setX1,
              setY: setY1,
            },
            {
              slot: 2 as const,
              title: 'Click #2 (Paste / Confirm)',
              coord: vault.teamCodeClick2,
              xv: x2,
              yv: y2,
              setX: setX2,
              setY: setY2,
            },
          ].map((item, idx) => (
            <div
              key={item.slot}
              className={idx === 1 ? 'pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2' : 'space-y-2'}
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{item.title}</span>
                <span className="font-mono tabular-nums">
                  {item.coord.isSet ? `${item.coord.x}, ${item.coord.y}` : 'Unset'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="number"
                  value={item.xv}
                  onChange={(e) => item.setX(e.target.value)}
                  aria-label={`${item.title} X`}
                  className="w-16 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums"
                />
                <input
                  type="number"
                  value={item.yv}
                  onChange={(e) => item.setY(e.target.value)}
                  aria-label={`${item.title} Y`}
                  className="w-16 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => saveCoord(item.slot)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-900 dark:bg-slate-800 text-white cursor-pointer"
                >
                  Set
                </button>
                <button
                  type="button"
                  onClick={() => onStartPickCoord(item.slot)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-violet-600 hover:bg-violet-700 text-white flex items-center gap-1 cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>Pick</span>
                </button>
                <button
                  type="button"
                  onClick={() => clearCoord(item.slot)}
                  aria-label={`Clear ${item.title}`}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Tap Delay & Watch Area
            </h2>
            <span className="text-xs font-mono tabular-nums text-violet-600 dark:text-violet-400">
              {vault.teamCodeDelayMs}ms
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {DELAY_OPTIONS.map((ms) => (
              <button
                key={ms}
                type="button"
                onClick={() => onUpdateVault((v) => ({ ...v, teamCodeDelayMs: ms }))}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums cursor-pointer ${
                  vault.teamCodeDelayMs === ms
                    ? 'bg-violet-600 text-white font-semibold'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {ms}ms
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onTestSavedTaps}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white flex items-center gap-1.5 cursor-pointer"
            >
              <MousePointerClick className="w-3.5 h-3.5" />
              <span>Test Saved Taps</span>
            </button>
            <button
              type="button"
              onClick={onStartRoiSelect}
              className="px-3 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
            >
              <SquareDashedMousePointer className="w-3.5 h-3.5" />
              <span>Select Area</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateVault((v) => ({
                  ...v,
                  teamCodeRoi: { ...v.teamCodeRoi, isFullScreen: true },
                }))
              }
              className="px-2.5 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Full</span>
            </button>
          </div>
        </div>
      </div>

      {/* 7-Digit Extractor Tester */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            7-Digit Middle-Dot Cleaner Test
          </h2>
          <button
            type="button"
            onClick={handleExtractTc}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white cursor-pointer"
          >
            Extract & Fire Taps
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea
            value={tcSample}
            onChange={(e) => setTcSample(e.target.value)}
            rows={3}
            className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs"
            aria-label="TeamCode test input"
          />
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
            {tcExtracted.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Strips up to 12 middle dots (123........4567 → 1234567) and rejects 6 or 8+ digit numbers.
              </p>
            ) : (
              tcExtracted.map((c) => (
                <div
                  key={c}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-xs font-semibold text-violet-600 dark:text-violet-400 tabular-nums"
                >
                  {c} · 7 digits
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Collapsible TC Guide */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setGuideOpen((v) => !v)}
          className="w-full px-5 py-3 flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
        >
          <span>TC Floating Bubble Gestures</span>
          {guideOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {guideOpen && (
          <div className="px-5 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-slate-600 dark:text-slate-400">
            <div><strong className="text-slate-900 dark:text-slate-100">1-Tap:</strong> Wait Text</div>
            <div><strong className="text-slate-900 dark:text-slate-100">2-Tap:</strong> Pick Click #1/#2</div>
            <div><strong className="text-slate-900 dark:text-slate-100">3-Tap:</strong> TeamCode ROI</div>
            <div><strong className="text-slate-900 dark:text-slate-100">Right-Click:</strong> TC OCR</div>
          </div>
        )}
      </div>
    </div>
  );
};
