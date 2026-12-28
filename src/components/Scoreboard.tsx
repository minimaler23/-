import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  Timer,
  Volume2,
} from 'lucide-react';
import { getQuarterLabel, getQuarterList, getQuarterShort } from '../lib/constants';
import {
  computeQuarterPoints,
  computeTeamFouls,
  computeTeamTotal,
  formatGameClock,
  formatShotClock,
  getActivePair,
  getQuarterClock,
  getTeamName,
  getTeamTimeouts,
  isTeamInQuarter,
  isThreeTeamMode,
} from '../lib/stats';
import type { Game } from '../types';
import { SevenSeg } from './SevenSeg';

interface ScoreboardProps {
  game: Game;
  quarter: number;
  hasClock: boolean;
  gameMode: boolean;
  running: boolean;
  showAdj: boolean;
  swapped: boolean;
  autoShot: boolean;
  onSelectQuarter: (q: number) => void;
  onOtAction: (action: 'add' | 'del') => void;
  onTeamNameChange: (teamIndex: number, name: string) => void;
  onFlipCourt: () => void;
  onClockAction: (action: string) => void;
  onToggleAdj: () => void;
  onToggleAutoShot: () => void;
  onStartTimeout: (teamIndex: number, seconds: 60 | 30) => void;
  onAdjustTimeout: (teamIndex: number, delta: number) => void;
}

