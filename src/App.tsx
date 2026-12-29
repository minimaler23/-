import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ClipboardCopy,
  ClipboardList,
  Image as ImageIcon,
  Maximize2,
  MessageSquare,
  MoreHorizontal,
  Plus,
  Send,
  Trophy,
  Wifi,
  X,
} from 'lucide-react';
import { BreakTimerModal, type BreakTimerState } from './components/BreakTimerModal';
import { ClockFullscreenModal } from './components/ClockFullscreenModal';
import { GameInfoCard } from './components/GameInfoInput';
import { ImagePreviewModal } from './components/ImagePreviewModal';
import { LauncherView } from './components/LauncherView';
import { MembersDrawer } from './components/MembersDrawer';
import { MenuDrawer } from './components/MenuDrawer';
import { MobileActionDock } from './components/MobileActionDock';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlayerDetailModal } from './components/PlayerDetailModal';
import { RecordFullscreenModal } from './components/RecordFullscreenModal';
import { RemoteClockView } from './components/RemoteClockView';
import { QuarterScoreTable, QuarterSelector, Scoreboard } from './components/Scoreboard';
import { StatsModal } from './components/StatsModal';
import { TeamRosterPanel } from './components/TeamRosterPanel';
import { TimeoutModal } from './components/TimeoutModal';
import {
  buildClockShareUrl,
  computeLiveClocks,
  createClockRoom,
  generateRoomId,
  normalizeRoomId,
  subscribeClockRoom,
  updateClockRoom,
} from './lib/clockSync';
import {
  ACTION_COLORS,
  DEFAULT_GAME_LEN_MS,
  getLocalNowISO,
  getQuarterBreakInfo,
  getQuarterLabel,
  getQuarterList,
  getQuarterShort,
  HALFTIME_BREAK_MS,
  MAX_GAME_LEN_MS,
  MODE_CONFIGS,
  OT_LEN_MS,
  PAIR_COMBOS,
  parsePlayerKey,
  playerKey,
  QUARTER_BREAK_MS,
  SHOT_CLOCK_14_MS,
  SHOT_CLOCK_24_MS,
  TEAM_FULL_HEADERS,
  TEAM_LITE_HEADERS,
} from './lib/constants';
import { copyScoreImage } from './lib/scoreCanvas';
import {
  applyTeamAdjustment,
  autoFillQuarterIfEmpty,
  buildBackupPayload,
  buildExcelBlob,
  buildLedgerTSV,
  buildPlayerDetailStat,
  buildResultTSV,
  buildSummaryText,
  computePlayerStatRow,
  computeTeamFouls,
  computeTeamStatRow,
  computeTeamTotal,
  countGamesOnDay,
  ensureGameId,
  getActivePair,
  getActivePlayers,
  getGameMVP,
  getGameNumber,
  getPosition,
  getQuarterClock,
  getQuickStatsMap,
  getTeamFoulAdjTotal,
  getTeamJerseyColor,
  getTeamName,
  getTeamScoreAdj,
  getTeamTimeouts,
  hasTeamAdjustments,
  isThreeTeamMode,
  refillTeamQuarter,
  renameMemberInStore,
  validateAndMergeBackup,
} from './lib/stats';
import {
  copyTextToClipboard,
  createEmptyGame,
  downloadBlob,
  ensureAudioContext,
  getOtherModeStore,
  loadStore,
  loadTheme,
  playBuzzer,
  saveStore,
  saveTheme,
  setWakeLock,
} from './lib/storage';
import type {
  AppStore,
  AppView,
  Game,
  GameMode,
  Position,
  RecorderMode,
  StatKey,
  ThemeMode,
} from './types';

function readInitialView(): AppView {
  const hash = window.location.hash.replace('#', '');
  if (hash === 'record' || hash === 'lite') return hash;
  return 'home';
}

function readClockRoomFromHash(): string | null {
  const hash = window.location.hash.replace('#', '');
  if (!hash.startsWith('clock/')) return null;
  return normalizeRoomId(hash.slice('clock/'.length));
}

