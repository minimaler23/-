import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Maximize2,
  Minimize2,
  RotateCcw,
  Settings2,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  getQuarterLabel,
  MAX_GAME_LEN_MS,
  SHOT_CLOCK_14_MS,
  SHOT_CLOCK_24_MS,
} from '../lib/constants';
import {
  computeLiveClocks,
  subscribeClockRoom,
  updateClockRoom,
} from '../lib/clockSync';
import { formatGameClock, formatShotClock } from '../lib/stats';
import {
  ensureAudioContext,
  loadMuted,
  playBuzzer,
  saveMuted,
  setWakeLock,
} from '../lib/storage';
import type { ClockRoomState } from '../types';
import { SevenSeg } from './SevenSeg';
import { TapAdjustButton } from './TapAdjustButton';

interface RemoteClockViewProps {
  roomId: string;
  onExit: () => void;
}

export function RemoteClockView({ roomId, onExit }: RemoteClockViewProps) {
  const [room, setRoom] = useState<ClockRoomState | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => loadMuted());
  const [showAdjust, setShowAdjust] = useState<boolean>(false);

  const lastBuzzerSeqRef = useRef<number | null>(null);
  const autoStoppedRef = useRef<number>(0);

  useEffect(() => {
    void setWakeLock(true);
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      void setWakeLock(false);
    };
  }, []);

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    setErrorMsg(null);
    const unsub = subscribeClockRoom(
      roomId,
      (data) => {
        setLoading(false);
        if (!data) {
          setRoom(null);
          setNotFound(true);
          return;
        }
        setNotFound(false);
        setErrorMsg(null);
        setRoom(data);
        setNowMs(Date.now());

        if (lastBuzzerSeqRef.current === null) {
          lastBuzzerSeqRef.current = data.buzzerSeq;
        } else if (data.buzzerSeq > lastBuzzerSeqRef.current) {
          lastBuzzerSeqRef.current = data.buzzerSeq;
          playBuzzer();
        }
      },
      () => {
        setLoading(false);
        setErrorMsg('시계 방에 연결하지 못했습니다. 네트워크를 확인하세요.');
      }
    );
    return () => unsub();
  }, [roomId]);

  useEffect(() => {
    if (!room?.running) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      const { g, s } = computeLiveClocks(room, t);
      if ((g === 0 || s === 0) && autoStoppedRef.current !== room.updatedAtMs) {
        autoStoppedRef.current = room.updatedAtMs;
        playBuzzer();
        void updateClockRoom(roomId, {
          gameClockMs: g,
          shotClockMs: s,
          running: false,
          updatedAtMs: t,
        });
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [room, roomId]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    saveMuted(next);
  };

  const handleAction = async (action: string) => {
    if (!room) return;
    ensureAudioContext();
    const t = Date.now();
    const live = computeLiveClocks(room, t);

    try {
      if (action === 'run') {
        const nextRun = !room.running && live.g > 0;
        const nextShot = nextRun && live.s <= 0 ? SHOT_CLOCK_24_MS : live.s;
        await updateClockRoom(roomId, {
          gameClockMs: live.g,
          shotClockMs: nextShot,
          running: nextRun,
          updatedAtMs: t,
        });
        return;
      }
      if (action === 'rs') {
        await updateClockRoom(roomId, {
          gameClockMs: room.defaultLenMs,
          shotClockMs: SHOT_CLOCK_24_MS,
          running: false,
          updatedAtMs: t,
        });
        return;
      }
      if (action === '24' || action === '14') {
        await updateClockRoom(roomId, {
          gameClockMs: live.g,
          shotClockMs: action === '24' ? SHOT_CLOCK_24_MS : SHOT_CLOCK_14_MS,
          running: room.running,
          updatedAtMs: t,
        });
        return;
      }
      const target = action[0] as 'g' | 's';
      const deltaMs = Number(action.slice(1)) * 1000;
      if (target === 'g') {
        await updateClockRoom(roomId, {
          gameClockMs: Math.max(0, Math.min(MAX_GAME_LEN_MS, live.g + deltaMs)),
          shotClockMs: live.s,
          running: room.running,
          updatedAtMs: t,
        });
      } else {
        await updateClockRoom(roomId, {
          gameClockMs: live.g,
          shotClockMs: Math.max(0, Math.min(SHOT_CLOCK_24_MS, live.s + deltaMs)),
          running: room.running,
          updatedAtMs: t,
        });
      }
    } catch {
      setErrorMsg('시계 제어에 실패했습니다. 다시 시도해 주세요.');
    }
  };

  const handleAdjustTeam = async (
    slot: 'A' | 'B',
    field: 'score' | 'foul',
    delta: 1 | -1
  ) => {
    if (!room) return;
    const t = Date.now();
    try {
      if (field === 'score') {
        const key = slot === 'A' ? 'teamAScore' : 'teamBScore';
        const nextVal = Math.max(0, Math.min(999, room[key] + delta));
        if (nextVal === room[key]) return;
        await updateClockRoom(roomId, { [key]: nextVal, updatedAtMs: t });
      } else {
        const key = slot === 'A' ? 'teamAFouls' : 'teamBFouls';
        const nextVal = Math.max(0, Math.min(99, room[key] + delta));
        if (nextVal === room[key]) return;
        await updateClockRoom(roomId, { [key]: nextVal, updatedAtMs: t });
      }
    } catch {
      setErrorMsg('점수·파울 변경에 실패했습니다. 다시 시도해 주세요.');
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore
    }
  };

  const handleExit = () => {
    try {
      if (document.fullscreenElement) void document.exitFullscreen?.();
    } catch {
      // Ignore
    }
    onExit();
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-[#050811] text-white flex flex-col items-center justify-center gap-3 p-4">
        <div className="w-8 h-8 border-2 border-[#0ea5ff] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-[#94a3b8]">시계 방({roomId})에 연결 중…</p>
      </div>
    );
  }

  if (notFound || !room) {
    return (
      <div className="fixed inset-0 bg-[#050811] text-white flex flex-col items-center justify-center gap-4 p-6 text-center">
        <WifiOff className="w-10 h-10 text-[#ef4444]" />
        <div>
          <h1 className="text-xl font-bold mb-1">시계 방을 찾을 수 없습니다</h1>
          <p className="text-sm text-[#94a3b8]">
            코드 <b>{roomId}</b>가 올바른지, 기록자가 실시간 시계를 켰는지 확인해 주세요.
          </p>
          {errorMsg && <p className="text-xs text-[#fca5a5] mt-2">{errorMsg}</p>}
        </div>
        <button
          type="button"
          onClick={handleExit}
          className="min-h-[44px] px-5 rounded-xl bg-[#0ea5ff] text-[#04111f] font-bold text-sm cursor-pointer"
        >
          처음으로 돌아가기
        </button>
      </div>
    );
  }

  const live = computeLiveClocks(room, nowMs);
  const gameClockStr = formatGameClock(live.g);
  const shotClockStr = formatShotClock(live.s);

  const leftTeam = room.swapped
    ? { slot: 'B' as const, name: room.teamBName, score: room.teamBScore, fouls: room.teamBFouls }
    : { slot: 'A' as const, name: room.teamAName, score: room.teamAScore, fouls: room.teamAFouls };
  const rightTeam = room.swapped
    ? { slot: 'A' as const, name: room.teamAName, score: room.teamAScore, fouls: room.teamAFouls }
    : { slot: 'B' as const, name: room.teamBName, score: room.teamBScore, fouls: room.teamBFouls };

  return (
    <div className="fixed inset-0 bg-[#050811] text-white flex flex-col justify-between gap-2 [@media(max-height:520px)]:gap-1.5 p-2 sm:p-3 [@media(max-height:520px)]:py-1.5 [@media(max-height:520px)]:px-2.5 select-none overflow-hidden">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExit}
            aria-label="나가기"
            className="min-h-[34px] [@media(max-height:520px)]:min-h-[28px] px-3 rounded-full bg-[#11192b] hover:bg-[#1b2740] border border-[#24334a] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            나가기
          </button>
          <span className="px-3 py-1 [@media(max-height:520px)]:py-0.5 rounded-full bg-[#0f172a] border border-[#24334a] text-[#38bdf8] text-xs sm:text-sm font-extrabold">
            {getQuarterLabel(room.quarter)}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 [@media(max-height:520px)]:py-0.5 rounded-full bg-[#16a34a]/18 border border-[#16a34a]/60 text-[#4ade80] text-xs font-bold font-mono">
            <Wifi className="w-3.5 h-3.5" />
            {roomId}
          </span>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? '소리 켜기' : '음소거'}
            title={muted ? '소리 켜기' : '음소거'}
            className={`min-h-[34px] [@media(max-height:520px)]:min-h-[28px] px-3 rounded-full border text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              muted
                ? 'bg-[#dc2626]/20 border-[#dc2626]/70 text-[#fca5a5]'
                : 'bg-[#11192b] hover:bg-[#1b2740] border-[#24334a] text-[#4ade80]'
            }`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span className="hidden sm:inline">{muted ? '음소거' : '소리'}</span>
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label="전체화면 전환"
            className="min-h-[34px] [@media(max-height:520px)]:min-h-[28px] px-2.5 rounded-full bg-[#11192b] hover:bg-[#1b2740] border border-[#24334a] text-[#cbd5e1] text-xs font-semibold flex items-center cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Full-Viewport Arena Game Clock + Scores */}
      <div className="flex-1 min-h-0 w-full flex flex-col gap-2 sm:gap-3 [@media(max-height:520px)]:gap-1.5 overflow-hidden">
        {errorMsg && (
          <div className="px-3 py-1 rounded-lg bg-[#dc2626]/20 border border-[#dc2626]/50 text-[#fca5a5] text-xs self-center shrink-0">
            {errorMsg}
          </div>
        )}

        {/* Giant Clocks (Two separate tappable areas: game clock & 24s shot clock) */}
        <div className="flex-[1.12] min-h-0 w-full flex flex-col sm:flex-row [@media(max-height:520px)]:flex-row items-stretch justify-center gap-2 sm:gap-4 [@media(max-height:520px)]:gap-2.5 overflow-hidden">
          <button
            type="button"
            onClick={() => void handleAction('run')}
            aria-label={room.running ? '경기 시간 정지' : '경기 시간 시작'}
            title="탭하여 시작/정지"
            className={`flex-[1.5] min-h-0 min-w-0 flex items-center justify-center rounded-2xl sm:rounded-3xl border-2 px-3 py-2 cursor-pointer transition-all active:scale-[0.985] overflow-hidden ${
              room.running
                ? 'bg-gradient-to-br from-[#1f0d12] to-[#0a080c] border-[#ef4444]/55 shadow-[0_0_24px_rgba(239,68,68,0.22)]'
                : 'bg-gradient-to-br from-[#111622] to-[#080b12] border-white/12 hover:border-[#ef4444]/40'
            }`}
          >
            <div className="led-red w-full h-full flex items-center justify-center min-w-0">
              <SevenSeg
                value={gameClockStr}
                label={`경기 시간 ${gameClockStr}`}
                className="h-[min(21vh,31vw)] sm:h-[min(40vh,24vw)] [@media(max-height:520px)]:h-[min(39vh,23vw)] max-h-full"
              />
            </div>
          </button>

          <button
            type="button"
            onClick={() => void handleAction('run')}
            aria-label={room.running ? '24초 시계 정지' : '24초 시계 시작'}
            title="탭하여 시작/정지"
            className={`flex-1 min-h-0 min-w-0 flex items-center justify-center rounded-2xl sm:rounded-3xl border-2 px-3 py-2 cursor-pointer transition-all active:scale-[0.985] overflow-hidden ${
              room.running
                ? 'bg-gradient-to-br from-[#21180a] to-[#0b0907] border-[#f59e0b]/60 shadow-[0_0_24px_rgba(245,158,11,0.22)]'
                : 'bg-gradient-to-br from-[#14131c] to-[#080b12] border-[#f59e0b]/25 hover:border-[#f59e0b]/50'
            }`}
          >
            <div className="led-amber w-full h-full flex items-center justify-center">
              <SevenSeg
                value={shotClockStr}
                label={`샷클락 ${shotClockStr}초`}
                className="h-[min(21vh,44vw)] sm:h-[min(32vh,19vw)] [@media(max-height:520px)]:h-[min(32vh,18vw)] max-h-full"
              />
            </div>
          </button>
        </div>

        {/* Full-Width Giant Team Score Cards */}
        <div className="flex-1 min-h-0 w-full grid grid-cols-2 gap-2 sm:gap-4 [@media(max-height:520px)]:gap-2.5 overflow-hidden">
          {[
            {
              ...leftTeam,
              ledClass: 'led-cyan',
              cardBorder: 'border-[#38bdf8]/35',
              cardBg: 'from-[#091526] to-[#08101c]',
              accentDot: 'bg-[#38bdf8]',
              nameColor: 'text-[#e0f2fe]',
            },
            {
              ...rightTeam,
              ledClass: 'led-emerald',
              cardBorder: 'border-[#4ade80]/35',
              cardBg: 'from-[#091f17] to-[#081210]',
              accentDot: 'bg-[#4ade80]',
              nameColor: 'text-[#dcfce7]',
            },
          ].map((team, idx) => {
            const foulTone =
              team.fouls >= 5
                ? 'bg-[#ef4444]/22 border-[#ef4444]/75 text-[#fca5a5]'
                : team.fouls === 4
                  ? 'bg-[#f59e0b]/22 border-[#f59e0b]/70 text-[#fde68a]'
                  : 'bg-[#0f172a]/90 border-white/15 text-[#e2e8f0]';
            const foulNumColor =
              team.fouls >= 5
                ? 'text-[#f87171]'
                : team.fouls === 4
                  ? 'text-[#fbbf24]'
                  : 'text-[#fde047]';

            return (
              <div
                key={idx}
                className={`h-full min-h-0 min-w-0 flex flex-col sm:flex-row [@media(max-height:520px)]:flex-row items-center justify-evenly sm:justify-between [@media(max-height:520px)]:justify-between gap-2 sm:gap-4 [@media(max-height:520px)]:gap-3 bg-gradient-to-br ${team.cardBg} border-2 ${team.cardBorder} rounded-2xl sm:rounded-3xl px-3 sm:px-6 lg:px-9 py-2.5 sm:py-3 [@media(max-height:520px)]:py-1.5 [@media(max-height:520px)]:px-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] overflow-hidden`}
              >
                <div className="flex flex-col items-center sm:items-start [@media(max-height:520px)]:items-start justify-center gap-2 sm:gap-4 [@media(max-height:520px)]:gap-1.5 min-w-0 shrink-0 sm:shrink max-w-full sm:max-w-[44%]">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0 max-w-full">
                    <span className={`w-3 h-3 sm:w-4 sm:h-4 [@media(max-height:520px)]:w-2.5 [@media(max-height:520px)]:h-2.5 rounded-full shrink-0 ${team.accentDot}`} />
                    <span
                      className={`text-lg sm:text-3xl lg:text-4xl xl:text-5xl [@media(max-height:520px)]:text-xl font-black tracking-tight leading-tight ${team.nameColor} truncate`}
                    >
                      {team.name}
                    </span>
                  </div>
                  <TapAdjustButton
                    onAdjust={(delta) => void handleAdjustTeam(team.slot, 'foul', delta)}
                    ariaLabel={`${team.name} 팀 파울 ${team.fouls}, 탭 +1, 두 손가락 탭 −1`}
                    className={`inline-flex items-baseline gap-2 sm:gap-3 px-3 sm:px-5 [@media(max-height:520px)]:px-3 py-1 sm:py-2 [@media(max-height:520px)]:py-1 rounded-2xl border-2 ${foulTone} tabular-nums shadow-sm hover:brightness-110`}
                  >
                    <span className="text-xs sm:text-xl lg:text-2xl [@media(max-height:520px)]:text-sm font-extrabold opacity-95 whitespace-nowrap">
                      팀 파울
                    </span>
                    <b
                      className={`text-4xl sm:text-5xl lg:text-7xl [@media(max-height:520px)]:text-3xl font-black leading-none ${foulNumColor}`}
                    >
                      {team.fouls}
                    </b>
                  </TapAdjustButton>
                </div>
                <TapAdjustButton
                  onAdjust={(delta) => void handleAdjustTeam(team.slot, 'score', delta)}
                  ariaLabel={`${team.name} 점수 ${team.score}, 탭 +1, 두 손가락 탭 −1`}
                  className={`${team.ledClass} flex-1 min-w-0 h-auto sm:h-full [@media(max-height:520px)]:h-full w-full sm:w-auto flex items-center justify-center sm:justify-end [@media(max-height:520px)]:justify-end rounded-2xl border border-transparent hover:border-white/15 px-1 sm:px-2 overflow-hidden`}
                >
                  <SevenSeg
                    value={String(team.score).padStart(2, '0')}
                    label={`${team.name} 점수 ${team.score}`}
                    className="h-[min(18vh,30vw)] sm:h-[min(34vh,21vw)] [@media(max-height:520px)]:h-[min(30vh,22vw)] max-h-full"
                  />
                </TapAdjustButton>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sleek Bottom Control Dock */}
      <div className="flex flex-col gap-1.5 shrink-0 max-w-xl w-full mx-auto">
        <p className="text-[10px] sm:text-[11px] text-[#94a3b8]/70 text-center leading-none pointer-events-none">
          점수·파울: 탭 +1 · 두 손가락 탭 −1
        </p>
        {showAdjust && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-2 rounded-2xl bg-[#0c1322]/90 backdrop-blur-md border border-white/10">
            {[
              { k: 'g60', label: '분 +1' },
              { k: 'g-60', label: '분 −1' },
              { k: 'g1', label: '초 +1' },
              { k: 'g-1', label: '초 −1' },
              { k: 's1', label: '24초 +1' },
              { k: 's-1', label: '24초 −1' },
            ].map((item) => (
              <button
                key={item.k}
                type="button"
                onClick={() => void handleAction(item.k)}
                className="min-h-[32px] px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[#e8eef9] text-xs font-semibold tabular-nums cursor-pointer transition-colors"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => void handleAction('rs')}
              className="min-h-[32px] px-3 rounded-xl bg-[#38bdf8]/12 hover:bg-[#38bdf8]/20 border border-[#38bdf8]/35 text-[#7dd3fc] text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              리셋
            </button>
          </div>
        )}

        <div className="rounded-[22px] bg-[#0c1322]/90 backdrop-blur-md border border-white/10 p-1.5 [@media(max-height:520px)]:p-1 shadow-[0_12px_40px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div className="grid grid-cols-[1fr_1fr_auto] gap-1.5">
            <button
              type="button"
              onClick={() => void handleAction('14')}
              className="min-h-[54px] sm:min-h-[60px] [@media(max-height:520px)]:min-h-[44px] rounded-2xl bg-gradient-to-b from-[#1f1e2e] to-[#131726] hover:from-[#2b293f] hover:to-[#191d30] border border-[#f59e0b]/35 flex items-center justify-center tabular-nums cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-all active:scale-[0.98]"
            >
              <span className="inline-flex items-baseline gap-0.5">
                <span className="font-display text-2xl sm:text-3xl [@media(max-height:520px)]:text-xl font-bold leading-none tracking-tight text-[#fbbf24]">
                  14
                </span>
                <span className="text-xs sm:text-sm font-semibold text-[#94a3b8]">초</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => void handleAction('24')}
              className="min-h-[54px] sm:min-h-[60px] [@media(max-height:520px)]:min-h-[44px] rounded-2xl bg-gradient-to-b from-[#162238] to-[#0f192b] hover:from-[#1d2e4a] hover:to-[#132036] border border-[#38bdf8]/35 flex items-center justify-center tabular-nums cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-all active:scale-[0.98]"
            >
              <span className="inline-flex items-baseline gap-0.5">
                <span className="font-display text-2xl sm:text-3xl [@media(max-height:520px)]:text-xl font-bold leading-none tracking-tight text-[#38bdf8]">
                  24
                </span>
                <span className="text-xs sm:text-sm font-semibold text-[#94a3b8]">초</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowAdjust((v) => !v)}
              aria-expanded={showAdjust}
              aria-label="시간 조정"
              title="시간 조정"
              className={`min-h-[54px] sm:min-h-[60px] [@media(max-height:520px)]:min-h-[44px] w-[50px] sm:w-[56px] rounded-2xl border flex items-center justify-center cursor-pointer transition-all active:scale-[0.98] ${
                showAdjust
                  ? 'bg-[#38bdf8]/15 border-[#38bdf8]/50 text-[#38bdf8]'
                  : 'bg-transparent hover:bg-white/6 border-white/10 text-[#94a3b8] hover:text-white'
              }`}
            >
              <Settings2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