export function QuarterScoreTable({
  game,
  quarter,
  compact = false,
  onDarkSurface = false,
}: {
  game: Game;
  quarter: number;
  compact?: boolean;
  onDarkSurface?: boolean;
}) {
  const ts = isThreeTeamMode(game) ? [0, 1, 2] : [0, 1];
  const qList = getQuarterList(game.ot || 0);

  const borderCls = onDarkSurface ? 'border-[#24334a]' : 'border-line';
  const headBg = onDarkSurface ? 'bg-[#0b111d] text-[#8fa0b8]' : 'bg-surface-inset text-ink-muted';
  const rowBg = onDarkSurface ? 'bg-[#0f1624] text-[#e8eef9]' : 'bg-surface text-ink';
  const cellText = onDarkSurface ? 'text-[#cbd5e1]' : 'text-ink-soft';
  const curCell = onDarkSurface ? 'bg-[#0ea5ff]/20 text-[#e8eef9] font-bold' : 'bg-accent/15 text-ink font-bold';
  const totalCls = onDarkSurface ? 'text-[#e8eef9] bg-[#0b111d]' : 'text-ink bg-surface-inset';

  return (
    <div className="overflow-x-auto stat-scroll w-full">
      <table
        className={`w-full border-collapse text-center tabular-nums whitespace-nowrap ${
          compact ? 'text-xs' : 'text-xs sm:text-sm'
        }`}
      >
        <thead>
          <tr>
            <th className={`border ${borderCls} px-2 py-1 font-medium ${headBg}`}>팀</th>
            {qList.map((q) => (
              <th
                key={q}
                className={`border ${borderCls} px-2 py-1 font-semibold ${
                  q === quarter ? 'bg-[#0ea5ff] text-[#04111f]' : headBg
                }`}
              >
                {getQuarterShort(q)}
              </th>
            ))}
            <th className={`border ${borderCls} px-2 py-1 font-bold text-[#0ea5ff] ${onDarkSurface ? 'bg-[#0b111d]' : 'bg-surface-inset'}`}>
              합계
            </th>
          </tr>
        </thead>
        <tbody>
          {ts.map((t) => (
            <tr key={t}>
              <th className={`border ${borderCls} px-2 py-1 font-semibold max-w-[96px] truncate ${rowBg}`}>
                {getTeamName(game, t)}
              </th>
              {qList.map((q) => (
                <td
                  key={q}
                  className={`border ${borderCls} px-2 py-1 ${q === quarter ? curCell : cellText}`}
                >
                  {isTeamInQuarter(game, t, q) ? computeQuarterPoints(game, t, q) : '-'}
                </td>
              ))}
              <td className={`border ${borderCls} px-2 py-1 font-bold ${totalCls}`}>
                {computeTeamTotal(game, t)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function QuarterSelector({
  game,
  quarter,
  compact = false,
  onDarkSurface = false,
  onSelectQuarter,
  onOtAction,
}: {
  game: Game;
  quarter: number;
  compact?: boolean;
  onDarkSurface?: boolean;
  onSelectQuarter: (q: number) => void;
  onOtAction: (action: 'add' | 'del') => void;
}) {
  const ot = game.ot || 0;
  const qList = getQuarterList(ot);
  const canDelOt = ot > 0 && quarter === 4 + ot && !game.log.some((e) => e.q === quarter);

  const inactiveCls = onDarkSurface
    ? 'bg-[#0f1624] border-[#24334a] text-[#e8eef9] hover:border-[#3b5274]'
    : 'bg-surface border-line text-ink hover:border-accent/60';

  return (
    <div className={`flex flex-wrap items-center justify-center ${compact ? 'gap-1' : 'gap-1.5'}`}>
      {qList.map((q) => {
        const active = q === quarter;
        return (
          <button
            key={q}
            type="button"
            onClick={() => onSelectQuarter(q)}
            className={`whitespace-nowrap shrink-0 rounded-full border transition-all font-semibold cursor-pointer ${
              compact ? 'min-h-[28px] px-2.5 py-0.5 text-[11px]' : 'min-h-[44px] px-4 py-1.5 text-sm'
            } ${
              active
                ? 'bg-accent border-accent text-accent-ink shadow-[0_0_12px_rgba(14,165,255,0.28)]'
                : inactiveCls
            }`}
          >
            {compact ? getQuarterShort(q) : getQuarterLabel(q)}
          </button>
        );
      })}
      {ot < 3 && (
        <button
          type="button"
          onClick={() => onOtAction('add')}
          className={`whitespace-nowrap shrink-0 rounded-full border cursor-pointer ${inactiveCls} ${
            compact ? 'min-h-[28px] px-2 py-0.5 text-[11px]' : 'min-h-[44px] px-3.5 py-1.5 text-sm'
          }`}
        >
          ＋연장
        </button>
      )}
      {canDelOt && (
        <button
          type="button"
          onClick={() => onOtAction('del')}
          className={`whitespace-nowrap shrink-0 rounded-full border border-[#dc2626]/60 bg-[#dc2626]/15 hover:bg-[#dc2626]/25 text-[#ef4444] cursor-pointer ${
            compact ? 'min-h-[28px] px-2 py-0.5 text-[11px]' : 'min-h-[44px] px-3.5 py-1.5 text-sm'
          }`}
        >
          삭제
        </button>
      )}
    </div>
  );
}

export function Scoreboard({
  game,
  quarter,
  hasClock,
  gameMode,
  running,
  showAdj,
  swapped,
  autoShot,
  onSelectQuarter,
  onOtAction,
  onTeamNameChange,
  onFlipCourt,
  onClockAction,
  onToggleAdj,
  onToggleAutoShot,
  onStartTimeout,
  onAdjustTimeout,
}: ScoreboardProps) {
  const pair = getActivePair(game, quarter);
  const ck = getQuarterClock(game, quarter);
  const gameClockStr = formatGameClock(ck.g);
  const shotClockStr = formatShotClock(ck.s);

  const scoreA = computeTeamTotal(game, pair[0]);
  const scoreB = computeTeamTotal(game, pair[1]);
  const prevScoresRef = useRef<{ a: number; b: number; pairKey: string }>({
    a: scoreA,
    b: scoreB,
    pairKey: `${pair[0]}-${pair[1]}`,
  });
  const [flashSlot, setFlashSlot] = useState<0 | 1 | null>(null);

  useEffect(() => {
    const pairKey = `${pair[0]}-${pair[1]}`;
    const prev = prevScoresRef.current;
    if (prev.pairKey === pairKey) {
      if (scoreA > prev.a) setFlashSlot(0);
      else if (scoreB > prev.b) setFlashSlot(1);
    }
    prevScoresRef.current = { a: scoreA, b: scoreB, pairKey };
  }, [scoreA, scoreB, pair]);

  useEffect(() => {
    if (flashSlot === null) return;
    const id = window.setTimeout(() => setFlashSlot(null), 460);
    return () => window.clearTimeout(id);
  }, [flashSlot]);

  const renderTeamSide = (slot: 0 | 1) => {
    const teamIdx = pair[slot];
    const total = slot === 0 ? scoreA : scoreB;
    const fouls = computeTeamFouls(game, teamIdx, quarter);
    const timeouts = getTeamTimeouts(game, teamIdx);
    const isFlashing = flashSlot === slot;
    const bonusText =
      fouls >= 5 ? '상대 자유투' : fouls === 4 ? '다음 파울 자유투' : '';
    const letter = 'ABC'[teamIdx] || String(teamIdx + 1);

    return (
      <div
        className={`flex flex-col items-center gap-1 min-w-0 ${
          hasClock
            ? slot === 0
              ? swapped
                ? 'order-3 md:order-3'
                : 'order-2 md:order-1'
              : swapped
                ? 'order-2 md:order-1'
                : 'order-3 md:order-3'
            : slot === 0
              ? swapped
                ? 'order-2 md:order-3'
                : 'order-1'
              : swapped
                ? 'order-1'
                : 'order-2 md:order-3'
        }`}
      >
        <input
          type="text"
          maxLength={12}
          defaultValue={game.tn?.[teamIdx] || ''}
          key={`${teamIdx}-${game.tn?.[teamIdx] || ''}`}
          placeholder={`${letter}팀 (팀명 입력)`}
          aria-label={`${letter}팀 이름`}
          onBlur={(e) => {
            const next = e.target.value.trim();
            if (next !== (game.tn?.[teamIdx] || '')) {
              onTeamNameChange(teamIdx, next);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          }}
          className={`w-full min-w-0 bg-[#0b111d]/80 border border-dashed border-[#334663] focus:border-[#0ea5ff] rounded-lg text-center font-bold text-[#e8eef9] outline-none ${
            hasClock ? 'text-sm sm:text-base px-2 py-1' : 'text-sm sm:text-base px-2 py-1.5'
          }`}
        />

        <div className={`led-red flex items-center justify-center w-full py-1 ${isFlashing ? 'score-flash' : ''}`}>
          <SevenSeg
            value={String(total).padStart(2, '0')}
            label={`${getTeamName(game, teamIdx)} 점수 ${total}`}
            className={
              hasClock
                ? gameMode
                  ? 'h-14 sm:h-16 md:h-[74px] lg:h-[86px]'
                  : 'h-14 sm:h-[68px] md:h-[80px] lg:h-[92px]'
                : gameMode
                  ? 'h-14 sm:h-[68px] md:h-20'
                  : 'h-16 sm:h-[76px] md:h-[92px]'
            }
          />
        </div>

        <div className="flex flex-col items-center w-full">
          <div className="flex items-end justify-center gap-3 w-full">
            <div className="flex flex-col items-center">
              <span className="text-[11px] text-[#8fa0b8] tracking-wide">파울</span>
              <div className={`mt-0.5 ${fouls >= 5 ? 'led-red' : 'led-amber'}`}>
                <SevenSeg
                  value={String(fouls)}
                  label={`${getTeamName(game, teamIdx)} 팀파울 ${fouls}`}
                  className={hasClock ? 'h-9 sm:h-10 md:h-12' : 'h-9 sm:h-11 md:h-12'}
                />
              </div>
            </div>

            <div className="flex flex-col items-center pb-0.5">
              <span className="text-[10px] text-[#8fa0b8] tracking-wide">TO</span>
              <div className="flex items-center gap-1 mt-0.5">
                <button
                  type="button"
                  onClick={() => onStartTimeout(teamIdx, 60)}
                  title={`${getTeamName(game, teamIdx)} 작전타임 60초 시작`}
                  className="min-h-[30px] px-1.5 rounded-lg bg-[#141d30] hover:bg-[#1e2d48] border border-[#2f4260] text-[#ffe51f] text-xs font-bold tabular-nums flex items-center gap-0.5 cursor-pointer"
                >
                  <Timer className="w-3 h-3" />
                  {timeouts}
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustTimeout(teamIdx, 1)}
                  aria-label={`${getTeamName(game, teamIdx)} 작전타임 추가`}
                  className="min-h-[30px] min-w-[22px] rounded-lg bg-[#0b111d] hover:bg-[#141d30] border border-[#24334a] text-[#8fa0b8] hover:text-white text-xs font-bold cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div className="min-h-[18px] mt-0.5 flex items-center justify-center">
            {bonusText && (
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap ${
                  fouls >= 5
                    ? 'bg-[#dc2626]/25 border border-[#dc2626]/60 text-[#fca5a5]'
                    : 'bg-[#f59e0b]/20 border border-[#f59e0b]/60 text-[#fde68a]'
                }`}
              >
                {bonusText}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <section
      aria-label="전광판"
      className={`bg-gradient-to-br from-[#0d1730] to-[#0a0f1d] border border-[#1f2e47] rounded-2xl text-white ${
        gameMode ? 'p-2.5 sm:p-3.5' : 'p-3 sm:p-4'
      }`}
    >
      <div
        className={`grid grid-cols-2 items-center ${
          hasClock
            ? 'md:grid-cols-[minmax(0,1fr)_minmax(0,2.15fr)_minmax(0,1fr)] gap-3 md:gap-4'
            : 'md:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)_minmax(0,1fr)] gap-3 md:gap-4'
        }`}
      >
        {renderTeamSide(0)}

        <div
          className={`col-span-2 md:col-span-1 flex flex-col items-center gap-2 min-w-0 ${
            hasClock ? 'order-1 md:order-2' : 'order-3 md:order-2'
          }`}
        >

          {hasClock ? (
            <>
              <QuarterSelector
                game={game}
                quarter={quarter}
                compact
                onDarkSurface
                onSelectQuarter={onSelectQuarter}
                onOtAction={onOtAction}
              />

              <div className="flex items-center justify-center gap-6 sm:gap-9 my-2 w-full">
                <div className="led-red min-w-0">
                  <SevenSeg
                    value={gameClockStr}
                    label={`경기 시간 ${gameClockStr}`}
                    className={
                      gameMode
                        ? 'h-[86px] sm:h-[104px] md:h-[122px] lg:h-[138px]'
                        : 'h-[90px] sm:h-[108px] md:h-[126px] lg:h-[144px]'
                    }
                  />
                </div>
                <div className="led-amber shrink-0">
                  <SevenSeg
                    value={shotClockStr}
                    label={`샷클락 ${shotClockStr}초`}
                    className={
                      gameMode
                        ? 'h-[58px] sm:h-[70px] md:h-[84px] lg:h-[94px]'
                        : 'h-[62px] sm:h-[74px] md:h-[88px] lg:h-[100px]'
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full max-w-[440px]">
                <button
                  type="button"
                  onClick={() => onClockAction('run')}
                  className={`min-h-[44px] sm:min-h-[46px] w-full px-3 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    running
                      ? 'bg-[#ea580c] hover:bg-[#c2410c] text-white'
                      : 'bg-[#16a34a] hover:bg-[#15803d] text-white'
                  }`}
                >
                  {running ? <Pause className="w-4 h-4 shrink-0" /> : <Play className="w-4 h-4 shrink-0" />}
                  {running ? '정지' : '시작'}
                </button>
                <button
                  type="button"
                  onClick={() => onClockAction('24')}
                  className="min-h-[44px] sm:min-h-[46px] w-full px-3 rounded-xl bg-[#0ea5ff] hover:bg-[#38bdf8] text-[#04111f] font-bold text-sm tabular-nums flex items-center justify-center whitespace-nowrap cursor-pointer"
                >
                  24초
                </button>
                <button
                  type="button"
                  onClick={() => onClockAction('14')}
                  className="min-h-[44px] sm:min-h-[46px] w-full px-3 rounded-xl bg-[#0ea5ff] hover:bg-[#38bdf8] text-[#04111f] font-bold text-sm tabular-nums flex items-center justify-center whitespace-nowrap cursor-pointer"
                >
                  14초
                </button>
                <button
                  type="button"
                  onClick={onToggleAdj}
                  aria-expanded={showAdj}
                  aria-label="시계 설정"
                  className={`min-h-[44px] sm:min-h-[46px] w-full px-3 rounded-xl border text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    showAdj
                      ? 'bg-[#0ea5ff]/20 border-[#0ea5ff] text-[#0ea5ff]'
                      : 'bg-[#141d30] border-[#24334a] text-[#cbd5e1] hover:bg-[#1d2a44]'
                  }`}
                >
                  <Settings2 className="w-4 h-4 shrink-0" />
                  설정
                </button>
              </div>

              {showAdj && (
                <div className="flex flex-col items-center gap-2 pt-2.5 mt-0.5 border-t border-[#1a2538] w-full">
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onClockAction('rs')}
                      className="min-h-[36px] px-3 rounded-lg bg-[#0ea5ff] hover:bg-[#38bdf8] text-[#04111f] text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      시간 리셋
                    </button>
                    <button
                      type="button"
                      onClick={onFlipCourt}
                      title="코트 교체"
                      aria-label="코트 교체"
                      className="min-h-[36px] px-3 rounded-lg bg-[#141d30] hover:bg-[#1d2a44] border border-[#24334a] text-[#e8eef9] text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      코트 교체
                    </button>
                    <button
                      type="button"
                      onClick={() => onClockAction('bz')}
                      className="min-h-[36px] px-3 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      BUZZER
                    </button>
                    <button
                      type="button"
                      onClick={onToggleAutoShot}
                      className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                        autoShot
                          ? 'bg-[#0ea5ff]/20 border-[#0ea5ff] text-[#38bdf8]'
                          : 'bg-[#0f1624] border-[#24334a] text-[#8fa0b8]'
                      }`}
                    >
                      득점 시 24초 자동 리셋: {autoShot ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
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
                        className="min-h-[34px] px-2.5 rounded-lg bg-[#141d30] hover:bg-[#1d2a44] border border-[#24334a] text-[#e8eef9] text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              {!gameMode && (
                <>
                  <div className="text-sm font-bold text-[#e8eef9] tracking-tight">쿼터별 점수</div>
                  <QuarterScoreTable game={game} quarter={quarter} compact={false} onDarkSurface />
                </>
              )}
              <button
                type="button"
                onClick={onFlipCourt}
                className="min-h-[40px] px-4 rounded-lg bg-[#0ea5ff] hover:bg-[#38bdf8] text-[#04111f] font-bold text-xs sm:text-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer mt-0.5"
              >
                <ArrowLeftRight className="w-4 h-4" />
                코트 교체
              </button>
            </>
          )}
        </div>

        {renderTeamSide(1)}
      </div>
    </section>
  );
}
