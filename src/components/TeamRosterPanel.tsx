import { useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import { playerKey, POS_LABELS, getQuarterLabel } from '../lib/constants';
import {
  getPosition,
  getPositionRank,
  getRotationNumber,
  getTeamJerseyColor,
  getTeamName,
} from '../lib/stats';
import type { AppStore, Game, PlayerQuickStat, Position } from '../types';

interface TeamRosterPanelProps {
  store: AppStore;
  game: Game;
  teamIndex: number;
  quarter: number;
  selectedKey: string | null;
  quickStats: Record<string, PlayerQuickStat>;
  gameMode: boolean;
  compact?: boolean;
  showRemoveButton?: boolean;
  onSelectPlayer: (key: string) => void;
  onToggleInQuarter: (teamIndex: number, name: string) => void;
  onToggleTeamColor: (teamIndex: number) => void;
  onAddPlayer: (teamIndex: number, name: string, pos: Position) => void;
  onRemoveSelectedPlayer: () => void;
}

export function TeamRosterPanel({
  store,
  game,
  teamIndex,
  quarter,
  selectedKey,
  quickStats,
  gameMode,
  compact = false,
  showRemoveButton = false,
  onSelectPlayer,
  onToggleInQuarter,
  onToggleTeamColor,
  onAddPlayer,
  onRemoveSelectedPlayer,
}: TeamRosterPanelProps) {
  const [nameInput, setNameInput] = useState('');
  const [posInput, setPosInput] = useState<Position>('');
  const [benchOpen, setBenchOpen] = useState(false);

  const jersey = getTeamJerseyColor(game, teamIndex);
  const teamLabel = getTeamName(game, teamIndex);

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
  const collapseBench = onCourt.length >= 5 && onBench.length > 0;

  const renderPlayerRow = (n: string, isOnCourt: boolean, hideInBtn: boolean) => {
    const k = playerKey(teamIndex, n);
    const isSelected = selectedKey === k;
    const st = quickStats[k] || { pts: 0, pf: 0 };
    const p = getPosition(store, n);
    const rotNo = getRotationNumber(game, teamIndex, n);
    const fouledOut = st.pf >= 5;

    return (
      <div key={k} className="flex gap-1 items-stretch">
        <button
          type="button"
          onClick={() => onSelectPlayer(k)}
          className={`flex-1 min-w-0 ${
            compact ? 'min-h-[42px] px-1.5 py-1' : 'min-h-[48px] px-2 py-1.5'
          } rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer ${
            isSelected
              ? 'bg-accent border-accent text-accent-ink shadow-[0_0_14px_rgba(14,165,255,0.35)] font-bold'
              : fouledOut
                ? 'bg-[#dc2626]/12 border-[#dc2626]/65 text-ink opacity-80'
                : isOnCourt
                  ? 'bg-accent/10 border-accent text-ink hover:bg-accent/18'
                  : 'bg-surface-inset border-line text-ink hover:border-accent/60'
          }`}
        >
          <span className="flex items-center justify-center gap-1.5 text-sm leading-tight max-w-full">
            <span
              className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-md text-[11px] font-bold tabular-nums shrink-0 ${
                isSelected
                  ? 'bg-black/20 text-accent-ink'
                  : fouledOut
                    ? 'bg-[#dc2626] text-white'
                    : 'bg-line text-ink'
              }`}
            >
              {rotNo}
            </span>
            <span className={`truncate font-semibold ${fouledOut && !isSelected ? 'line-through decoration-[#ef4444]/80' : ''}`}>
              {n}
            </span>
          </span>
          {(p || st.pts > 0 || st.pf > 0) && (
            <span
              className={`text-[11px] leading-tight mt-1 tabular-nums flex flex-wrap items-center justify-center gap-1 ${
                isSelected ? 'opacity-95' : 'text-ink-muted'
              }`}
            >
              {p && (
                <span
                  className={`inline-flex items-center justify-center rounded-full border px-2 py-0.5 text-[10px] font-bold leading-none whitespace-nowrap ${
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
              {st.pts > 0 && <span>{st.pts}점</span>}
              {st.pf > 0 && (
                <span
                  className={
                    isSelected
                      ? 'font-bold'
                      : st.pf >= 5
                        ? 'text-[#ef4444] font-bold'
                        : st.pf === 4
                          ? 'text-[#d97706] dark:text-[#fbbf24] font-bold'
                          : ''
                  }
                >
                  {fouledOut ? '5파울 OUT' : `파울${st.pf}`}
                </span>
              )}
            </span>
          )}
        </button>

        {!hideInBtn && (
          <button
            type="button"
            onClick={() => onToggleInQuarter(teamIndex, n)}
            className={`w-[50px] shrink-0 rounded-xl border text-[11px] font-semibold leading-tight px-1 flex items-center justify-center cursor-pointer transition-colors ${
              isOnCourt
                ? 'border-accent/60 bg-accent/10 text-accent hover:bg-accent/20'
                : 'border-line bg-transparent text-ink-muted hover:text-ink'
            }`}
          >
            {isOnCourt ? '✓ 출전' : '벤치'}
          </button>
        )}
      </div>
    );
  };

  const handleSubmit = () => {
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    onAddPlayer(teamIndex, trimmed, posInput);
    setNameInput('');
  };

  return (
    <div
      className={`bg-surface border border-line-subtle rounded-2xl flex flex-col min-w-0 ${
        compact ? 'p-2 sm:p-2.5 gap-1.5' : 'p-2.5 sm:p-3 gap-2'
      }`}
    >
      <div className="flex flex-col items-center gap-1 pb-1 border-b border-line-subtle">
        <div className="flex items-center justify-center gap-1.5 flex-wrap">
          <h3 className="text-sm sm:text-base font-bold text-ink truncate max-w-[140px]">
            {teamLabel}
          </h3>
          <button
            type="button"
            onClick={() => onToggleTeamColor(teamIndex)}
            aria-label="팀 유니폼 색 바꾸기"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-inset border border-line hover:border-accent/60 text-[11px] font-semibold text-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span
              className={`w-3 h-3 rounded-full border border-[#888] ${
                jersey === 'b' ? 'bg-[#111]' : 'bg-white'
              }`}
            />
            {jersey === 'b' ? '블랙' : '화이트'}
          </button>
        </div>
        <span className="text-[11px] text-ink-muted">✓ = {getQuarterLabel(quarter)} 출전</span>
      </div>

      <div className="flex flex-col gap-1.5">
        {visiblePlayers.length === 0 ? (
          <p className="text-xs text-ink-muted text-center py-4">선수를 추가하세요</p>
        ) : collapseBench ? (
          <>
            {onCourt.map((n) => renderPlayerRow(n, true, !benchOpen))}
            <button
              type="button"
              onClick={() => setBenchOpen((prev) => !prev)}
              className="min-h-[38px] mt-1 px-2.5 rounded-xl border border-line bg-surface-inset hover:bg-surface-elevated text-xs text-ink-soft font-medium flex items-center justify-between gap-1 cursor-pointer"
            >
              <span className="truncate">벤치 {onBench.length}명</span>
              {benchOpen ? (
                <ChevronUp className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
              )}
            </button>
            {benchOpen && onBench.map((n) => renderPlayerRow(n, false, false))}
          </>
        ) : (
          visiblePlayers.map((n) =>
            renderPlayerRow(n, (game.q[playerKey(teamIndex, n)] || []).includes(quarter), false)
          )
        )}
      </div>

      {!gameMode && (
        <div className="flex flex-col gap-1.5 pt-2 border-t border-line-subtle">
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSubmit();
            }}
            placeholder={`${teamLabel} 선수`}
            aria-label={`${teamLabel} 선수 이름`}
            className="w-full min-w-0 min-h-[40px] px-2.5 rounded-xl bg-surface-inset border border-line focus:border-accent text-xs sm:text-sm text-ink outline-none"
          />
          <div className="flex gap-1.5">
            <select
              value={posInput}
              onChange={(e) => setPosInput(e.target.value as Position)}
              aria-label="포지션"
              className="flex-1 min-w-0 min-h-[40px] px-1.5 rounded-xl bg-surface-inset border border-line text-xs text-ink outline-none"
            >
              <option value="">포지션</option>
              <option value="G">가드</option>
              <option value="F">포워드</option>
              <option value="C">센터</option>
            </select>
            <button
              type="button"
              onClick={handleSubmit}
              className="min-h-[40px] px-2.5 rounded-xl bg-surface-elevated hover:bg-accent/15 border border-line text-xs font-semibold text-ink flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              추가
            </button>
          </div>
          {showRemoveButton && (
            <button
              type="button"
              onClick={onRemoveSelectedPlayer}
              className="min-h-[38px] px-2.5 rounded-xl border border-line hover:border-[#dc2626]/60 text-xs text-[#ef4444] hover:bg-[#dc2626]/10 flex items-center justify-center gap-1 cursor-pointer mt-0.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              선택한 선수 삭제
            </button>
          )}
        </div>
      )}
    </div>
  );
}
