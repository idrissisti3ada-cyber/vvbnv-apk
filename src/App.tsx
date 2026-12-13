import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Cpu,
  Crosshair,
  Globe,
  Layers,
  Lock,
  Moon,
  Pause,
  Play,
  Settings,
  Shield,
  Sun,
} from 'lucide-react';
import { AccessGate } from './components/AccessGate';
import { BilingualGuideModal } from './components/BilingualGuideModal';
import { BrowsersTab, DesktopStage } from './components/BrowsersAndStage';
import { CasesTab } from './components/CasesTab';
import { AdminTab, SettingsTab } from './components/SettingsAndAdminTabs';
import { TeamCodeTab } from './components/TeamCodeTab';
import { WindowsBuildTab } from './components/WindowsBuildTab';
import {
  applyPriorityOrderOnce,
  extractCodesFromBlocks,
  filterNewUnseenCodes,
} from './engine/codeExtractor';
import {
  createDefaultVault,
  loadEncryptedVault,
  saveEncryptedVault,
  simulateVaultTamper,
  wipeEncryptedVault,
} from './engine/securityVault';
import {
  SPEED_PRESETS,
  type ExtractedCodeItem,
  type FloatingBrowserTab,
  type MainTab,
  type RoiRect,
  type VaultPayload,
} from './types/hub';

function playFeedbackChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch {
    // Ignore blocked audio context
  }
}

const TAB_META: Record<MainTab, { title: string; subtitle: string }> = {
  Cases: {
    title: 'Cases & Automation',
    subtitle: 'Shop2Game, Garena FF & Dual Mode extraction with 20ms Ultra Fast dispatch',
  },
  teamcode: {
    title: 'TeamCode Clicker',
    subtitle: 'Independent 7-digit extractor and atomic coordinate sequence',
  },
  Browsers: {
    title: 'Multi-Profile Browsers',
    subtitle: 'Up to 8 isolated WebView2 sessions running simultaneously',
  },
  Settings: {
    title: 'Settings & Vault',
    subtitle: 'Feedback preferences, startup behavior, and vault integrity',
  },
  WindowsBuild: {
    title: 'Windows Build & Source',
    subtitle: 'Complete C# / .NET 8 WPF desktop solution and GitHub Actions workflow',
  },
  Admin: {
    title: 'Admin Control Center',
    subtitle: 'Generate, monitor, and revoke single-use timed or unlimited keys',
  },
};

