import { useEffect, useState } from 'react';
import {
  Coffee,
  Copy,
  Maximize2,
  Minimize2,
  RotateCcw,
  Settings2,
  Share2,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { getQuarterLabel } from '../lib/constants';
import {
  computeTeamFouls,
  computeTeamTotal,
  formatGameClock,
  formatShotClock,
  getActivePair,
  getQuarterClock,
  getTeamName,
} from '../lib/stats';
import { loadMuted, saveMuted, setWakeLock } from '../lib/storage';
import type { Game } from '../types';
import { SevenSeg } from './SevenSeg';
import { TapAdjustButton } from './TapAdjustButton';

interface ClockFullscreenModalProps {
  open: boolean;
  game: Game;
  quarter: number;
  running: boolean;
  swapped: boolean;
  roomId: string | null;
  syncBusy: boolean;
  onStartShare: () => void;
  onCopyShareLink: () => void;
  onStopShare: () => void;
  onClockAction: (action: string) => void;
  onAdjustScore?: (teamIndex: number, delta: 1 | -1) => void;
  onAdjustFoul?: (teamIndex: number, delta: 1 | -1) => void;
  onStartBreak?: (type: 'quarter' | 'halftime') => void;
  onClose: () => void;
}

export function ClockFullscreenModal({
  open,
  game,
  quarter,
  running,
  swapped,
  roomId,
  syncBusy,
  onStartShare,
  onCopyShareLink,
  onStopShare,
  onClockAction,
  onAdjustScore,
  onAdjustFoul,
  onStartBreak,
  onClose,
}: ClockFullscreenModalProps) {
  const [muted, setMuted] = useState<boolean>(() => loadMuted());
  const [showAdjust, setShowAdjust] = useState<boolean>(false);

  useEffect(() => {
    if (!open) return;
    setMuted(loadMuted());
    void setWakeLock(true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  const pair = getActivePair(game, quarter);
  const leftIdx = swapped ? pair[1] : pair[0];
  const rightIdx = swapped ? pair[0] : pair[1];
  const leftScore = computeTeamTotal(game, leftIdx);
  const rightScore = computeTeamTotal(game, rightIdx);
  const leftFouls = computeTeamFouls(game, leftIdx, quarter);
  const rightFouls = computeTeamFouls(game, rightIdx, quarter);
  const ck = getQuarterClock(game, quarter);
  const gameClockStr = formatGameClock(ck.g);
  const shotClockStr = formatShotClock(ck.s);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    saveMuted(next);
  };

  const toggleBrowserFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Fullscreen API unavailable
    }
  };

  const handleClose = () => {
    try {
      if (document.fullscreenElement) void document.exitFullscreen?.();
    } catch {
      // Ignore
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="시계 화면"
      className="fixed inset-0 z-50 bg-[#050811] text-white flex flex-col justify-between gap-2 [@media(max-height:520px)]:gap-1.5 p-2 sm:p-3 [@media(max-height:520px)]:py-1.5 [@media(max-height:520px)]:px-2.5 select-none overflow-hidden"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 [@media(max-height:520px)]:py-0.5 rounded-full bg-[#0f172a] border border-[#24334a] text-[#38bdf8] text-xs sm:text-sm font-extrabold">
            {getQuarterLabel(quarter)}
          </span>
          {roomId ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onCopyShareLink}
                title="시계 공유 링크 복사"
                className="min-h-[34px] [@media(max-height:520px)]:min-h-[28px] px-2.5 rounded-full bg-[#16a34a]/20 hover:bg-[#16a34a]/30 border border-[#16a34a]/60 text-[#4ade80] text-xs font-bold font-mono flex items-center gap-1.5 cursor-pointer"
              >
                <Wifi className="w-3.5 h-3.5" />
                {roomId}
                <Copy className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={onStopShare}
                className="min-h-[34px] [@media(max-height:520px)]:min-h-[28px] px-2.5 rounded-full bg-[#11192b] hover:bg-[#1b2740] border border-[#24334a] text-[#94a3b8] hover:text-white text-[11px] font-semibold cursor-pointer"
              >
                종료
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onStartShare}
              disabled={syncBusy}
              className="min-h-[34px] [@media(max-height:520px)]:min-h-[28px] px-3 rounded-full bg-[#0ea5ff]/20 hover:bg-[#0ea5ff]/30 disabled:opacity-50 border border-[#0ea5ff]/70 text-[#38bdf8] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              {syncBusy ? '연결 중…' : '공유'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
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
            onClick={() => void toggleBrowserFullscreen()}
            aria-label="브라우저 전체화면 전환"
            className="min-h-[34px] [@media(max-height:520px)]:min-h-[28px] px-2.5 rounded-full bg-[#11192b] hover:bg-[#1b2740] border border-[#24334a] text-[#cbd5e1] text-xs font-semibold flex items-center cursor-pointer"
          >
            {typeof document !== 'undefined' && document.fullscreenElement ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={handleClose}
            aria-label="닫기"
            className="min-h-[34px] [@media(max-height:520px)]:min-h-[28px] px-3 rounded-full bg-[#11192b] hover:bg-[#1b2740] border border-[#24334a] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
            닫기
          </button>
        </div>
      </div>

      {/* Full-Viewport Arena Game Clock + Scores */}
      <div className="flex-1 min-h-0 w-full flex flex-col gap-2 sm:gap-3 [@media(max-height:520px)]:gap-1.5 overflow-hidden">
        {/* Giant Clocks (Two separate tappable areas: game clock & 24s shot clock) */}
        <div className="flex-[1.12] min-h-0 w-full flex flex-col sm:flex-row [@media(max-height:520px)]:flex-row items-stretch justify-center gap-2 sm:gap-4 [@media(max-height:520px)]:gap-2.5 overflow-hidden">
          <button
            type="button"
            onClick={() => onClockAction('run')}
            aria-label={running ? '경기 시간 정지' : '경기 시간 시작'}
            title="탭하여 시작/정지"
            className={`flex-[1.5] min-h-0 min-w-0 flex items-center justify-center rounded-2xl sm:rounded-3xl border-2 px-3 py-2 cursor-pointer transition-all active:scale-[0.985] overflow-hidden ${
              running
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
            onClick={() => onClockAction('run')}
            aria-label={running ? '24초 시계 정지' : '24초 시계 시작'}
            title="탭하여 시작/정지"
            className={`flex-1 min-h-0 min-w-0 flex items-center justify-center rounded-2xl sm:rounded-3xl border-2 px-3 py-2 cursor-pointer transition-all active:scale-[0.985] overflow-hidden ${
              running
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
              idx: leftIdx,
              score: leftScore,
              fouls: leftFouls,
              ledClass: 'led-cyan',
              cardBorder: 'border-[#38bdf8]/35',
              cardBg: 'from-[#091526] to-[#08101c]',
              accentDot: 'bg-[#38bdf8]',
              nameColor: 'text-[#e0f2fe]',
            },
            {
              idx: rightIdx,
              score: rightScore,
              fouls: rightFouls,
              ledClass: 'led-emerald',
              cardBorder: 'border-[#4ade80]/35',
              cardBg: 'from-[#091f17] to-[#081210]',
              accentDot: 'bg-[#4ade80]',
              nameColor: 'text-[#dcfce7]',
            },
          ].map((team) => {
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
                key={team.idx}
                className={`h-full min-h-0 min-w-0 flex flex-col sm:flex-row [@media(max-height:520px)]:flex-row items-center justify-evenly sm:justify-between [@media(max-height:520px)]:justify-between gap-2 sm:gap-4 [@media(max-height:520px)]:gap-3 bg-gradient-to-br ${team.cardBg} border-2 ${team.cardBorder} rounded-2xl sm:rounded-3xl px-3 sm:px-6 lg:px-9 py-2.5 sm:py-3 [@media(max-height:520px)]:py-1.5 [@media(max-height:520px)]:px-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] overflow-hidden`}
              >
                <div className="flex flex-col items-center sm:items-start [@media(max-height:520px)]:items-start justify-center gap-2 sm:gap-4 [@media(max-height:520px)]:gap-1.5 min-w-0 shrink-0 sm:shrink max-w-full sm:max-w-[44%]">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0 max-w-full">
                    <span className={`w-3 h-3 sm:w-4 sm:h-4 [@media(max-height:520px)]:w-2.5 [@media(max-height:520px)]:h-2.5 rounded-full shrink-0 ${team.accentDot}`} />
                    <span
                      className={`text-lg sm:text-3xl lg:text-4xl xl:text-5xl [@media(max-height:520px)]:text-xl font-black tracking-tight leading-tight ${team.nameColor} truncate`}
                    >
                      {getTeamName(game, team.idx)}
                    </span>
                  </div>
                  <TapAdjustButton
                    onAdjust={(delta) => onAdjustFoul?.(team.idx, delta)}
                    ariaLabel={`${getTeamName(game, team.idx)} 팀 파울 ${team.fouls}, 탭 +1, 두 손가락 탭 −1`}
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
                  onAdjust={(delta) => onAdjustScore?.(team.idx, delta)}
                  ariaLabel={`${getTeamName(game, team.idx)} 점수 ${team.score}, 탭 +1, 두 손가락 탭 −1`}
                  className={`${team.ledClass} flex-1 min-w-0 h-auto sm:h-full [@media(max-height:520px)]:h-full w-full sm:w-auto flex items-center justify-center sm:justify-end [@media(max-height:520px)]:justify-end rounded-2xl border border-transparent hover:border-white/15 px-1 sm:px-2 overflow-hidden`}
                >
                  <SevenSeg
                    value={String(team.score).padStart(2, '0')}
                    label={`${getTeamName(game, team.idx)} 점수 ${team.score}`}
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
                onClick={() => onClockAction(item.k)}
                className="min-h-[32px] px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[#e8eef9] text-xs font-semibold tabular-nums cursor-pointer transition-colors"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onClockAction('rs')}
              className="min-h-[32px] px-3 rounded-xl bg-[#38bdf8]/12 hover:bg-[#38bdf8]/20 border border-[#38bdf8]/35 text-[#7dd3fc] text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              리셋
            </button>
            {onStartBreak && (
              <>
                <button
                  type="button"
                  onClick={() => onStartBreak('quarter')}
                  className="min-h-[32px] px-2.5 rounded-xl bg-[#0ea5ff]/15 hover:bg-[#0ea5ff]/25 border border-[#38bdf8]/40 text-[#7dd3fc] text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Coffee className="w-3.5 h-3.5" />
                  휴식 2분
                </button>
                <button
                  type="button"
                  onClick={() => onStartBreak('halftime')}
                  className="min-h-[32px] px-2.5 rounded-xl bg-[#f59e0b]/15 hover:bg-[#f59e0b]/25 border border-[#f59e0b]/45 text-[#fde68a] text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Coffee className="w-3.5 h-3.5" />
                  하프 15분
                </button>
              </>
            )}
          </div>
        )}

        <div className="rounded-[22px] bg-[#0c1322]/90 backdrop-blur-md border border-white/10 p-1.5 [@media(max-height:520px)]:p-1 shadow-[0_12px_40px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div className="grid grid-cols-[1fr_1fr_auto] gap-1.5">
            <button
              type="button"
              onClick={() => onClockAction('14')}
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
              onClick={() => onClockAction('24')}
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
