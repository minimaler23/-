import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart2,
  Pause,
  Play,
  X,
} from 'lucide-react';
import {
  ACTION_COLORS,
  getQuarterShort,
  MODE_CONFIGS,
  parsePlayerKey,
  playerKey,
  POS_LABELS,
} from '../lib/constants';
import {
  computeTeamFouls,
  computeTeamTotal,
  formatGameClock,
  formatShotClock,
  getActivePair,
  getPosition,
  getPositionRank,
  getQuarterClock,
  getRotationNumber,
  getTeamJerseyColor,
  getTeamName,
} from '../lib/stats';
import { setWakeLock } from '../lib/storage';
import type {
  AppStore,
  Game,
  PlayerQuickStat,
  RecorderMode,
  StatKey,
} from '../types';
import { QuickRecordButtons } from './MobileActionDock';

interface RecordFullscreenModalProps {
  open: boolean;
  mode: RecorderMode;
  store: AppStore;
  game: Game;
  quarter: number;
  hasClock: boolean;
  running: boolean;
  swapped: boolean;
  selectedKey: string | null;
  quickStats: Record<string, PlayerQuickStat>;
  canUndo: boolean;
  lastToast: string | null;
  onSelectPlayer: (key: string) => void;
  onToggleInQuarter: (teamIndex: number, name: string) => void;
  onRecord: (stat: StatKey) => void;
  onUndo: () => void;
  onClockAction: (action: string) => void;
  onFlipCourt: () => void;
  onTogglePossession?: (teamIndex: number) => void;
  onDeleteLog?: (index: number) => void;
  onClose: () => void;
}

function computeTeamStatCounts(game: Game, teamIndex: number): Record<StatKey, number> {
  const c: Record<StatKey, number> = {
    '2m': 0,
    '2x': 0,
    '3m': 0,
    '3x': 0,
    fm: 0,
    fx: 0,
    or: 0,
    dr: 0,
    as: 0,
    st: 0,
    bk: 0,
    to: 0,
    pf: 0,
  };
  for (const e of game.log) {
    const { teamIndex: t } = parsePlayerKey(e.p);
    if (t === teamIndex && e.k in c) {
      c[e.k] += 1;
    }
  }
  return c;
}