export default function App() {
  const [vault, setVault] = useState<VaultPayload | null>(null);
  const [vaultByteSize, setVaultByteSize] = useState(0);
  const [tamperWarning, setTamperWarning] = useState<string | null>(null);
  const [lockReason, setLockReason] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<MainTab>('Cases');
  const [guideOpen, setGuideOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [openTabs, setOpenTabs] = useState<FloatingBrowserTab[]>([]);
  const [clipboardCode, setClipboardCode] = useState('');
  const [lastExtracted, setLastExtracted] = useState<ExtractedCodeItem[]>([]);
  const [mainBubbleFlash, setMainBubbleFlash] = useState(false);
  const [pickTargetSlot, setPickTargetSlot] = useState<1 | 2 | null>(null);
  const [roiSelectMode, setRoiSelectMode] = useState<'main' | 'teamcode' | null>(null);
  const [tapAnimation, setTapAnimation] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    active: boolean;
  } | null>(null);

  const baselineRef = useRef<Set<string>>(new Set());
  const sessionSeenRef = useRef<Set<string>>(new Set());
  const [baselineCount, setBaselineCount] = useState(0);
  const [sessionSeenCount, setSessionSeenCount] = useState(0);
  const roundRobinRef = useRef(0);
  const tcPickToggleRef = useRef<1 | 2>(1);

  const showToast = useCallback(
    (msg: string, force = false) => {
      if (!force && vault && !vault.toastOnCopy) return;
      setToast(msg);
      window.setTimeout(() => {
        setToast((cur) => (cur === msg ? null : cur));
      }, 2800);
    },
    [vault]
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { vault: loaded, tamperDetected } = await loadEncryptedVault();
      if (!mounted) return;
      setVault(loaded);
      document.documentElement.classList.toggle('dark', loaded.darkTheme);
      const { byteLength } = await saveEncryptedVault(loaded);
      setVaultByteSize(byteLength);
      if (tamperDetected) {
        setTamperWarning('Vault HMAC-SHA256 tamper check failed. Encrypted vault was wiped and locked.');
      }
      setOpenTabs([
        {
          instanceId: 'tab-init-1',
          profileIndex: 1,
          profileName: 'Account 1',
          url: 'https://shop2game.com',
          x: 0,
          y: 0,
          width: 300,
          height: 320,
          minimized: false,
          confirmed: false,
        },
        {
          instanceId: 'tab-init-2',
          profileIndex: 2,
          profileName: 'Account 2',
          url: 'https://reward.ff.garena.com',
          x: 0,
          y: 0,
          width: 300,
          height: 320,
          minimized: false,
          confirmed: false,
        },
      ]);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const persistVault = useCallback((updater: (prev: VaultPayload) => VaultPayload) => {
    setVault((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      document.documentElement.classList.toggle('dark', next.darkTheme);
      void saveEncryptedVault(next).then(({ byteLength }) => setVaultByteSize(byteLength));
      return next;
    });
  }, []);

  useEffect(() => {
    if (!vault?.activeSession) return;
    const timer = window.setInterval(() => {
      const session = vault.activeSession;
      if (!session || session.isAdmin) return;
      const expired = session.expiresAtUtc && new Date(session.expiresAtUtc).getTime() <= Date.now();
      const destroyed =
        vault.revokedOrUsedKeyIds.includes(session.activeKeyId) &&
        vault.issuedKeys.some((k) => k.keyId === session.activeKeyId && k.status === 'DESTROYED');

      if (expired || destroyed) {
        setOpenTabs([]);
        persistVault((v) => ({ ...v, activeSession: null }));
        setLockReason(
          destroyed
            ? 'Your active access key was destroyed by Admin. Enter a new key.'
            : 'Your timed access key expired. Enter a new key to continue.'
        );
      }
    }, 2000);
    return () => window.clearInterval(timer);
  }, [vault, persistVault]);

  const tabMatchesTarget = (tab: FloatingBrowserTab, target: 'Shop2Game' | 'GarenaFF') => {
    const u = tab.url.toLowerCase();
    return target === 'Shop2Game' ? u.includes('shop2game') : u.includes('reward.ff') || u.includes('garena');
  };

  const confirmTabWithCode = useCallback((instanceId: string, code: string) => {
    const nowStr = new Date().toLocaleTimeString();
    setOpenTabs((prev) =>
      prev.map((t) =>
        t.instanceId === instanceId ? { ...t, lastCode: code, confirmed: true, confirmedAt: nowStr } : t
      )
    );
  }, []);

  const handleProcessInputBlocks = useCallback(
    (blocks: string[], bypassBaseline = false): ExtractedCodeItem[] => {
      if (!vault) return [];
      if (vault.isPaused) {
        showToast('Watcher is paused. Resume to process codes.', true);
        return [];
      }

      const raw = extractCodesFromBlocks(blocks, vault.caseMode);
      const noRepeatSet = new Set(vault.noRepeatProcessedCodes);
      const fresh = bypassBaseline
        ? raw.filter((item) => !(vault.distributionMode === 'AllPagesNoRepeat' && noRepeatSet.has(item.code)))
        : filterNewUnseenCodes(raw, baselineRef.current, sessionSeenRef.current, vault.distributionMode, noRepeatSet);

      if (bypassBaseline) {
        fresh.forEach((f) => sessionSeenRef.current.add(f.code));
      }
      setSessionSeenCount(sessionSeenRef.current.size);

      if (fresh.length === 0) {
        showToast('No new codes detected (filtered by Baseline / No-Repeat / Noise rules).', true);
        return [];
      }

      const ordered = applyPriorityOrderOnce(fresh, vault.customPriorityOrder);
      setLastExtracted(ordered);

      setClipboardCode(ordered[0].code);
      navigator.clipboard?.writeText(ordered[0].code).catch(() => {});
      setMainBubbleFlash(true);
      window.setTimeout(() => setMainBubbleFlash(false), 700);
      if (vault.soundOnCopy) playFeedbackChime();

      if (!vault.autoPasteAndConfirm || openTabs.length === 0) {
        showToast(`Extracted ${ordered.length} code(s) and copied ${ordered[0].code}`);
        return ordered;
      }

      const speed = SPEED_PRESETS[vault.speedTier];
      if (vault.distributionMode === 'OneCodePerPage') {
        const matching = openTabs.filter((t) => tabMatchesTarget(t, ordered[0].targetPlatform));
        if (ordered.length === 1 && matching.length > 0) {
          const picked = matching[roundRobinRef.current % matching.length];
          roundRobinRef.current += 1;
          window.setTimeout(() => confirmTabWithCode(picked.instanceId, ordered[0].code), speed.initialConfirmDelayMs);
        } else {
          const usedTabs = new Set<string>();
          for (const item of ordered) {
            const match = openTabs.find((t) => !usedTabs.has(t.instanceId) && tabMatchesTarget(t, item.targetPlatform));
            if (match) {
              usedTabs.add(match.instanceId);
              window.setTimeout(() => confirmTabWithCode(match.instanceId, item.code), speed.initialConfirmDelayMs);
            }
          }
        }
        showToast(`Dispatched ${ordered[0].code} (${speed.label} · ${speed.initialConfirmDelayMs}ms)`);
      } else {
        const queue = [...ordered];
        const dispatchedCodes: string[] = [];
        let waveIdx = 0;

        while (queue.length > 0) {
          let progressed = false;
          const delay = waveIdx * speed.waveStaggerMs + speed.initialConfirmDelayMs;
          for (const tab of openTabs) {
            const idx = queue.findIndex((item) => tabMatchesTarget(tab, item.targetPlatform));
            if (idx >= 0) {
              const [item] = queue.splice(idx, 1);
              dispatchedCodes.push(item.code);
              progressed = true;
              window.setTimeout(() => confirmTabWithCode(tab.instanceId, item.code), delay);
            }
          }
          if (!progressed) break;
          waveIdx += 1;
        }

        if (dispatchedCodes.length > 0) {
          persistVault((v) => ({
            ...v,
            noRepeatProcessedCodes: Array.from(new Set([...v.noRepeatProcessedCodes, ...dispatchedCodes])),
          }));
        }
        showToast(`Dispatched ${dispatchedCodes.length} code(s) across ${waveIdx} wave(s)`);
      }

      return ordered;
    },
    [vault, openTabs, persistVault, showToast, confirmTabWithCode]
  );

  const handleCaptureBaseline = (blocks: string[]) => {
    if (!vault) return;
    const found = extractCodesFromBlocks(blocks, vault.caseMode);
    baselineRef.current = new Set(found.map((f) => f.code));
    setBaselineCount(baselineRef.current.size);
    showToast(`Locked ${found.length} existing code(s) as Baseline.`, true);
  };

  const handleTestSavedTaps = useCallback(() => {
    if (!vault) return;
    if (!vault.teamCodeClick1.isSet || !vault.teamCodeClick2.isSet) {
      showToast('Set Click #1 and Click #2 coordinates first.', true);
      return;
    }
    setTapAnimation({
      x1: vault.teamCodeClick1.x,
      y1: vault.teamCodeClick1.y,
      x2: vault.teamCodeClick2.x,
      y2: vault.teamCodeClick2.y,
      active: true,
    });
    window.setTimeout(() => setTapAnimation(null), 700);
    if (vault.soundOnCopy) playFeedbackChime();
    showToast(
      `Click #1 (${vault.teamCodeClick1.x},${vault.teamCodeClick1.y}) → #2 (${vault.teamCodeClick2.x},${vault.teamCodeClick2.y}) @ ${vault.teamCodeDelayMs}ms`
    );
  }, [vault, showToast]);

  const handleTeamCodeDetected = useCallback(
    (code: string) => {
      setClipboardCode(code);
      navigator.clipboard?.writeText(code).catch(() => {});
      handleTestSavedTaps();
      showToast(`TeamCode ${code} copied & taps fired!`, true);
    },
    [handleTestSavedTaps, showToast]
  );

  const handleLaunchFloatingTab = (profileIndex: number, url: string) => {
    const profile = vault?.browserProfiles.find((p) => p.index === profileIndex);
    const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setOpenTabs((prev) => [
      ...prev,
      {
        instanceId: id,
        profileIndex,
        profileName: profile?.name || `Account ${profileIndex}`,
        url,
        x: 0,
        y: 0,
        width: 300,
        height: 320,
        minimized: false,
        confirmed: false,
      },
    ]);
    showToast(`Opened P${profileIndex} (${url})`);
  };

  if (!vault) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-500">
        Decrypting vault...
      </div>
    );
  }

  if (!vault.activeSession) {
    return (
      <AccessGate
        vault={vault}
        tamperWarning={tamperWarning}
        lockReason={lockReason}
        onUnlocked={(updated, _isAdmin, msg) => {
          setTamperWarning(null);
          setLockReason(null);
          setActiveTab('Cases');
          persistVault(() => updated);
          showToast(msg, true);
        }}
        onResetVault={async () => {
          wipeEncryptedVault();
          const fresh = createDefaultVault();
          setVault(fresh);
          await saveEncryptedVault(fresh);
          setTamperWarning(null);
          setLockReason('Encrypted vault wiped.');
        }}
      />
    );
  }

  const isAdmin = vault.activeSession.isAdmin;
  const navItems: { id: MainTab; label: string; icon: React.ReactNode }[] = [
    { id: 'Cases', label: 'Cases', icon: <Layers className="w-4 h-4" /> },
    { id: 'teamcode', label: 'teamcode', icon: <Crosshair className="w-4 h-4" /> },
    { id: 'Browsers', label: 'Browsers', icon: <Globe className="w-4 h-4" /> },
    { id: 'Settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
    { id: 'WindowsBuild', label: 'Windows Build', icon: <Cpu className="w-4 h-4" /> },
    ...(isAdmin ? [{ id: 'Admin' as MainTab, label: 'Admin', icon: <Shield className="w-4 h-4" /> }] : []),
  ];

  const showOverlayStage = activeTab === 'Cases' || activeTab === 'teamcode' || activeTab === 'Browsers';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Left App Sidebar (Desktop) + Compact Top Nav (Mobile) */}
      <aside className="lg:w-60 shrink-0 bg-white dark:bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between">
        <div className="p-4 lg:p-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              MyCode Hub
            </span>
            <div className="flex items-center gap-1 lg:hidden">
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white cursor-pointer"
              >
                Guide
              </button>
              <button
                type="button"
                onClick={() => persistVault((v) => ({ ...v, activeSession: null }))}
                aria-label="Lock app"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
              </button>
            </div>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0" aria-label="Workspace sections">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Bottom Controls */}
        <div className="hidden lg:block p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <button
            type="button"
            onClick={() => persistVault((v) => ({ ...v, isPaused: !v.isPaused }))}
            className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              vault.isPaused
                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            {vault.isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{vault.isPaused ? 'Paused · Resume' : 'Active · Pause'}</span>
          </button>

          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="w-full px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Guide · دليل</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => persistVault((v) => ({ ...v, darkTheme: !v.darkTheme }))}
              aria-label="Toggle color theme"
              className="flex-1 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              {vault.darkTheme ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                persistVault((v) => ({ ...v, activeSession: null }));
                setLockReason(null);
              }}
              aria-label="Lock app"
              className="flex-1 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center cursor-pointer"
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {TAB_META[activeTab].title}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {TAB_META[activeTab].subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            <span>{SPEED_PRESETS[vault.speedTier].label}</span>
            <span aria-hidden="true">·</span>
            <span>{SPEED_PRESETS[vault.speedTier].initialConfirmDelayMs}ms</span>
            <span aria-hidden="true">·</span>
            <span>{openTabs.length} tab(s)</span>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto">
          <div className={showOverlayStage ? 'grid grid-cols-1 xl:grid-cols-12 gap-6 items-start' : ''}>
            <div className={showOverlayStage ? 'xl:col-span-7 space-y-5' : 'space-y-5'}>
              {activeTab === 'Cases' && (
                <CasesTab
                  vault={vault}
                  onUpdateVault={persistVault}
                  onProcessInputBlocks={handleProcessInputBlocks}
                  onCaptureBaseline={handleCaptureBaseline}
                  onInstantOcr={() =>
                    handleProcessInputBlocks(['1.4512.8890-1122-3344', 'XY12\nZW34\nQR56'], true)
                  }
                  onStartRoiSelect={(target) => setRoiSelectMode(target)}
                  onOpenProfilesTab={() => setActiveTab('Browsers')}
                  onOpenGuide={() => setGuideOpen(true)}
                  onFloatQuickPage={(url) => handleLaunchFloatingTab(1, url)}
                  lastExtracted={lastExtracted}
                  sessionSeenCount={sessionSeenCount}
                  baselineCount={baselineCount}
                />
              )}

              {activeTab === 'teamcode' && (
                <TeamCodeTab
                  vault={vault}
                  onUpdateVault={persistVault}
                  onTestSavedTaps={handleTestSavedTaps}
                  onStartPickCoord={(slot) => setPickTargetSlot(slot)}
                  onStartRoiSelect={() => setRoiSelectMode('teamcode')}
                  onTeamCodeDetected={handleTeamCodeDetected}
                />
              )}

              {activeTab === 'Browsers' && (
                <BrowsersTab
                  vault={vault}
                  openTabs={openTabs}
                  onUpdateVault={persistVault}
                  onLaunchFloatingTab={handleLaunchFloatingTab}
                  onRestoreTab={(id) =>
                    setOpenTabs((prev) => prev.map((t) => (t.instanceId === id ? { ...t, minimized: false } : t)))
                  }
                  onMinimizeTab={(id) =>
                    setOpenTabs((prev) => prev.map((t) => (t.instanceId === id ? { ...t, minimized: true } : t)))
                  }
                  onCloseTab={(id) => setOpenTabs((prev) => prev.filter((t) => t.instanceId !== id))}
                  onCloseAllTabs={() => setOpenTabs([])}
                />
              )}

              {activeTab === 'Settings' && (
                <SettingsTab
                  vault={vault}
                  vaultByteSize={vaultByteSize}
                  onUpdateVault={persistVault}
                  onOpenGuide={() => setGuideOpen(true)}
                  onLockApp={() => persistVault((v) => ({ ...v, activeSession: null }))}
                  onSimulateTamper={async () => {
                    simulateVaultTamper();
                    const { vault: wiped, tamperDetected } = await loadEncryptedVault();
                    setVault(wiped);
                    if (tamperDetected) {
                      setTamperWarning(
                        'Tamper detected! HMAC-SHA256 verification failed, encrypted vault was wiped, and session was locked.'
                      );
                    }
                  }}
                />
              )}

              {activeTab === 'Admin' && isAdmin && (
                <AdminTab
                  vault={vault}
                  onUpdateVault={persistVault}
                  onWipeVaultAndExit={async () => {
                    wipeEncryptedVault();
                    const fresh = createDefaultVault();
                    setVault(fresh);
                    await saveEncryptedVault(fresh);
                    setLockReason('Encrypted vault wiped cleanly by Admin.');
                  }}
                  onNotify={(m) => showToast(m, true)}
                />
              )}

              {activeTab === 'WindowsBuild' && <WindowsBuildTab />}
            </div>

            {showOverlayStage && (
              <div className="xl:col-span-5 xl:sticky xl:top-6">
                <DesktopStage
                  vault={vault}
                  openTabs={openTabs}
                  clipboardCode={clipboardCode}
                  tapAnimation={tapAnimation}
                  pickTargetSlot={pickTargetSlot}
                  roiSelectMode={roiSelectMode}
                  mainBubbleFlash={mainBubbleFlash}
                  onUpdateTab={(id, patch) =>
                    setOpenTabs((prev) => prev.map((t) => (t.instanceId === id ? { ...t, ...patch } : t)))
                  }
                  onManualFillTab={(id) => {
                    const code =
                      clipboardCode ||
                      (openTabs.find((t) => t.instanceId === id)?.url.includes('reward.ff')
                        ? 'AB12CD34EF56'
                        : '4512889011223344');
                    confirmTabWithCode(id, code);
                    if (vault.soundOnCopy) playFeedbackChime();
                    showToast(`Manual __fastRedeem('${code}') confirmed.`);
                  }}
                  onCloseTab={(id) => setOpenTabs((prev) => prev.filter((t) => t.instanceId !== id))}
                  onMainBubbleSingleTap={() => {
                    persistVault((v) => ({ ...v, isPaused: !v.isPaused }));
                    showToast(vault.isPaused ? 'Main Watcher Resumed' : 'Main Watcher Paused', true);
                  }}
                  onMainBubbleDoubleTap={() =>
                    handleProcessInputBlocks(['InstantOCR: 4512-8890-1122-3344', 'FF99\nKL88\nMN77'], true)
                  }
                  onMainBubbleTripleTap={() => {
                    persistVault((v) => ({ ...v, watchContinuousOcr: !v.watchContinuousOcr }));
                    showToast(`Continuous OCR ${!vault.watchContinuousOcr ? 'ON' : 'OFF'}`, true);
                  }}
                  onMainBubbleRoi={() => setRoiSelectMode('main')}
                  onTcBubbleSingleTap={() => {
                    persistVault((v) => ({ ...v, teamCodeWaitText: !v.teamCodeWaitText }));
                    showToast(`TeamCode Wait Text ${!vault.teamCodeWaitText ? 'ON' : 'OFF'}`, true);
                  }}
                  onTcBubblePickCoord={() => {
                    const slot = tcPickToggleRef.current;
                    tcPickToggleRef.current = slot === 1 ? 2 : 1;
                    setPickTargetSlot(slot);
                  }}
                  onTcBubbleTripleTap={() => setRoiSelectMode('teamcode')}
                  onTcBubbleOcrToggle={() => {
                    persistVault((v) => ({ ...v, teamCodeOcrWatch: !v.teamCodeOcrWatch }));
                    showToast(`TeamCode OCR Watcher ${!vault.teamCodeOcrWatch ? 'ON' : 'OFF'}`, true);
                  }}
                  onCoordPicked={(x, y) => {
                    if (pickTargetSlot === 1) {
                      persistVault((v) => ({ ...v, teamCodeClick1: { x, y, isSet: true } }));
                      showToast(`Saved TeamCode Click #1 at (${x}, ${y})`, true);
                    } else if (pickTargetSlot === 2) {
                      persistVault((v) => ({ ...v, teamCodeClick2: { x, y, isSet: true } }));
                      showToast(`Saved TeamCode Click #2 at (${x}, ${y})`, true);
                    }
                    setPickTargetSlot(null);
                  }}
                  onRoiCommitted={(rect: RoiRect) => {
                    if (roiSelectMode === 'main') {
                      persistVault((v) => ({ ...v, mainRoi: rect }));
                      showToast(
                        rect.isFullScreen
                          ? 'Main ROI set to Full Screen'
                          : `Main ROI saved (${rect.width}×${rect.height} · ${rect.mode})`,
                        true
                      );
                    } else if (roiSelectMode === 'teamcode') {
                      persistVault((v) => ({ ...v, teamCodeRoi: rect }));
                      showToast(
                        rect.isFullScreen
                          ? 'TeamCode ROI set to Full Screen'
                          : `TeamCode ROI saved (${rect.width}×${rect.height})`,
                        true
                      );
                    }
                    setRoiSelectMode(null);
                  }}
                  onCancelOverlay={() => {
                    setPickTargetSlot(null);
                    setRoiSelectMode(null);
                  }}
                />
              </div>
            )}
          </div>
        </main>
      </div>

      <BilingualGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium shadow-lg border border-slate-700"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