export default function App() {
  const [view, setView] = useState<AppView>(readInitialView);
  const [remoteClockRoomId, setRemoteClockRoomId] = useState<string | null>(readClockRoomFromHash);
  const [pendingGameIndex, setPendingGameIndex] = useState<number | undefined>(undefined);
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme);
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleSelectMode = useCallback((mode: RecorderMode, gameIndex?: number) => {
    setRemoteClockRoomId(null);
    setPendingGameIndex(gameIndex);
    window.location.hash = mode;
    setView(mode);
  }, []);

  const handleJoinClockRoom = useCallback((roomId: string) => {
    setRemoteClockRoomId(roomId);
    window.location.hash = `clock/${roomId}`;
  }, []);

  const handleBackHome = useCallback(() => {
    void setWakeLock(false);
    setRemoteClockRoomId(null);
    setPendingGameIndex(undefined);
    window.location.hash = '';
    setView('home');
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setRemoteClockRoomId(readClockRoomFromHash());
      setView(readInitialView());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return (
    <div className="min-h-dvh bg-canvas text-ink transition-colors">
      <OfflineIndicator />
      {remoteClockRoomId ? (
        <RemoteClockView roomId={remoteClockRoomId} onExit={handleBackHome} />
      ) : view === 'home' ? (
        <LauncherView
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onSelectMode={handleSelectMode}
          onJoinClockRoom={handleJoinClockRoom}
        />
      ) : (
        <RecorderWorkspace
          key={view}
          mode={view}
          initialGameIndex={pendingGameIndex}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onBackHome={handleBackHome}
        />
      )}
    </div>
  );
}

interface RecorderWorkspaceProps {
  mode: RecorderMode;
  initialGameIndex?: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onBackHome: () => void;
}

function RecorderWorkspace({
  mode,
  initialGameIndex,
  theme,
  onToggleTheme,
  onBackHome,
}: RecorderWorkspaceProps) {
  const config = MODE_CONFIGS[mode];

  const [store, setStore] = useState<AppStore>(() => {
    const loaded = loadStore(mode);
    if (
      typeof initialGameIndex === 'number' &&
      initialGameIndex >= 0 &&
      initialGameIndex < loaded.games.length
    ) {
      return { ...loaded, i: initialGameIndex };
    }
    return loaded;
  });

  const [quarter, setQuarter] = useState<number>(1);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [gameMode, setGameMode] = useState<boolean>(false);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [showAllLogs, setShowAllLogs] = useState<boolean>(false);
  const [logQuarterFilter, setLogQuarterFilter] = useState<number | 'all'>('all');
  const [statsOpen, setStatsOpen] = useState<boolean>(false);
  const [detailTarget, setDetailTarget] = useState<{ teamIndex: number; name: string } | null>(
    null
  );
  const [timeoutState, setTimeoutState] = useState<{
    teamName: string;
    seconds: 60 | 30;
  } | null>(null);
  const [breakState, setBreakState] = useState<BreakTimerState | null>(null);
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showAdj, setShowAdj] = useState<boolean>(false);
  const [running, setRunning] = useState<boolean>(false);
  const [clockFullscreenOpen, setClockFullscreenOpen] = useState<boolean>(false);
  const [recordFullscreenOpen, setRecordFullscreenOpen] = useState<boolean>(false);
  const [clockRoomId, setClockRoomId] = useState<string | null>(null);
  const [clockSyncBusy, setClockSyncBusy] = useState<boolean>(false);

  const toastTimerRef = useRef<number | null>(null);
  const lastTickRef = useRef<number>(0);
  const storeRef = useRef<AppStore>(store);
  const quarterRef = useRef<number>(quarter);
  const runningRef = useRef<boolean>(running);
  const selectedKeyRef = useRef<string | null>(selectedKey);
  const clockRoomIdRef = useRef<string | null>(null);
  const buzzerSeqRef = useRef<number>(0);
  const lastLocalPushAtMsRef = useRef<number>(0);
  const lastDisplayKeyRef = useRef<string>('');

  storeRef.current = store;
  quarterRef.current = quarter;
  runningRef.current = running;
  selectedKeyRef.current = selectedKey;
  clockRoomIdRef.current = clockRoomId;

  const game = store.games[store.i] || store.games[0];
  const gameNo = getGameNumber(store.games, store.i);
  const autoShot = store.autoShot !== false;
  const showTimeout = Boolean(store.showTimeout);

  const otherModeCount = useMemo(() => {
    const other = getOtherModeStore(mode);
    if (!other) return 0;
    return other.members.filter((n) => !store.members.includes(n)).length;
  }, [mode, store.members]);

  useEffect(() => {
    saveStore(mode, store);
  }, [mode, store]);

  useEffect(() => {
    try {
      void navigator.storage?.persist?.();
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && gameMode) {
        void setWakeLock(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      void setWakeLock(false);
    };
  }, [gameMode]);

  useEffect(() => {
    const maxQ = 4 + (game.ot || 0);
    if (quarter > maxQ) setQuarter(4);
  }, [game.ot, quarter]);

  useEffect(() => {
    setRunning(false);
  }, [store.i, quarter]);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToastMsg(msg);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 1700);
  }, []);

  const flashStatus = useCallback(
    (msg: string) => {
      showToast(msg);
    },
    [showToast]
  );

  const updateCurrentGame = useCallback((updater: (g: Game) => Game) => {
    setStore((prev) => {
      const games = [...prev.games];
      games[prev.i] = updater(games[prev.i]);
      return { ...prev, games };
    });
  }, []);

  const markBackedUp = useCallback(() => {
    setStore((prev) => ({ ...prev, lastBackup: Date.now() }));
  }, []);

  // Clock tick loop for clock-enabled modes
  useEffect(() => {
    if (!config.hasClock || !running) return;
    lastTickRef.current = Date.now();

    const interval = window.setInterval(() => {
      if (!runningRef.current) return;
      const now = Date.now();
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;

      const curStore = storeRef.current;
      const curGame = curStore.games[curStore.i];
      const q = quarterRef.current;
      const currentClk = getQuarterClock(curGame, q);
      const nextG = Math.max(0, currentClk.g - delta);
      const nextS = Math.max(0, currentClk.s - delta);
      const gameExpired = currentClk.g > 0 && nextG === 0;
      const shouldStop = nextG === 0 || nextS === 0;

      setStore((prev) => {
        const g = prev.games[prev.i];
        const games = [...prev.games];
        games[prev.i] = {
          ...g,
          cl: {
            ...(g.cl || {}),
            [q]: { g: nextG, s: nextS },
          },
        };
        return { ...prev, games };
      });

      if (shouldStop) {
        setRunning(false);
        playBuzzer();
        buzzerSeqRef.current += 1;
        if (clockRoomIdRef.current) {
          const ts = Date.now();
          lastLocalPushAtMsRef.current = ts;
          void updateClockRoom(clockRoomIdRef.current, {
            gameClockMs: nextG,
            shotClockMs: nextS,
            running: false,
            buzzerSeq: buzzerSeqRef.current,
            updatedAtMs: ts,
          }).catch(() => {});
        }
        if (gameExpired) {
          const breakInfo = getQuarterBreakInfo(q);
          if (breakInfo) {
            setBreakState({
              label: breakInfo.label,
              durationSec: breakInfo.durationSec,
              nextQuarter: breakInfo.nextQuarter,
            });
            showToast(
              `${getQuarterLabel(q)} 종료! ${breakInfo.label} (${breakInfo.durationSec / 60}분)`
            );
          } else {
            showToast(`${getQuarterLabel(q)} 종료!`);
          }
        }
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [config.hasClock, running, showToast]);

  const handleClockAction = useCallback(
    (action: string) => {
      ensureAudioContext();
      const curStore = storeRef.current;
      const g = curStore.games[curStore.i];
      const q = quarterRef.current;
      const clk = getQuarterClock(g, q);
      const defaultLen = q > 4 ? OT_LEN_MS : (g.len ?? DEFAULT_GAME_LEN_MS);

      if (action === 'run') {
        const nextRun = !runningRef.current && clk.g > 0;
        const nextShot = nextRun && clk.s <= 0 ? SHOT_CLOCK_24_MS : clk.s;
        if (nextRun && clk.s <= 0) {
          updateCurrentGame((prevG) => ({
            ...prevG,
            cl: { ...(prevG.cl || {}), [q]: { ...getQuarterClock(prevG, q), s: SHOT_CLOCK_24_MS } },
          }));
        }
        lastTickRef.current = Date.now();
        setRunning(nextRun);
        if (clockRoomIdRef.current) {
          const ts = Date.now();
          lastLocalPushAtMsRef.current = ts;
          void updateClockRoom(clockRoomIdRef.current, {
            gameClockMs: clk.g,
            shotClockMs: nextShot,
            running: nextRun,
            quarter: q,
            defaultLenMs: defaultLen,
            updatedAtMs: ts,
          }).catch(() => {});
        }
        return;
      }

      if (action === 'rs') {
        setRunning(false);
        updateCurrentGame((prevG) => ({
          ...prevG,
          cl: { ...(prevG.cl || {}), [q]: { g: defaultLen, s: SHOT_CLOCK_24_MS } },
        }));
        if (clockRoomIdRef.current) {
          const ts = Date.now();
          lastLocalPushAtMsRef.current = ts;
          void updateClockRoom(clockRoomIdRef.current, {
            gameClockMs: defaultLen,
            shotClockMs: SHOT_CLOCK_24_MS,
            running: false,
            quarter: q,
            defaultLenMs: defaultLen,
            updatedAtMs: ts,
          }).catch(() => {});
        }
        return;
      }

      if (action === '24' || action === '14') {
        const ms = action === '24' ? SHOT_CLOCK_24_MS : SHOT_CLOCK_14_MS;
        updateCurrentGame((prevG) => ({
          ...prevG,
          cl: { ...(prevG.cl || {}), [q]: { ...getQuarterClock(prevG, q), s: ms } },
        }));
        if (clockRoomIdRef.current) {
          const ts = Date.now();
          lastLocalPushAtMsRef.current = ts;
          void updateClockRoom(clockRoomIdRef.current, {
            gameClockMs: clk.g,
            shotClockMs: ms,
            running: runningRef.current,
            quarter: q,
            updatedAtMs: ts,
          }).catch(() => {});
        }
        return;
      }

      if (action === 'bz') {
        playBuzzer();
        buzzerSeqRef.current += 1;
        if (clockRoomIdRef.current) {
          const ts = Date.now();
          lastLocalPushAtMsRef.current = ts;
          void updateClockRoom(clockRoomIdRef.current, {
            gameClockMs: clk.g,
            shotClockMs: clk.s,
            running: runningRef.current,
            buzzerSeq: buzzerSeqRef.current,
            updatedAtMs: ts,
          }).catch(() => {});
        }
        return;
      }

      const target = action[0] as 'g' | 's';
      const deltaMs = Number(action.slice(1)) * 1000;
      const isFullReset =
        target === 'g' &&
        q <= 4 &&
        Math.abs(deltaMs) === 60000 &&
        clk.g === (g.len ?? DEFAULT_GAME_LEN_MS);

      const maxVal = target === 'g' ? MAX_GAME_LEN_MS : SHOT_CLOCK_24_MS;
      const nextVal = Math.max(0, Math.min(maxVal, clk[target] + deltaMs));

      updateCurrentGame((prevG) => ({
        ...prevG,
        len: isFullReset && nextVal > 0 ? nextVal : prevG.len,
        cl: {
          ...(prevG.cl || {}),
          [q]: {
            ...getQuarterClock(prevG, q),
            [target]: nextVal,
          },
        },
      }));

      if (clockRoomIdRef.current) {
        const ts = Date.now();
        lastLocalPushAtMsRef.current = ts;
        void updateClockRoom(clockRoomIdRef.current, {
          gameClockMs: target === 'g' ? nextVal : clk.g,
          shotClockMs: target === 's' ? nextVal : clk.s,
          running: runningRef.current,
          defaultLenMs: isFullReset && nextVal > 0 ? nextVal : defaultLen,
          updatedAtMs: ts,
        }).catch(() => {});
      }
    },
    [updateCurrentGame]
  );

  const handleRecord = useCallback(
    (stat: StatKey) => {
      const targetKey = selectedKeyRef.current;
      if (!targetKey) {
        showToast('⚠ 선수를 먼저 선택하세요');
        return;
      }
      const q = quarterRef.current;
      const shouldAutoResetShot =
        config.hasClock && storeRef.current.autoShot !== false && (stat === '2m' || stat === '3m');

      updateCurrentGame((g) => {
        const qList = g.q[targetKey] ? [...g.q[targetKey]] : [];
        if (!qList.includes(q)) qList.push(q);
        const { teamIndex: actorTeam } = parsePlayerKey(targetKey);
        const pair = getActivePair(g, q);
        const opponentTeam = pair[0] === actorTeam ? pair[1] : pair[0];
        let nextPoss = g.poss;
        if (stat === '2m' || stat === '3m' || stat === 'to') {
          nextPoss = opponentTeam;
        } else if (stat === 'st' || stat === 'dr' || stat === 'or') {
          nextPoss = actorTeam;
        }
        const nextGame: Game = {
          ...g,
          log: [...g.log, { p: targetKey, k: stat, q }],
          q: { ...g.q, [targetKey]: qList },
          poss: nextPoss,
        };
        if (shouldAutoResetShot) {
          nextGame.cl = {
            ...(g.cl || {}),
            [q]: { ...getQuarterClock(g, q), s: SHOT_CLOCK_24_MS },
          };
        }
        return nextGame;
      });

      const actionDef = config.actions.find((a) => a.key === stat);
      const { name } = parsePlayerKey(targetKey);
      if (actionDef) {
        showToast(
          `${name} · ${actionDef.label}${shouldAutoResetShot ? ' (24초 리셋)' : ''}`
        );
      }
    },
    [config.actions, config.hasClock, showToast, updateCurrentGame]
  );

  const handleTogglePossession = useCallback(
    (teamIndex: number) => {
      updateCurrentGame((g) => ({
        ...g,
        poss: g.poss === teamIndex ? null : teamIndex,
      }));
    },
    [updateCurrentGame]
  );

  const handleAdjustTeamScore = useCallback(
    (teamIndex: number, delta: 1 | -1) => {
      const q = quarterRef.current;
      updateCurrentGame((g) => applyTeamAdjustment(g, teamIndex, q, 'pts', delta));
    },
    [updateCurrentGame]
  );

  const handleAdjustTeamFoul = useCallback(
    (teamIndex: number, delta: 1 | -1) => {
      const q = quarterRef.current;
      updateCurrentGame((g) => applyTeamAdjustment(g, teamIndex, q, 'pf', delta));
    },
    [updateCurrentGame]
  );

  const handleClearTeamAdjustments = useCallback(() => {
    updateCurrentGame((g) => ({ ...g, tadj: undefined }));
    showToast('직접 조정을 초기화했습니다');
  }, [showToast, updateCurrentGame]);

  const handleUndo = useCallback(() => {
    updateCurrentGame((g) => ({
      ...g,
      log: g.log.slice(0, -1),
    }));
  }, [updateCurrentGame]);

  const handleDeleteLog = useCallback(
    (idx: number) => {
      updateCurrentGame((g) => ({
        ...g,
        log: g.log.filter((_, i) => i !== idx),
      }));
    },
    [updateCurrentGame]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.matches('input, select, textarea') || e.ctrlKey || e.metaKey) return;
      if (statsOpen || previewImg || detailTarget || timeoutState || breakState) return;

      const action = config.actions.find((a) => a.code === e.code);
      if (action) {
        e.preventDefault();
        if (!e.repeat) handleRecord(action.key);
        return;
      }
      if (e.code === 'KeyZ') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (config.hasClock) {
        if (e.code === 'Space') {
          e.preventDefault();
          if (!e.repeat) handleClockAction('run');
        } else if (e.code === 'KeyG') {
          e.preventDefault();
          if (!e.repeat) handleClockAction('24');
        } else if (e.code === 'KeyH') {
          e.preventDefault();
          if (!e.repeat) handleClockAction('14');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    breakState,
    config.actions,
    config.hasClock,
    detailTarget,
    handleClockAction,
    handleRecord,
    handleUndo,
    previewImg,
    statsOpen,
    timeoutState,
  ]);

  const activePair = getActivePair(game, quarter);
  const swapped = (game.mode !== '3q' && quarter >= 3) !== Boolean(game.flip);
  const hasRecordedData = game.log.length > 0 || Boolean(game.done);
  const quickStats = useMemo(() => getQuickStatsMap(game), [game]);
  const mvp = useMemo(() => getGameMVP(game, mode), [game, mode]);
  const activePlayerDetail = useMemo(
    () =>
      detailTarget
        ? buildPlayerDetailStat(game, detailTarget.teamIndex, detailTarget.name, mode)
        : null,
    [detailTarget, game, mode]
  );

  const liveTeamAName = getTeamName(game, activePair[0]);
  const liveTeamBName = getTeamName(game, activePair[1]);
  const liveTeamAScore = computeTeamTotal(game, activePair[0]);
  const liveTeamBScore = computeTeamTotal(game, activePair[1]);
  const liveTeamAFouls = computeTeamFouls(game, activePair[0], quarter);
  const liveTeamBFouls = computeTeamFouls(game, activePair[1], quarter);
  const displayKey = `${quarter}|${liveTeamAName}|${liveTeamBName}|${liveTeamAScore}|${liveTeamBScore}|${liveTeamAFouls}|${liveTeamBFouls}|${swapped}`;

  // Subscribe to remote clock controls when host shares a room
  useEffect(() => {
    if (!config.hasClock || !clockRoomId) return;
    const unsub = subscribeClockRoom(
      clockRoomId,
      (remote) => {
        if (!remote) return;
        if (remote.updatedAtMs <= lastLocalPushAtMsRef.current) return;
        lastLocalPushAtMsRef.current = remote.updatedAtMs;

        if (remote.buzzerSeq > buzzerSeqRef.current) {
          buzzerSeqRef.current = remote.buzzerSeq;
          playBuzzer();
        }

        const live = computeLiveClocks(remote, Date.now());
        lastTickRef.current = Date.now();
        setRunning(remote.running);
        const curQ = quarterRef.current;
        const canSyncDisplay = remote.quarter === curQ;
        if (canSyncDisplay) {
          lastDisplayKeyRef.current = `${remote.quarter}|${remote.teamAName}|${remote.teamBName}|${remote.teamAScore}|${remote.teamBScore}|${remote.teamAFouls}|${remote.teamBFouls}|${remote.swapped}`;
        }
        updateCurrentGame((prevG) => {
          let nextG: Game = {
            ...prevG,
            cl: {
              ...(prevG.cl || {}),
              [curQ]: { g: live.g, s: live.s },
            },
          };
          if (canSyncDisplay) {
            const pair = getActivePair(prevG, curQ);
            const dAS = remote.teamAScore - computeTeamTotal(prevG, pair[0]);
            const dBS = remote.teamBScore - computeTeamTotal(prevG, pair[1]);
            const dAF = remote.teamAFouls - computeTeamFouls(prevG, pair[0], curQ);
            const dBF = remote.teamBFouls - computeTeamFouls(prevG, pair[1], curQ);
            if (dAS !== 0) nextG = applyTeamAdjustment(nextG, pair[0], curQ, 'pts', dAS);
            if (dBS !== 0) nextG = applyTeamAdjustment(nextG, pair[1], curQ, 'pts', dBS);
            if (dAF !== 0) nextG = applyTeamAdjustment(nextG, pair[0], curQ, 'pf', dAF);
            if (dBF !== 0) nextG = applyTeamAdjustment(nextG, pair[1], curQ, 'pf', dBF);
          }
          return nextG;
        });
      },
      () => {
        showToast('⚠ 실시간 시계 동기화 연결이 끊겼습니다');
      }
    );
    return () => unsub();
  }, [clockRoomId, config.hasClock, showToast, updateCurrentGame]);

  // Push display updates (score/foul/quarter/name/swap) to shared clock room without tick writes
  useEffect(() => {
    if (!config.hasClock || !clockRoomId) {
      lastDisplayKeyRef.current = '';
      return;
    }
    if (lastDisplayKeyRef.current === displayKey) return;
    lastDisplayKeyRef.current = displayKey;

    const g = storeRef.current.games[storeRef.current.i];
    const clk = getQuarterClock(g, quarter);
    const defaultLen = quarter > 4 ? OT_LEN_MS : (g.len ?? DEFAULT_GAME_LEN_MS);
    const ts = Date.now();
    lastLocalPushAtMsRef.current = ts;
    void updateClockRoom(clockRoomId, {
      quarter,
      defaultLenMs: defaultLen,
      teamAName: liveTeamAName,
      teamBName: liveTeamBName,
      teamAScore: liveTeamAScore,
      teamBScore: liveTeamBScore,
      teamAFouls: liveTeamAFouls,
      teamBFouls: liveTeamBFouls,
      swapped,
      gameClockMs: clk.g,
      shotClockMs: clk.s,
      running: runningRef.current,
      updatedAtMs: ts,
    }).catch(() => {});
  }, [
    clockRoomId,
    config.hasClock,
    displayKey,
    liveTeamAFouls,
    liveTeamAName,
    liveTeamAScore,
    liveTeamBFouls,
    liveTeamBName,
    liveTeamBScore,
    quarter,
    swapped,
  ]);

  const handleStartClockShare = async () => {
    if (clockSyncBusy) return;
    setClockSyncBusy(true);
    try {
      const roomId = generateRoomId();
      const g = storeRef.current.games[storeRef.current.i];
      const clk = getQuarterClock(g, quarter);
      const defaultLen = quarter > 4 ? OT_LEN_MS : (g.len ?? DEFAULT_GAME_LEN_MS);
      const ts = Date.now();
      lastLocalPushAtMsRef.current = ts;
      buzzerSeqRef.current = 0;

      await createClockRoom({
        roomId,
        gameClockMs: clk.g,
        shotClockMs: clk.s,
        running: runningRef.current,
        quarter,
        defaultLenMs: defaultLen,
        teamAName: liveTeamAName,
        teamBName: liveTeamBName,
        teamAScore: liveTeamAScore,
        teamBScore: liveTeamBScore,
        teamAFouls: liveTeamAFouls,
        teamBFouls: liveTeamBFouls,
        swapped,
        buzzerSeq: 0,
        updatedAtMs: ts,
      });
      lastDisplayKeyRef.current = displayKey;
      setClockRoomId(roomId);
      await copyTextToClipboard(buildClockShareUrl(roomId));
      showToast(`실시간 시계 공유 시작 (${roomId}) · 링크 복사됨`);
    } catch {
      showToast('⚠ 실시간 시계 방을 만들지 못했습니다');
    } finally {
      setClockSyncBusy(false);
    }
  };

  const handleCopyClockShareLink = async () => {
    if (!clockRoomId) return;
    await copyTextToClipboard(buildClockShareUrl(clockRoomId));
    showToast(`링크 복사 완료 (${clockRoomId})`);
  };

  const handleStopClockShare = () => {
    setClockRoomId(null);
    showToast('실시간 시계 연결을 종료했습니다');
  };

  useEffect(() => {
    if (!selectedKey) return;
    const { teamIndex } = parsePlayerKey(selectedKey);
    if (!activePair.includes(teamIndex)) setSelectedKey(null);
  }, [activePair, selectedKey]);

  const handleSelectQuarter = (q: number) => {
    setQuarter(q);
    updateCurrentGame((g) => autoFillQuarterIfEmpty(g, q));
  };

  const handleOtAction = (action: 'add' | 'del') => {
    if (action === 'add') {
      const nextOt = Math.min(3, (game.ot || 0) + 1);
      const nextQ = 4 + nextOt;
      updateCurrentGame((g) => autoFillQuarterIfEmpty({ ...g, ot: nextOt }, nextQ));
      setQuarter(nextQ);
    } else {
      const ot = game.ot || 0;
      if (ot > 0 && quarter === 4 + ot && !game.log.some((e) => e.q === quarter)) {
        updateCurrentGame((g) => {
          const qMap: Record<string, number[]> = {};
          for (const [k, v] of Object.entries(g.q)) {
            qMap[k] = v.filter((x) => x !== quarter);
          }
          return { ...g, q: qMap, ot: ot - 1 };
        });
        setQuarter(4 + ot - 1);
      }
    }
  };

  const handleNewGame = () => {
    if (!isThreeTeamMode(game) && countGamesOnDay(store.games, getLocalNowISO()) >= 2) {
      flashStatus('하루 경기는 2경기까지 만들 수 있습니다');
      showToast('⚠ 하루 경기는 2경기까지 만들 수 있습니다');
      return;
    }
    setStore((prev) => {
      const nextGame = createEmptyGame(prev.games[prev.i], prev.games[prev.i].teams);
      return {
        ...prev,
        games: [...prev.games, nextGame],
        i: prev.games.length,
      };
    });
    setSelectedKey(null);
    setQuarter(1);
    setLogQuarterFilter('all');
    setShowAdj(false);
    setRunning(false);
  };

  const handleDeleteGame = () => {
    setStore((prev) => {
      const games = prev.games.filter((_, idx) => idx !== prev.i);
      if (!games.length) {
        games.push(createEmptyGame(prev.games[prev.i], prev.games[prev.i].teams));
      }
      return {
        ...prev,
        games,
        i: Math.min(prev.i, games.length - 1),
      };
    });
    setSelectedKey(null);
    setQuarter(1);
    setLogQuarterFilter('all');
    setMenuOpen(false);
    showToast('경기를 삭제했습니다');
  };

  const handleToggleGameMode = () => {
    const nextMode = !gameMode;
    if (nextMode) {
      updateCurrentGame((g) => autoFillQuarterIfEmpty({ ...g, done: false }, quarter));
    }
    setGameMode(nextMode);
    setMenuOpen(false);
    void setWakeLock(nextMode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFinishGame = () => {
    if (!game.log.length) {
      showToast('아직 입력한 기록이 없습니다');
      return;
    }
    updateCurrentGame((g) => ({ ...g, done: true, doneAt: Date.now() }));
    setGameMode(false);
    setRunning(false);
    void setWakeLock(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('작성 완료! 결과를 복사해 공유하세요');
  };

  const handleStartBreak = useCallback((type: 'quarter' | 'halftime') => {
    ensureAudioContext();
    setRunning(false);
    const q = quarterRef.current;
    if (type === 'halftime') {
      setBreakState({
        label: '하프타임 휴식',
        durationSec: HALFTIME_BREAK_MS / 1000,
        nextQuarter: q < 3 ? 3 : null,
      });
    } else {
      const nextQ = q < 4 ? q + 1 : null;
      setBreakState({
        label: nextQ ? `${q}→${nextQ}쿼터 휴식` : '쿼터 휴식',
        durationSec: QUARTER_BREAK_MS / 1000,
        nextQuarter: nextQ,
      });
    }
  }, []);

  const handleStartTimeout = (teamIndex: number, seconds: 60 | 30) => {
    ensureAudioContext();
    setRunning(false);
    updateCurrentGame((g) => {
      const current = getTeamTimeouts(g, teamIndex);
      const nextTo = [
        getTeamTimeouts(g, 0),
        getTeamTimeouts(g, 1),
        getTeamTimeouts(g, 2),
      ];
      if (current > 0) nextTo[teamIndex] = current - 1;
      return { ...g, to: nextTo };
    });
    setTimeoutState({ teamName: getTeamName(game, teamIndex), seconds });
  };

  const handleAdjustTimeout = (teamIndex: number, delta: number) => {
    updateCurrentGame((g) => {
      const nextTo = [
        getTeamTimeouts(g, 0),
        getTeamTimeouts(g, 1),
        getTeamTimeouts(g, 2),
      ];
      nextTo[teamIndex] = Math.max(0, Math.min(9, nextTo[teamIndex] + delta));
      return { ...g, to: nextTo };
    });
  };

  const handleAddMembers = (rawText: string, pos: Position) => {
    const names = rawText
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean);
    if (!names.length) return;

    setStore((prev) => {
      const members = [...prev.members];
      const nextPos = { ...prev.pos };
      for (const n of names) {
        if (!members.includes(n)) {
          members.push(n);
          if (pos) nextPos[n] = pos;
        }
      }
      return { ...prev, members, pos: nextPos };
    });
  };

  const handleImportOtherModeMembers = () => {
    const other = getOtherModeStore(mode);
    if (!other) return;
    let added = 0;
    setStore((prev) => {
      const members = [...prev.members];
      const nextPos = { ...prev.pos };
      for (const n of other.members) {
        if (!members.includes(n)) {
          members.push(n);
          added += 1;
        }
        if (!nextPos[n] && other.pos[n]) {
          nextPos[n] = other.pos[n];
        }
      }
      return { ...prev, members, pos: nextPos };
    });
    showToast(added > 0 ? `명단 ${added}명을 가져왔습니다` : '새로 가져올 명단이 없습니다');
  };

  const handleRenameMember = (index: number, rawNewName: string): boolean => {
    const oldName = store.members[index];
    const newName = rawNewName.trim();
    if (!newName) {
      showToast('⚠ 이름을 입력하세요');
      return false;
    }
    if (newName === oldName) return true;
    if (store.members.includes(newName)) {
      showToast('⚠ 이미 있는 이름입니다');
      return false;
    }

    setStore((prev) => renameMemberInStore(prev, index, newName));
    if (selectedKey && parsePlayerKey(selectedKey).name === oldName) {
      const { teamIndex } = parsePlayerKey(selectedKey);
      setSelectedKey(playerKey(teamIndex, newName));
    }
    showToast(`${oldName} → ${newName} (모든 경기 반영)`);
    return true;
  };

  const handleToggleMemberPosition = (index: number, k: Exclude<Position, ''>) => {
    const name = store.members[index];
    setStore((prev) => {
      const nextPos = { ...prev.pos };
      if (nextPos[name] === k) delete nextPos[name];
      else nextPos[name] = k;
      return { ...prev, pos: nextPos };
    });
  };

  const handleAssignTeam = (targetTeam: number, name: string) => {
    const currentTeam = game.teams.findIndex((team) => team.includes(name));
    if (currentTeam >= 0) {
      const k = playerKey(currentTeam, name);
      if (game.log.some((e) => e.p === k)) {
        flashStatus('기록이 있는 선수는 팀을 바꿀 수 없습니다');
        return;
      }
    }

    updateCurrentGame((g) => {
      const teams = g.teams.map((t) => [...t]);
      const qMap = { ...g.q };
      if (currentTeam >= 0) {
        teams[currentTeam] = teams[currentTeam].filter((x) => x !== name);
        delete qMap[playerKey(currentTeam, name)];
      }
      if (currentTeam !== targetTeam) {
        teams[targetTeam].push(name);
      }
      return { ...g, teams, q: qMap };
    });

    if (currentTeam >= 0 && selectedKey === playerKey(currentTeam, name)) {
      setSelectedKey(null);
    }
  };

  const handleDeleteMember = (index: number) => {
    setStore((prev) => ({
      ...prev,
      members: prev.members.filter((_, idx) => idx !== index),
    }));
  };

  const handleAddTeamPlayer = (teamIndex: number, name: string, pos: Position) => {
    if (game.teams[teamIndex].includes(name)) {
      flashStatus('이미 있는 선수입니다');
      return;
    }
    setStore((prev) => {
      const games = [...prev.games];
      const g = games[prev.i];
      const teams = g.teams.map((t, idx) => (idx === teamIndex ? [...t, name] : [...t]));
      games[prev.i] = { ...g, teams };
      const members = prev.members.includes(name) ? prev.members : [...prev.members, name];
      const nextPos = pos ? { ...prev.pos, [name]: pos } : prev.pos;
      return { ...prev, games, members, pos: nextPos };
    });
    setSelectedKey(playerKey(teamIndex, name));
  };

  const handleRemoveSelectedPlayer = () => {
    if (!selectedKey) {
      flashStatus('삭제할 선수를 먼저 선택하세요');
      return;
    }
    if (game.log.some((e) => e.p === selectedKey)) {
      flashStatus('기록이 있는 선수는 기록을 먼저 삭제해 주세요');
      return;
    }
    const { teamIndex, name } = parsePlayerKey(selectedKey);
    updateCurrentGame((g) => {
      const teams = g.teams.map((t, idx) =>
        idx === teamIndex ? t.filter((x) => x !== name) : t
      );
      const qMap = { ...g.q };
      delete qMap[selectedKey];
      return { ...g, teams, q: qMap };
    });
    setSelectedKey(null);
  };

  const handleToggleInQuarter = (teamIndex: number, name: string) => {
    const k = playerKey(teamIndex, name);
    updateCurrentGame((g) => {
      const list = g.q[k] ? [...g.q[k]] : [];
      const idx = list.indexOf(quarter);
      if (idx < 0) list.push(quarter);
      else list.splice(idx, 1);
      return { ...g, q: { ...g.q, [k]: list } };
    });
  };

  const handleToggleTeamColor = (teamIndex: number) => {
    updateCurrentGame((g) => {
      const cur = g.tc?.[teamIndex] || (teamIndex === 1 ? 'b' : 'w');
      const nextColor = cur === 'b' ? 'w' : 'b';
      const tc: ('w' | 'b')[] = [
        g.tc?.[0] || 'w',
        g.tc?.[1] || 'b',
        g.tc?.[2] || 'w',
      ];
      tc[teamIndex] = nextColor;
      if (!isThreeTeamMode(g)) {
        tc[1 - teamIndex] = nextColor === 'b' ? 'w' : 'b';
      }
      return { ...g, tc };
    });
  };

  const handleSwapRotation = (teamIndex: number, memberName: string, targetNumber: number) => {
    const active = getActivePlayers(game, teamIndex);
    const other = active[targetNumber - 1];
    if (!other || other === memberName) return;

    updateCurrentGame((g) => {
      const teams = g.teams.map((t) => [...t]);
      const list = teams[teamIndex];
      const i = list.indexOf(memberName);
      const j = list.indexOf(other);
      if (i >= 0 && j >= 0) {
        [list[i], list[j]] = [list[j], list[i]];
      }
      return { ...g, teams };
    });
    showToast(`${memberName} → ${targetNumber}번`);
  };

  const handleToggleExclude = (teamIndex: number, memberName: string) => {
    const k = playerKey(teamIndex, memberName);
    const isExcluded = Boolean(game.ex?.[k]);

    updateCurrentGame((g) => {
      const ex = { ...(g.ex || {}) };
      const qMap = { ...g.q };
      if (isExcluded) {
        delete ex[k];
      } else {
        ex[k] = true;
        if (qMap[k] && !g.log.some((e) => e.p === k && e.q === quarter)) {
          qMap[k] = qMap[k].filter((x) => x !== quarter);
        }
      }
      return { ...g, ex, q: qMap };
    });
    if (!isExcluded && selectedKey === k) setSelectedKey(null);
  };

  const handleRefillQuarter = (teamIndex: number) => {
    updateCurrentGame((g) => refillTeamQuarter(g, teamIndex, quarter));
    showToast(`${getTeamName(game, teamIndex)} ${getQuarterLabel(quarter)} 출전 선수를 다시 채웠습니다`);
  };

  const handleSetMode = (nextMode: GameMode) => {
    if (nextMode === '2') {
      if (game.log.some((e) => e.p.startsWith('2:'))) {
        flashStatus('C팀 기록이 있어 2팀 경기로 바꿀 수 없습니다');
        return;
      }
      updateCurrentGame((g) => ({
        ...g,
        mode: '2',
        teams: g.teams.slice(0, 2),
        pairs: {},
      }));
      setSelectedKey(null);
      return;
    }

    if (nextMode === '3m' && game.mode === '3q' && game.log.length > 0) {
      flashStatus('기록이 있는 경기는 3파전 방식을 바꿀 수 없습니다');
      return;
    }

    updateCurrentGame((g) => ({
      ...g,
      mode: nextMode,
      teams: g.teams[2] ? g.teams : [...g.teams, []],
      pairs: nextMode === '3m' && g.mode === '3q' ? {} : g.pairs,
    }));
    setSelectedKey(null);
  };

  const handleSetPair = (pairIdx: number) => {
    const p = PAIR_COMBOS[pairIdx];
    const hasBlockedLog = game.log.some(
      (e) =>
        (game.mode !== '3q' || e.q === quarter) &&
        !p.includes(parsePlayerKey(e.p).teamIndex)
    );
    if (hasBlockedLog) {
      flashStatus('빠지는 팀의 기록이 있어 바꿀 수 없습니다');
      return;
    }
    const pairKey = game.mode === '3q' ? quarter : 0;
    updateCurrentGame((g) =>
      autoFillQuarterIfEmpty(
        {
          ...g,
          pairs: { ...(g.pairs || {}), [pairKey]: p },
        },
        quarter
      )
    );
    setSelectedKey(null);
  };

  const handleCopyLedger = async () => {
    if (!game.log.length) {
      showToast('아직 입력한 기록이 없습니다');
      return;
    }
    const again = Boolean(game.synced);
    const withId = ensureGameId(game);
    const text = buildLedgerTSV(withId, gameNo, mode);
    updateCurrentGame((g) => ({ ...ensureGameId(g), synced: Date.now() }));
    markBackedUp();
    await copyTextToClipboard(text);
    setMenuOpen(false);
    showToast(
      again
        ? '다시 복사했습니다. 시트에 두 번 있어도 마지막 것만 반영됩니다.'
        : '누적 시트용으로 복사했습니다. 「기록」 탭 A열에 붙여넣으세요.'
    );
  };

  const handleCopyResult = async () => {
    markBackedUp();
    const text = buildResultTSV(game, gameNo, mode);
    await copyTextToClipboard(text);
    setMenuOpen(false);
    showToast('복사했습니다. 스프레드시트 A1 셀에 붙여넣으세요');
  };

  const handleCopySummary = async () => {
    markBackedUp();
    const text = buildSummaryText(game, gameNo, mode);
    await copyTextToClipboard(text);
    setMenuOpen(false);
    showToast('결과 요약을 복사했습니다. 단톡방에 붙여넣으세요');
  };

  const handleCopyImage = async () => {
    setMenuOpen(false);
    const res = await copyScoreImage(game, gameNo);
    if (res.copied) {
      markBackedUp();
      showToast('점수 이미지를 복사했습니다. 단톡방에 붙여넣으세요');
    } else {
      setPreviewImg(res.dataUrl);
    }
  };

  const handleExportExcel = () => {
    try {
      markBackedUp();
      const blob = buildExcelBlob(store, mode);
      downloadBlob(blob, config.excelFilename);
      showToast('엑셀 파일을 저장했습니다');
    } catch {
      flashStatus('저장하지 못했습니다. 다시 시도해 주세요.');
    }
  };

  const handleBackup = () => {
    try {
      markBackedUp();
      const payload = buildBackupPayload(store, mode);
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      downloadBlob(blob, `${config.backupPrefix}${getLocalNowISO().slice(0, 10)}.json`);
      showToast('백업 파일을 저장했습니다');
    } catch {
      showToast('백업을 저장하지 못했습니다');
    }
  };

  const handleRestoreFile = async (file: File) => {
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const res = validateAndMergeBackup(store, parsed, mode);
      if (!res.ok) {
        showToast('이 기록기의 백업 파일이 아닙니다');
        return;
      }
      setStore(res.store);
      setSelectedKey(null);
      showToast(`불러오기 완료: 경기 ${res.addedCount}개`);
    } catch {
      showToast('이 기록기의 백업 파일이 아닙니다');
    }
  };

  const unsyncedCount = store.games.filter((g) => g.done && !g.synced).length;
  const needsBackup =
    store.games.some((g) => g.log.length > 0) &&
    (!store.lastBackup || Date.now() - store.lastBackup > 86400000);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((navigator as unknown as { standalone?: boolean }).standalone);
  const showInstallHint = !isStandalone && !store.hintOff;

  const filteredIndexedLogs = useMemo(() => {
    const all = game.log.map((e, idx) => ({ e, idx }));
    const filtered =
      logQuarterFilter === 'all' ? all : all.filter(({ e }) => e.q === logQuarterFilter);
    return filtered.reverse();
  }, [game.log, logQuarterFilter]);

  const recentLogs = showAllLogs ? filteredIndexedLogs : filteredIndexedLogs.slice(0, 3);
  const logQuarters = getQuarterList(game.ot || 0);
  const teamStatHeaders = config.hasFullStats ? TEAM_FULL_HEADERS : TEAM_LITE_HEADERS;
  const summaryScoreLine = buildSummaryText(game, gameNo, mode).split('\n')[1];

  return (
    <div
      className={`max-w-6xl mx-auto px-2 sm:px-4 ${
        gameMode
          ? config.hasFullStats
            ? 'py-1.5 [@media(max-height:520px)]:py-1 pb-32 lg:pb-24 [@media(max-height:520px)]:pb-20'
            : 'py-1.5 [@media(max-height:520px)]:py-1 pb-24 [@media(max-height:520px)]:pb-16'
          : 'py-3 pb-6'
      } flex flex-col gap-2 sm:gap-2.5 [@media(max-height:520px)]:gap-1.5`}
    >
      {/* Top Toolbar */}
      {!gameMode && (
        <header className="flex items-center gap-1.5 sm:gap-2 w-full min-w-0">
          <button
            type="button"
            onClick={onBackHome}
            aria-label="모드 선택으로 돌아가기"
            title="모드 선택"
            className="h-[40px] w-[40px] sm:h-[42px] sm:w-[42px] rounded-full bg-surface hover:bg-surface-elevated border border-line text-ink flex items-center justify-center shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <select
            value={store.i}
            aria-label="경기 선택"
            onChange={(e) => {
              setStore((prev) => ({ ...prev, i: Number(e.target.value) }));
              setSelectedKey(null);
              setLogQuarterFilter('all');
            }}
            className="flex-1 min-w-0 h-[40px] sm:h-[42px] px-2.5 sm:px-3 rounded-xl bg-surface border border-line text-xs sm:text-sm font-medium text-ink outline-none truncate"
          >
            {store.games.map((g, i) => (
              <option key={`${g.date}-${i}`} value={i}>
                {g.done ? '✅ ' : ''}
                {g.synced ? '📤 ' : ''}
                {g.date.replace('T', ' ')} · {getGameNumber(store.games, i)}경기
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleNewGame}
            className="h-[40px] sm:h-[42px] px-2.5 sm:px-3.5 rounded-full bg-surface hover:bg-surface-elevated border border-line text-xs sm:text-sm font-semibold text-ink flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-accent shrink-0" />
            새 경기
          </button>

          <button
            type="button"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className={`h-[40px] sm:h-[42px] px-2.5 sm:px-3.5 rounded-full border text-xs sm:text-sm font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              menuOpen
                ? 'bg-accent border-accent text-accent-ink'
                : 'bg-surface hover:bg-surface-elevated border-line text-ink'
            }`}
          >
            <MoreHorizontal className="w-4 h-4 shrink-0" />
            더보기
          </button>
        </header>
      )}

      {/* Expandable Menu Drawer */}
      {!gameMode && menuOpen && (
        <MenuDrawer
          game={game}
          hasClock={config.hasClock}
          autoShot={autoShot}
          showTimeout={showTimeout}
          theme={theme}
          onCopyLedger={() => void handleCopyLedger()}
          onCopyResult={() => void handleCopyResult()}
          onCopySummary={() => void handleCopySummary()}
          onCopyImage={() => void handleCopyImage()}
          onOpenStats={() => {
            setMenuOpen(false);
            setStatsOpen(true);
          }}
          onToggleAutoShot={() =>
            setStore((prev) => ({ ...prev, autoShot: !(prev.autoShot !== false) }))
          }
          onToggleShowTimeout={() =>
            setStore((prev) => ({ ...prev, showTimeout: !prev.showTimeout }))
          }
          onToggleTheme={onToggleTheme}
          onPlaceChange={(place) => updateCurrentGame((g) => ({ ...g, place }))}
          onDateChange={(date) => {
            if (!isThreeTeamMode(game) && countGamesOnDay(store.games, date, game) >= 2) {
              flashStatus('하루 경기는 2경기까지 만들 수 있습니다');
              return;
            }
            updateCurrentGame((g) => ({ ...g, date }));
          }}
          onModeChange={handleSetMode}
          onExportExcel={handleExportExcel}
          onBackup={handleBackup}
          onRestoreFile={(f) => void handleRestoreFile(f)}
          onDeleteGame={handleDeleteGame}
        />
      )}

      {/* Notices */}
      {!gameMode && (unsyncedCount > 0 || needsBackup || showInstallHint) && (
        <div className="flex flex-col gap-1.5">
          {unsyncedCount > 0 && (
            <div className="bg-surface border border-accent/50 rounded-xl px-3 py-2 text-xs sm:text-sm text-ink">
              누적 시트에 복사하지 않은 완료 경기가 <b>{unsyncedCount}개</b> 있습니다. <b>더보기 → 누적 시트용 복사</b>를 해 주세요.
            </div>
          )}
          {needsBackup && (
            <div className="bg-surface border border-[#f59e0b]/60 rounded-xl px-3 py-2 text-xs sm:text-sm text-[#d97706] dark:text-[#fde68a]">
              24시간 안에 백업하거나 복사한 기록이 없습니다. <b>더보기</b>에서 결과 복사 또는 백업 저장을 해 두세요.
            </div>
          )}
          {showInstallHint && (
            <div className="bg-surface border border-line rounded-xl px-3 py-2 text-xs text-ink-soft flex items-center justify-between gap-2">
              <span>홈 화면에 추가해 앱처럼 사용하면 기록이 더 안전하게 보관됩니다.</span>
              <button
                type="button"
                onClick={() => setStore((prev) => ({ ...prev, hintOff: true }))}
                className="px-2 py-1 rounded-lg border border-line text-ink hover:border-accent shrink-0 cursor-pointer"
              >
                닫기
              </button>
            </div>
          )}
        </div>
      )}

      {/* Completion Card with MVP */}
      {!gameMode && game.done && (
        <section className="border-2 border-[#16a34a] bg-[#16a34a]/10 rounded-2xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="flex items-center gap-1.5 text-sm font-bold text-[#16a34a] dark:text-[#4ade80]">
              <CheckCircle2 className="w-4 h-4" />
              작성 완료
            </span>
            <span className="text-xs text-ink-muted">
              {game.synced ? '누적 시트용 복사 완료' : '아직 누적 시트 미복사'}
            </span>
          </div>

          <div className="text-xl sm:text-2xl font-extrabold text-ink tabular-nums">
            {summaryScoreLine}
          </div>

          {mvp && (
            <div className="flex items-center gap-2 bg-surface/80 border border-line-subtle rounded-xl px-3 py-2 text-sm">
              <Trophy className="w-4 h-4 text-[#f59e0b] shrink-0" />
              <span className="text-ink-muted text-xs font-semibold">경기 MVP</span>
              <b className="text-ink">{mvp.name}</b>
              <span className="text-xs text-ink-muted tabular-nums">
                ({mvp.teamName} · {mvp.pts}점{mvp.eff != null ? ` · 기여도 ${mvp.eff.toFixed(1)}` : ''})
              </span>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleCopyLedger()}
              className="min-h-[42px] px-3.5 rounded-xl bg-accent text-accent-ink text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              누적 시트용 복사
            </button>
            <button
              type="button"
              onClick={() => void handleCopyResult()}
              className="min-h-[42px] px-3.5 rounded-xl bg-surface border border-line text-xs sm:text-sm font-semibold text-ink flex items-center gap-1.5 cursor-pointer"
            >
              <ClipboardCopy className="w-3.5 h-3.5" />
              결과 복사
            </button>
            <button
              type="button"
              onClick={() => void handleCopySummary()}
              className="min-h-[42px] px-3.5 rounded-xl bg-surface border border-line text-xs sm:text-sm font-semibold text-ink flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              요약 복사
            </button>
            <button
              type="button"
              onClick={() => void handleCopyImage()}
              className="min-h-[42px] px-3.5 rounded-xl bg-surface border border-line text-xs sm:text-sm font-semibold text-ink flex items-center gap-1.5 cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              점수 이미지
            </button>
          </div>
          <p className="text-xs text-ink-muted">
            수정이 필요하면 아래 <b>기록 다시 열기</b>를 누르세요.
          </p>
        </section>
      )}

      {/* Pre-game Date/Time & Place Card (Collapses into 1-line summary once entered) */}
      {!gameMode && (
        <GameInfoCard
          gameKey={`${store.i}-${game.id || ''}`}
          date={game.date}
          place={game.place || ''}
          hasRecordedData={hasRecordedData}
          onPlaceChange={(place) => updateCurrentGame((g) => ({ ...g, place }))}
          onDateChange={(date) => {
            if (!isThreeTeamMode(game) && countGamesOnDay(store.games, date, game) >= 2) {
              flashStatus('하루 경기는 2경기까지 만들 수 있습니다');
              return;
            }
            updateCurrentGame((g) => ({ ...g, date }));
          }}
        />
      )}

      {/* Members Drawer (includes inline rotation number, swap, exclude/restore, and quarter refill) */}
      {!gameMode && (
        <MembersDrawer
          mode={mode}
          store={store}
          game={game}
          quarter={quarter}
          defaultOpen={store.members.length === 0}
          otherModeMemberCount={otherModeCount}
          onAddMembers={handleAddMembers}
          onImportOtherModeMembers={handleImportOtherModeMembers}
          onRenameMember={handleRenameMember}
          onTogglePosition={handleToggleMemberPosition}
          onAssignTeam={handleAssignTeam}
          onSwapRotation={handleSwapRotation}
          onToggleExclude={handleToggleExclude}
          onRefillQuarter={handleRefillQuarter}
          onDeleteMember={handleDeleteMember}
        />
      )}

      {/* Start / Return / Finish Controls */}
      <div className={`flex flex-wrap items-center gap-1.5 sm:gap-2 ${gameMode ? 'justify-end' : 'justify-stretch'}`}>
        {gameMode && (
          <div className="flex items-center gap-1.5 mr-auto">
            <button
              type="button"
              onClick={() => setRecordFullscreenOpen(true)}
              className="min-h-[38px] [@media(max-height:520px)]:min-h-[32px] px-3 rounded-full bg-accent/15 hover:bg-accent/25 border border-accent/60 text-xs sm:text-sm font-bold text-accent flex items-center gap-1 cursor-pointer"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              기록 화면
            </button>
            {config.hasClock && (
              <button
                type="button"
                onClick={() => setClockFullscreenOpen(true)}
                className="min-h-[38px] [@media(max-height:520px)]:min-h-[32px] px-3 rounded-full bg-surface hover:bg-surface-elevated border border-line text-xs sm:text-sm font-semibold text-accent flex items-center gap-1 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                시계 화면
              </button>
            )}
            {config.hasClock && clockRoomId && (
              <button
                type="button"
                onClick={() => void handleCopyClockShareLink()}
                title="실시간 시계 공유 링크 복사"
                className="min-h-[38px] [@media(max-height:520px)]:min-h-[32px] px-2.5 rounded-full bg-[#16a34a]/15 border border-[#16a34a]/60 text-[#16a34a] text-xs font-bold font-mono flex items-center gap-1 cursor-pointer"
              >
                <Wifi className="w-3.5 h-3.5" />
                {clockRoomId}
              </button>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={handleToggleGameMode}
          className={
            gameMode
              ? 'min-h-[38px] [@media(max-height:520px)]:min-h-[32px] px-3.5 rounded-full bg-surface hover:bg-surface-elevated border border-line text-xs sm:text-sm font-medium text-ink cursor-pointer'
              : 'w-full min-h-[52px] rounded-2xl bg-accent hover:opacity-90 text-accent-ink text-base sm:text-lg font-extrabold shadow-[0_0_24px_rgba(14,165,255,0.22)] cursor-pointer transition-opacity'
          }
        >
          {gameMode ? '설정으로 돌아가기' : game.done ? '기록 다시 열기' : '경기 시작'}
        </button>

        {gameMode && (
          <button
            type="button"
            onClick={handleFinishGame}
            className="min-h-[38px] [@media(max-height:520px)]:min-h-[32px] px-4 rounded-full bg-[#16a34a] hover:bg-[#15803d] text-white text-xs sm:text-sm font-bold flex items-center gap-1 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            작성 완료
          </button>
        )}
      </div>

      {/* 3-Team Pair Selector */}
      {isThreeTeamMode(game) && (
        <div className="flex flex-wrap items-center justify-center gap-2 py-0.5">
          <span className="text-xs text-ink-muted">
            {game.mode === '3q' ? `${quarter}쿼터 대진` : '이 경기 대진'}
          </span>
          {PAIR_COMBOS.map((p, idx) => {
            const active = p[0] === activePair[0] && p[1] === activePair[1];
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleSetPair(idx)}
                className={`min-h-[38px] px-3.5 rounded-full border text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-accent border-accent text-accent-ink'
                    : 'bg-surface border-line text-ink'
                }`}
              >
                {getTeamName(game, p[0])} vs {getTeamName(game, p[1])}
              </button>
            );
          })}
          {game.mode === '3q' && (
            <span className="text-xs text-ink-soft tabular-nums">
              누적 {[0, 1, 2].map((t) => `${getTeamName(game, t)} ${computeTeamTotal(game, t)}`).join(' · ')}
            </span>
          )}
        </div>
      )}

      {/* Arena Scoreboard (Shown only after game start) */}
      {gameMode && (
        <Scoreboard
          game={game}
          quarter={quarter}
          hasClock={config.hasClock}
          gameMode={gameMode}
          running={running}
          showAdj={showAdj}
          swapped={swapped}
          autoShot={autoShot}
          showTimeout={showTimeout}
          onSelectQuarter={handleSelectQuarter}
          onOtAction={handleOtAction}
          onTeamNameChange={(t, name) =>
            updateCurrentGame((g) => {
              const tn = [...(g.tn || ['', '', ''])];
              tn[t] = name;
              return { ...g, tn };
            })
          }
          onFlipCourt={() => updateCurrentGame((g) => ({ ...g, flip: !g.flip }))}
          onClockAction={handleClockAction}
          onToggleAdj={() => setShowAdj((v) => !v)}
          onToggleAutoShot={() =>
            setStore((prev) => ({ ...prev, autoShot: !(prev.autoShot !== false) }))
          }
          onStartTimeout={handleStartTimeout}
          onAdjustTimeout={handleAdjustTimeout}
          onTogglePossession={handleTogglePossession}
          onStartBreak={handleStartBreak}
        />
      )}

      {/* Full Mode Quarter Selector */}
      {gameMode && !config.hasClock && (
        <QuarterSelector
          game={game}
          quarter={quarter}
          onSelectQuarter={handleSelectQuarter}
          onOtAction={handleOtAction}
        />
      )}

      {/* Court Recording Grid (Shown only after game start) */}
      {gameMode && (
        <section
          aria-label="코트 기록 영역"
          className="grid grid-cols-2 gap-2 sm:gap-2.5 items-start"
        >
          <div className={swapped ? 'order-2' : 'order-1'}>
            <TeamRosterPanel
              store={store}
              game={game}
              teamIndex={activePair[0]}
              quarter={quarter}
              selectedKey={selectedKey}
              quickStats={quickStats}
              gameMode={gameMode}
              compact={config.hasClock}
              hasPossession={game.poss === activePair[0]}
              onTogglePossession={handleTogglePossession}
              onSelectPlayer={setSelectedKey}
              onToggleInQuarter={handleToggleInQuarter}
              onToggleTeamColor={handleToggleTeamColor}
              onAddPlayer={handleAddTeamPlayer}
              onRemoveSelectedPlayer={handleRemoveSelectedPlayer}
            />
          </div>

          <div className={swapped ? 'order-1' : 'order-2'}>
            <TeamRosterPanel
              store={store}
              game={game}
              teamIndex={activePair[1]}
              quarter={quarter}
              selectedKey={selectedKey}
              quickStats={quickStats}
              gameMode={gameMode}
              compact={config.hasClock}
              hasPossession={game.poss === activePair[1]}
              onTogglePossession={handleTogglePossession}
              showRemoveButton
              onSelectPlayer={setSelectedKey}
              onToggleInQuarter={handleToggleInQuarter}
              onToggleTeamColor={handleToggleTeamColor}
              onAddPlayer={handleAddTeamPlayer}
              onRemoveSelectedPlayer={handleRemoveSelectedPlayer}
            />
          </div>
        </section>
      )}

      {/* Standalone Quarter Score Breakdown (Shown once records exist outside focused game mode) */}
      {config.hasClock && !gameMode && hasRecordedData && (
        <section
          aria-label="쿼터별 점수"
          className="bg-surface border border-line-subtle rounded-2xl p-3 flex flex-col gap-2"
        >
          <h3 className="text-sm font-bold text-ink">쿼터별 점수</h3>
          <QuarterScoreTable game={game} quarter={quarter} compact />
        </section>
      )}

      {/* Team Summary Box Score Table (Shown on pre-game screen once records exist, replacing Recent Log) */}
      {!gameMode && hasRecordedData && (
        <section aria-label="팀별 기록" className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between px-1">
            <h3 className="text-sm sm:text-base font-bold text-ink">팀별 기록</h3>
            <span className="text-[11px] text-ink-muted">팀 합계</span>
          </div>
          <div className="overflow-x-auto stat-scroll border border-line rounded-2xl bg-surface">
            <table className="w-full border-collapse text-center text-xs whitespace-nowrap tabular-nums">
              <thead>
                <tr className="bg-surface-inset text-ink-muted">
                  {teamStatHeaders.map((h) => (
                    <th
                      key={h}
                      className="border-b border-r border-line last:border-r-0 px-2 py-2 font-semibold"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {game.teams.map((_, t) => {
                  const row = computeTeamStatRow(game, t, mode);
                  const jersey = getTeamJerseyColor(game, t);
                  return (
                    <tr key={t} className="hover:bg-surface-elevated">
                      {row.map((val, colIdx) => {
                        const formatted =
                          typeof val === 'number'
                            ? [3, 6, 9].includes(colIdx)
                              ? `${Math.round(val * 100)}%`
                              : Number(val.toFixed(1))
                            : val;
                        return (
                          <td
                            key={colIdx}
                            className={`border-b border-r border-line-subtle last:border-r-0 px-2 py-2 ${
                              colIdx === 0
                                ? 'font-bold text-ink text-left'
                                : colIdx === row.length - 1
                                  ? 'font-extrabold text-accent'
                                  : 'text-ink-soft'
                            }`}
                          >
                            {colIdx === 0 ? (
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className={`w-2.5 h-2.5 rounded-full border border-[#888] shrink-0 ${
                                    jersey === 'b' ? 'bg-[#111]' : 'bg-white'
                                  }`}
                                />
                                {formatted}
                              </span>
                            ) : (
                              formatted
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Recent Log with Quarter Filter (Shown only during active game mode) */}
      {gameMode && (
      <section className="bg-surface border border-line-subtle rounded-2xl p-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-ink">최근 기록</h3>
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setLogQuarterFilter('all')}
              className={`min-h-[28px] px-2.5 rounded-full text-[11px] font-semibold border cursor-pointer ${
                logQuarterFilter === 'all'
                  ? 'bg-accent border-accent text-accent-ink'
                  : 'bg-surface-inset border-line text-ink-muted hover:text-ink'
              }`}
            >
              전체
            </button>
            {logQuarters.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setLogQuarterFilter(q)}
                className={`min-h-[28px] px-2 rounded-full text-[11px] font-semibold border font-mono cursor-pointer ${
                  logQuarterFilter === q
                    ? 'bg-accent border-accent text-accent-ink'
                    : 'bg-surface-inset border-line text-ink-muted hover:text-ink'
                }`}
              >
                {getQuarterShort(q)}
              </button>
            ))}
          </div>
        </div>

        {hasTeamAdjustments(game) && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-surface-inset border border-line-subtle text-[11px] sm:text-xs text-ink-soft tabular-nums">
            <span className="truncate">
              시계 조정:{' '}
              {game.teams
                .flatMap((_, t) => {
                  const s = getTeamScoreAdj(game, t);
                  const f = getTeamFoulAdjTotal(game, t);
                  const name = getTeamName(game, t);
                  const parts: string[] = [];
                  if (s !== 0) parts.push(`${name} 점수 ${s > 0 ? `+${s}` : s}`);
                  if (f !== 0) parts.push(`${name} 파울 ${f > 0 ? `+${f}` : f}`);
                  return parts;
                })
                .join(' · ')}
            </span>
            <button
              type="button"
              onClick={handleClearTeamAdjustments}
              className="text-accent hover:underline font-semibold shrink-0 cursor-pointer"
            >
              초기화
            </button>
          </div>
        )}

        {recentLogs.length === 0 ? (
          <p className="text-xs text-ink-muted py-1">
            {logQuarterFilter === 'all'
              ? '아직 기록이 없습니다.'
              : `${getQuarterLabel(logQuarterFilter)} 기록이 없습니다.`}
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            {recentLogs.map(({ e, idx }) => {
              const { teamIndex, name } = parsePlayerKey(e.p);
              const actionDef = config.actions.find((a) => a.key === e.k);
              const color = ACTION_COLORS[e.k] || '#475569';
              const isMiss = e.k.endsWith('x');
              return (
                <div
                  key={`${idx}-${e.p}-${e.k}`}
                  className="flex items-center gap-2 text-xs sm:text-sm py-1 border-b border-line-subtle last:border-b-0"
                >
                  <span className="text-ink-muted font-mono tabular-nums w-9 shrink-0">
                    {getQuarterShort(e.q)}
                  </span>
                  <span
                    style={{
                      backgroundColor: isMiss ? 'transparent' : color,
                      borderColor: isMiss ? '#dc2626' : color,
                    }}
                    className={`px-2 py-0.5 rounded-md border font-bold text-xs shrink-0 ${
                      isMiss ? 'text-[#dc2626] dark:text-[#fca5a5] border-dashed' : 'text-white'
                    }`}
                  >
                    {actionDef?.label || e.k}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailTarget({ teamIndex, name })}
                    className="flex-1 min-w-0 text-left truncate text-ink hover:text-accent cursor-pointer"
                  >
                    {getTeamName(game, teamIndex)} {name}
                  </button>
                  <button
                    type="button"
                    aria-label="기록 삭제"
                    onClick={() => handleDeleteLog(idx)}
                    className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-ink-muted hover:text-[#ef4444] hover:bg-[#dc2626]/10 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {filteredIndexedLogs.length > 3 && (
          <button
            type="button"
            onClick={() => setShowAllLogs((v) => !v)}
            className="self-start text-xs font-semibold text-accent hover:underline cursor-pointer"
          >
            {showAllLogs ? '접기' : `전체 보기 (${filteredIndexedLogs.length}건)`}
          </button>
        )}
      </section>
      )}

      {/* Box Score Tables (tap player row for detail modal, shown once records exist) */}
      {!gameMode && hasRecordedData && (
        <section className="flex flex-col gap-4 pb-4">
          {game.teams.map((ns, t) => (
            <div key={t} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between px-1">
                <h3 className="text-sm sm:text-base font-bold text-ink">{getTeamName(game, t)}</h3>
                <span className="text-[11px] text-ink-muted">선수를 누르면 상세 기록</span>
              </div>
              <div className="overflow-x-auto stat-scroll border border-line rounded-2xl bg-surface">
                <table className="w-full border-collapse text-center text-xs whitespace-nowrap tabular-nums">
                  <thead>
                    <tr className="bg-surface-inset text-ink-muted">
                      {config.headers.map((h) => (
                        <th
                          key={h}
                          className="border-b border-r border-line last:border-r-0 px-2 py-2 font-semibold"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {ns.length === 0 ? (
                      <tr>
                        <td colSpan={config.headers.length} className="py-5 text-ink-muted text-xs">
                          선수가 없습니다
                        </td>
                      </tr>
                    ) : (
                      ns.map((n) => {
                        const row = computePlayerStatRow(game, t, n, mode);
                        return (
                          <tr
                            key={n}
                            onClick={() => setDetailTarget({ teamIndex: t, name: n })}
                            className="hover:bg-surface-elevated cursor-pointer"
                          >
                            {row.map((val, colIdx) => {
                              const formatted =
                                typeof val === 'number'
                                  ? [5, 8, 11].includes(colIdx)
                                    ? `${Math.round(val * 100)}%`
                                    : Number(val.toFixed(1))
                                  : val;
                              return (
                                <td
                                  key={colIdx}
                                  className={`border-b border-r border-line-subtle last:border-r-0 px-2 py-2 ${
                                    colIdx === 0
                                      ? 'font-semibold text-accent text-left underline decoration-accent/30 underline-offset-2'
                                      : colIdx === row.length - 1
                                        ? 'font-bold text-ink'
                                        : 'text-ink-soft'
                                  }`}
                                >
                                  {formatted}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          <p className="text-xs text-ink-muted text-center pt-1">
            기록은 이 브라우저에 자동 저장됩니다. 경기가 끝나면 엑셀로 저장하거나 백업해 두세요.
          </p>
        </section>
      )}

      {/* Sticky Quick-Action Dock in Focused Game Mode (All Orientations) */}
      {gameMode && (
        <MobileActionDock
          mode={mode}
          selectedKey={selectedKey}
          canUndo={game.log.length > 0}
          onRecord={handleRecord}
          onUndo={handleUndo}
        />
      )}

      {/* Fullscreen Recording Screen */}
      <RecordFullscreenModal
        open={recordFullscreenOpen}
        mode={mode}
        store={store}
        game={game}
        quarter={quarter}
        hasClock={config.hasClock}
        running={running}
        swapped={swapped}
        selectedKey={selectedKey}
        quickStats={quickStats}
        canUndo={game.log.length > 0}
        lastToast={toastMsg}
        onSelectPlayer={setSelectedKey}
        onToggleInQuarter={handleToggleInQuarter}
        onRecord={handleRecord}
        onUndo={handleUndo}
        onClockAction={handleClockAction}
        onFlipCourt={() => updateCurrentGame((g) => ({ ...g, flip: !g.flip }))}
        onTogglePossession={handleTogglePossession}
        onDeleteLog={handleDeleteLog}
        onClose={() => setRecordFullscreenOpen(false)}
      />

      {/* Fullscreen Clock Controller */}
      {config.hasClock && (
        <ClockFullscreenModal
          open={clockFullscreenOpen}
          game={game}
          quarter={quarter}
          running={running}
          swapped={swapped}
          roomId={clockRoomId}
          syncBusy={clockSyncBusy}
          onStartShare={() => void handleStartClockShare()}
          onCopyShareLink={() => void handleCopyClockShareLink()}
          onStopShare={handleStopClockShare}
          onClockAction={handleClockAction}
          onAdjustScore={handleAdjustTeamScore}
          onAdjustFoul={handleAdjustTeamFoul}
          onStartBreak={handleStartBreak}
          onClose={() => setClockFullscreenOpen(false)}
        />
      )}

      {/* Modals */}
      <StatsModal
        open={statsOpen}
        games={store.games}
        mode={mode}
        onClose={() => setStatsOpen(false)}
        onCopyTSV={(tsv) => {
          void copyTextToClipboard(tsv);
          showToast('누적 통계를 복사했습니다. 스프레드시트 A1 셀에 붙여넣으세요');
        }}
      />
      <PlayerDetailModal
        detail={activePlayerDetail}
        position={activePlayerDetail ? getPosition(store, activePlayerDetail.name) : ''}
        hasFullStats={config.hasFullStats}
        onClose={() => setDetailTarget(null)}
      />
      <TimeoutModal
        open={Boolean(timeoutState)}
        teamName={timeoutState?.teamName || ''}
        initialSeconds={timeoutState?.seconds || 60}
        onClose={() => setTimeoutState(null)}
      />
      <BreakTimerModal
        state={breakState}
        onStartNextQuarter={(nextQ) => {
          setBreakState(null);
          handleSelectQuarter(nextQ);
          showToast(`${getQuarterLabel(nextQ)} 준비 완료`);
        }}
        onClose={() => setBreakState(null)}
      />
      <ImagePreviewModal dataUrl={previewImg} onClose={() => setPreviewImg(null)} />

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          className={`fixed left-1/2 -translate-x-1/2 z-50 bg-accent text-accent-ink px-5 py-3 rounded-2xl text-sm sm:text-base font-extrabold shadow-[0_8px_32px_rgba(14,165,255,0.4)] text-center pointer-events-none max-w-[90vw] ${
            gameMode ? 'bottom-24' : 'bottom-6'
          }`}
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