export function RecordFullscreenModal({
  open,
  mode,
  store,
  game,
  quarter,
  hasClock,
  running,
  swapped,
  selectedKey,
  quickStats,
  canUndo,
  lastToast,
  onSelectPlayer,
  onToggleInQuarter,
  onRecord,
  onUndo,
  onClockAction,
  onFlipCourt,
  onTogglePossession,
  onDeleteLog,
  onClose,
}: RecordFullscreenModalProps) {
  const [openBenchTeam, setOpenBenchTeam] = useState<number | null>(null);
  const [showAllLogs, setShowAllLogs] = useState<boolean>(false);
  const [showTeamStats, setShowTeamStats] = useState<boolean>(false);
  const [currentQuarterOnly, setCurrentQuarterOnly] = useState<boolean>(false);

  useEffect(() => {
    if (!open) return;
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
  const ck = getQuarterClock(game, quarter);
  const selectedName = selectedKey ? parsePlayerKey(selectedKey).name : null;
  const isFull = mode === 'record';
  const modeActions = MODE_CONFIGS[mode].actions;
  const indexedLogs = game.log
    .map((e, idx) => ({ e, idx }))
    .filter(({ e }) => (!currentQuarterOnly ? true : e.q === quarter))
    .reverse();
  const latestLog = indexedLogs[0] || null;

  const renderTeamColumn = (teamIndex: number, isLeft: boolean) => {
    const teamLabel = getTeamName(game, teamIndex);
    const jersey = getTeamJerseyColor(game, teamIndex);
    const score = computeTeamTotal(game, teamIndex);
    const fouls = computeTeamFouls(game, teamIndex, quarter);
    const tc = computeTeamStatCounts(game, teamIndex);
    const hasPossession = game.poss === teamIndex;

    const visiblePlayers = (game.teams[teamIndex] || [])
      .filter((n) => !game.ex?.[playerKey(teamIndex, n)])
      .sort((a, b) => {
        const aIn = (game.q[playerKey(teamIndex, a)] || []).includes(quarter) ? 1 : 0;
        const bIn = (game.q[playerKey(teamIndex, b)] || []).includes(quarter) ? 1 : 0;
        if (bIn !== aIn) return bIn - aIn;
        return getPositionRank(store, a) - getPositionRank(store, b);
      });
    const onCourt = visiblePlayers.filter((n) =>
      (game.q[playerKey(teamIndex, n)] || []).includes(quarter)
    );
    const onBench = visiblePlayers.filter(
      (n) => !(game.q[playerKey(teamIndex, n)] || []).includes(quarter)
    );
    const fiveSet = onCourt.length >= 5;
    const benchExpanded = openBenchTeam === teamIndex;
    const showList = fiveSet && !benchExpanded ? onCourt : visiblePlayers;

    const teamChips: { label: string; value: string; accent?: string }[] = [
      { label: '2점', value: `${tc['2m']}/${tc['2m'] + tc['2x']}` },
      { label: '3점', value: `${tc['3m']}/${tc['3m'] + tc['3x']}` },
      { label: '자유', value: `${tc.fm}/${tc.fm + tc.fx}` },
      ...(isFull
        ? [
            { label: '리바', value: `${tc.or + tc.dr}` },
            { label: '어시', value: `${tc.as}` },
            { label: '스틸', value: `${tc.st}` },
            { label: '블록', value: `${tc.bk}` },
            { label: '턴오', value: `${tc.to}`, accent: tc.to > 0 ? 'text-[#f87171]' : undefined },
          ]
        : []),
      {
        label: '파울',
        value: `${tc.pf}`,
        accent: fouls >= 5 ? 'text-[#ef4444]' : fouls === 4 ? 'text-[#d97706]' : undefined,
      },
    ];

    return (
      <div
        key={teamIndex}
        className={`flex flex-col min-h-0 h-full bg-surface border rounded-2xl p-1 sm:p-2 gap-1 overflow-hidden transition-all ${
          hasPossession
            ? 'border-[#f97316] ring-1 ring-[#f97316]/70 shadow-[0_0_14px_rgba(249,115,22,0.22)]'
            : 'border-line-subtle'
        }`}
      >
        {/* Compact Team Score + Name Header (Tap to toggle possession; orange border indicates possession) */}
        <div
          onClick={() => onTogglePossession?.(teamIndex)}
          title={onTogglePossession ? '탭하여 공격권 전환' : undefined}
          className={`shrink-0 rounded-xl px-1.5 sm:px-2 py-1 border flex flex-col gap-0.5 transition-colors ${
            onTogglePossession ? 'cursor-pointer' : ''
          } ${
            hasPossession
              ? 'bg-[#f97316]/12 border-[#f97316]/50'
              : 'bg-surface-inset/80 border-line-subtle'
          }`}
        >
          <div className="flex items-center justify-between gap-1 min-w-0">
            <div className="flex items-center gap-1 min-w-0">
              <span
                className={`w-2 h-2 rounded-full border border-[#888] shrink-0 ${
                  jersey === 'b' ? 'bg-[#111]' : 'bg-white'
                }`}
              />
              <span className="text-[11px] sm:text-sm font-extrabold text-ink truncate">
                {teamLabel}
              </span>
            </div>

            {fiveSet && onBench.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenBenchTeam(benchExpanded ? null : teamIndex);
                }}
                className="px-1.5 py-[1px] rounded-full bg-surface border border-line text-[9px] sm:text-[10px] font-semibold text-ink-soft cursor-pointer whitespace-nowrap shrink-0"
              >
                {benchExpanded ? '닫기' : '교체'}
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-1.5 px-0.5">
            <span
              className={`text-xl sm:text-3xl [@media(max-height:520px)]:text-lg font-black font-mono tabular-nums leading-none ${
                isLeft ? 'text-[#38bdf8]' : 'text-[#4ade80]'
              }`}
            >
              {score}
            </span>
            <span
              className={`inline-flex items-baseline gap-1 px-1.5 py-[1px] rounded-md border text-[9px] sm:text-xs font-bold tabular-nums whitespace-nowrap ${
                fouls >= 5
                  ? 'bg-[#dc2626]/20 border-[#dc2626]/60 text-[#ef4444]'
                  : fouls === 4
                    ? 'bg-[#f59e0b]/20 border-[#f59e0b]/60 text-[#d97706]'
                    : 'bg-surface border-line text-ink-muted'
              }`}
            >
              <span>파울</span>
              <b className="text-[11px] sm:text-sm font-black leading-none">{fouls}</b>
            </span>
          </div>
        </div>

        {/* Player Roster (Gets maximum vertical space so all 5 players are always visible on iPhone) */}
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1 pr-0.5">
          {showList.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-ink-muted">
              선수가 없습니다
            </div>
          ) : (
            showList.map((n) => {
              const k = playerKey(teamIndex, n);
              const isSelected = selectedKey === k;
              const isOnCourt = (game.q[k] || []).includes(quarter);
              const st = quickStats[k] || { pts: 0, pf: 0 };
              const p = getPosition(store, n);
              const rotNo = getRotationNumber(game, teamIndex, n);
              const fouledOut = st.pf >= 5;

              return (
                <div
                  key={k}
                  className="flex gap-1 items-stretch flex-1 min-h-[34px] [@media(max-height:520px)]:min-h-[28px]"
                >
                  <button
                    type="button"
                    onClick={() => onSelectPlayer(k)}
                    className={`flex-1 min-w-0 px-1.5 sm:px-2 py-0.5 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-accent border-accent text-accent-ink shadow-[0_0_10px_rgba(14,165,255,0.35)] font-bold'
                        : fouledOut
                          ? 'bg-[#dc2626]/12 border-[#dc2626]/65 text-ink opacity-80'
                          : isOnCourt
                            ? 'bg-accent/10 border-accent text-ink hover:bg-accent/18'
                            : 'bg-surface-inset border-line text-ink hover:border-accent/60'
                    }`}
                  >
                    <span className="flex items-center justify-center gap-1 text-xs sm:text-sm leading-tight max-w-full">
                      <span
                        className={`inline-flex items-center justify-center min-w-[17px] h-[17px] px-1 rounded text-[10px] font-bold tabular-nums shrink-0 ${
                          isSelected
                            ? 'bg-black/20 text-accent-ink'
                            : fouledOut
                              ? 'bg-[#dc2626] text-white'
                              : 'bg-line text-ink'
                        }`}
                      >
                        {rotNo}
                      </span>
                      <span
                        className={`truncate font-bold ${
                          fouledOut && !isSelected ? 'line-through decoration-[#ef4444]/80' : ''
                        }`}
                      >
                        {n}
                      </span>
                      {p && (
                        <span
                          className={`hidden sm:inline-flex items-center justify-center rounded-full border px-1.5 py-[1px] text-[9px] font-bold leading-none whitespace-nowrap shrink-0 ${
                            isSelected
                              ? p === 'G'
                                ? 'bg-[#059669] border-white/85 text-white'
                                : p === 'F'
                                  ? 'bg-[#b45309] border-white/85 text-white'
                                  : 'bg-[#7c3aed] border-white/85 text-white'
                              : `pos-badge-${p}`
                          }`}
                        >
                          {POS_LABELS[p]}
                        </span>
                      )}
                      {p && (
                        <span
                          className={`sm:hidden inline-flex items-center justify-center rounded-full border px-1 py-[1px] text-[9px] font-bold leading-none whitespace-nowrap shrink-0 ${
                            isSelected
                              ? p === 'G'
                                ? 'bg-[#059669] border-white/85 text-white'
                                : p === 'F'
                                  ? 'bg-[#b45309] border-white/85 text-white'
                                  : 'bg-[#7c3aed] border-white/85 text-white'
                              : `pos-badge-${p}`
                          }`}
                        >
                          {POS_LABELS[p][0]}
                        </span>
                      )}
                      {fouledOut && (
                        <span
                          className={`text-[9px] font-bold shrink-0 ${
                            isSelected ? '' : 'text-[#ef4444]'
                          }`}
                        >
                          5F
                        </span>
                      )}
                    </span>
                  </button>

                  {benchExpanded && (
                    <button
                      type="button"
                      onClick={() => onToggleInQuarter(teamIndex, n)}
                      className={`w-[42px] shrink-0 rounded-xl border text-[10px] font-bold cursor-pointer ${
                        isOnCourt
                          ? 'border-accent/60 bg-accent/15 text-accent'
                          : 'border-line bg-surface-inset text-ink-muted'
                      }`}
                    >
                      {isOnCourt ? '출전' : '벤치'}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Team Aggregate Stats (Shown only when user toggles '팀 기록' ON) */}
        {showTeamStats && (
          <div
            aria-label={`${teamLabel} 팀 기록`}
            className="shrink-0 rounded-xl border border-line-subtle bg-surface-inset/80 px-1.5 py-1"
          >
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[10px] sm:text-xs tabular-nums">
              {teamChips.map((chip) => (
                <span key={chip.label} className="inline-flex items-baseline gap-0.5 whitespace-nowrap">
                  <span className="text-ink-muted font-semibold">{chip.label}</span>
                  <b className={`font-bold ${chip.accent || 'text-ink'}`}>{chip.value}</b>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="전체화면 기록 화면"
      className="fixed inset-0 z-50 h-dvh bg-canvas text-ink flex flex-col p-1.5 sm:p-2.5 gap-1 sm:gap-1.5 select-none overflow-hidden pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      {/* Compact Top Control Bar */}
      <div className="shrink-0 bg-[#0b111d] border border-[#1f2e47] rounded-xl px-2 sm:px-3.5 py-1 text-white flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="px-2 py-0.5 rounded-md bg-[#0ea5ff]/20 text-[#38bdf8] text-xs font-extrabold shrink-0">
            {getQuarterShort(quarter)}
          </span>
          {hasClock && (
            <button
              type="button"
              onClick={() => onClockAction('run')}
              className={`h-[28px] px-2 rounded-lg text-xs font-mono font-bold tabular-nums flex items-center gap-1 cursor-pointer ${
                running
                  ? 'bg-[#ea580c] text-white'
                  : 'bg-[#141d30] border border-[#2f4260] text-[#ffe51f]'
              }`}
              title="시계 시작/정지"
            >
              {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{formatGameClock(ck.g)}</span>
              <span className="text-[10px] opacity-85">({formatShotClock(ck.s)})</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onFlipCourt}
            aria-label="코트 교체"
            title="코트 교체"
            className="h-[28px] w-[28px] rounded-lg bg-[#141d30] hover:bg-[#1d2a44] border border-[#24334a] text-[#cbd5e1] flex items-center justify-center cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="h-[28px] px-2.5 rounded-lg bg-[#141d30] hover:bg-[#1d2a44] border border-[#24334a] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            닫기
          </button>
        </div>
      </div>

      {/* Main Side-by-Side Team Columns (Score Above, 5-Player Roster Middle) */}
      <div className="flex-1 min-h-0 grid grid-cols-2 gap-1.5 sm:gap-2.5 max-w-6xl w-full mx-auto overflow-hidden">
        {renderTeamColumn(leftIdx, true)}
        {renderTeamColumn(rightIdx, false)}
      </div>

      {/* Ultra-slim 1-line Strip: Latest Record + Expandable Log + Team Stats Toggle */}
      <div className="shrink-0 max-w-6xl w-full mx-auto flex flex-col gap-1">
        <div className="bg-surface border border-line-subtle rounded-xl px-2 py-1 flex items-center justify-between gap-1.5 min-h-[30px]">
          <button
            type="button"
            onClick={() => setShowAllLogs((v) => !v)}
            className="flex-1 min-w-0 flex items-center gap-1.5 text-left text-[11px] cursor-pointer"
          >
            {latestLog ? (
              (() => {
                const { teamIndex, name } = parsePlayerKey(latestLog.e.p);
                const actionDef = modeActions.find((a) => a.key === latestLog.e.k);
                const color = ACTION_COLORS[latestLog.e.k] || '#475569';
                const isMiss = latestLog.e.k.endsWith('x');
                return (
                  <>
                    <span className="text-ink-muted font-mono tabular-nums shrink-0">
                      {getQuarterShort(latestLog.e.q)}
                    </span>
                    <span
                      style={{
                        backgroundColor: isMiss ? 'transparent' : color,
                        borderColor: isMiss ? '#dc2626' : color,
                      }}
                      className={`px-1.5 py-[1px] rounded border font-bold text-[10px] leading-tight shrink-0 ${
                        isMiss ? 'text-[#dc2626] dark:text-[#fca5a5] border-dashed' : 'text-white'
                      }`}
                    >
                      {actionDef?.label || latestLog.e.k}
                    </span>
                    <span className="truncate text-ink">
                      <span className="text-ink-muted mr-0.5">{getTeamName(game, teamIndex)}</span>
                      <b className="font-semibold">{name}</b>
                    </span>
                  </>
                );
              })()
            ) : (
              <span className="text-ink-muted truncate">아직 기록이 없습니다</span>
            )}
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowAllLogs((v) => !v)}
              className={`h-[22px] px-2 rounded-full border text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                showAllLogs
                  ? 'bg-accent border-accent text-accent-ink'
                  : 'bg-surface-inset border-line text-ink-soft hover:text-ink'
              }`}
            >
              {showAllLogs ? '닫기' : `기록 ${indexedLogs.length}`}
            </button>
            <button
              type="button"
              onClick={() => setShowTeamStats((v) => !v)}
              className={`h-[22px] px-2 rounded-full border text-[10px] font-bold flex items-center gap-0.5 cursor-pointer whitespace-nowrap ${
                showTeamStats
                  ? 'bg-accent border-accent text-accent-ink'
                  : 'bg-surface-inset border-line text-ink-soft hover:text-ink'
              }`}
            >
              <BarChart2 className="w-2.5 h-2.5" />
              팀 기록
            </button>
          </div>
        </div>

        {/* Expanded Recent Log Drawer (Only takes vertical space when user opens it) */}
        {showAllLogs && (
          <section
            aria-label="최근 기록"
            className="bg-surface border border-line rounded-xl px-2.5 py-1.5 flex flex-col gap-1 max-h-[32vh] overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] font-bold text-ink">
                최근 기록 <span className="text-ink-muted font-mono">({indexedLogs.length})</span>
              </span>
              <button
                type="button"
                onClick={() => setCurrentQuarterOnly((v) => !v)}
                className={`h-[22px] px-2 rounded-full border text-[10px] font-semibold cursor-pointer whitespace-nowrap ${
                  currentQuarterOnly
                    ? 'bg-accent border-accent text-accent-ink'
                    : 'bg-surface-inset border-line text-ink-muted hover:text-ink'
                }`}
              >
                {currentQuarterOnly ? getQuarterShort(quarter) : '전체 쿼터'}
              </button>
            </div>

            {indexedLogs.length === 0 ? (
              <p className="text-[11px] text-ink-muted py-1">기록이 없습니다.</p>
            ) : (
              <div className="overflow-y-auto flex flex-col gap-0.5 pr-0.5">
                {indexedLogs.map(({ e, idx }) => {
                  const { teamIndex, name } = parsePlayerKey(e.p);
                  const actionDef = modeActions.find((a) => a.key === e.k);
                  const color = ACTION_COLORS[e.k] || '#475569';
                  const isMiss = e.k.endsWith('x');
                  return (
                    <div
                      key={`${idx}-${e.p}-${e.k}`}
                      className="flex items-center gap-1.5 text-[11px] py-0.5 border-b border-line-subtle last:border-b-0 min-h-[24px]"
                    >
                      <span className="text-ink-muted font-mono tabular-nums w-7 shrink-0">
                        {getQuarterShort(e.q)}
                      </span>
                      <span
                        style={{
                          backgroundColor: isMiss ? 'transparent' : color,
                          borderColor: isMiss ? '#dc2626' : color,
                        }}
                        className={`px-1.5 py-[1px] rounded border font-bold text-[10px] leading-tight shrink-0 ${
                          isMiss ? 'text-[#dc2626] dark:text-[#fca5a5] border-dashed' : 'text-white'
                        }`}
                      >
                        {actionDef?.label || e.k}
                      </span>
                      <span className="flex-1 min-w-0 truncate text-ink">
                        <span className="text-ink-muted mr-1">{getTeamName(game, teamIndex)}</span>
                        <b className="font-semibold">{name}</b>
                      </span>
                      {onDeleteLog && (
                        <button
                          type="button"
                          aria-label="기록 삭제"
                          onClick={() => onDeleteLog(idx)}
                          className="min-h-[24px] min-w-[24px] flex items-center justify-center rounded-md text-ink-muted hover:text-[#ef4444] hover:bg-[#dc2626]/10 cursor-pointer shrink-0"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Pinned Bottom Quick-Record Bar */}
      <div className="shrink-0 bg-surface border border-line rounded-2xl p-1.5 sm:p-2 max-w-6xl w-full mx-auto shadow-[0_-4px_18px_rgba(0,0,0,0.2)]">
        <div className="flex items-center justify-between gap-2 px-1 mb-0.5 sm:mb-1">
          <span className="text-[11px] sm:text-xs font-semibold truncate text-ink-muted">
            {selectedName ? (
              <>
                선택: <b className="text-accent">{selectedName}</b>
              </>
            ) : (
              '선수를 먼저 선택하세요'
            )}
          </span>
          {lastToast && (
            <span className="text-[11px] font-bold text-accent truncate max-w-[55%]">
              {lastToast}
            </span>
          )}
        </div>

        <QuickRecordButtons
          mode={mode}
          canUndo={canUndo}
          onRecord={onRecord}
          onUndo={onUndo}
          tall
        />
      </div>
    </div>
  );
}
