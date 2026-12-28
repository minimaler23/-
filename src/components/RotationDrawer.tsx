import { useState } from 'react';
import { ChevronDown, ChevronUp, ListOrdered, RefreshCw } from 'lucide-react';
import { getQuarterLabel, playerKey, POS_LABELS } from '../lib/constants';
import { getActivePair, getActivePlayers, getPosition, getTeamName } from '../lib/stats';
import type { AppStore, Game } from '../types';

interface RotationDrawerProps {
  store: AppStore;
  game: Game;
  quarter: number;
  onSwapRotation: (teamIndex: number, memberName: string, targetNumber: number) => void;
  onToggleExclude: (teamIndex: number, memberName: string) => void;
  onRefillQuarter: (teamIndex: number) => void;
}

export function RotationDrawer({
  store,
  game,
  quarter,
  onSwapRotation,
  onToggleExclude,
  onRefillQuarter,
}: RotationDrawerProps) {
  const [open, setOpen] = useState(false);
  const pair = getActivePair(game, quarter);

  return (
    <div className="bg-surface border border-line rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-[44px] px-4 py-2 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-surface-elevated transition-colors"
      >
        <span className="flex items-center gap-2 font-bold text-sm text-ink">
          <ListOrdered className="w-4 h-4 text-accent" />
          로테이션 번호 · 제외
        </span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-ink-muted" />
        ) : (
          <ChevronDown className="w-4 h-4 text-ink-muted" />
        )}
      </button>

      {open && (
        <div className="px-3 sm:px-4 pb-4 pt-2 border-t border-line-subtle flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {pair.map((t) => {
              const allPlayers = game.teams[t] || [];
              const active = getActivePlayers(game, t);
              const excluded = allPlayers.filter((n) => game.ex?.[playerKey(t, n)]);

              return (
                <div
                  key={t}
                  className="bg-surface-inset border border-line-subtle rounded-xl p-3 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <b className="text-sm text-ink truncate">{getTeamName(game, t)}</b>
                      <span className="text-xs text-ink-muted tabular-nums shrink-0">
                        {active.length}명
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRefillQuarter(t)}
                      className="min-h-[34px] px-2.5 rounded-lg bg-surface hover:bg-surface-elevated border border-line text-xs font-semibold text-accent flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      {getQuarterLabel(quarter)} 다시 채우기
                    </button>
                  </div>

                  {active.length === 0 ? (
                    <p className="text-xs text-ink-muted py-2">출전 가능한 선수가 없습니다.</p>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {active.map((n, j) => {
                        const pos = getPosition(store, n);
                        return (
                          <div key={n} className="flex items-center gap-2">
                            <select
                              value={j + 1}
                              aria-label={`${n} 번호`}
                              onChange={(e) => onSwapRotation(t, n, Number(e.target.value))}
                              className="w-[74px] min-h-[38px] px-2 rounded-lg bg-surface border border-line text-xs font-semibold text-ink tabular-nums outline-none"
                            >
                              {active.map((_, k) => (
                                <option key={k} value={k + 1}>
                                  {k + 1}번
                                </option>
                              ))}
                            </select>
                            <span className="flex-1 min-w-0 text-sm text-ink truncate">
                              {n}
                              {pos && (
                                <span className="text-xs text-ink-muted ml-1.5">
                                  {POS_LABELS[pos]}
                                </span>
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() => onToggleExclude(t, n)}
                              className="min-h-[36px] px-3 rounded-lg border border-line bg-surface hover:border-[#f59e0b]/60 text-xs text-ink-soft whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              제외
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {excluded.length > 0 && (
                    <div className="pt-2 border-t border-line-subtle flex flex-col gap-1.5">
                      <span className="text-[11px] text-ink-muted">제외된 선수</span>
                      {excluded.map((n) => (
                        <div key={n} className="flex items-center gap-2 opacity-65">
                          <span className="flex-1 min-w-0 text-sm text-ink-soft truncate">
                            {n}
                          </span>
                          <button
                            type="button"
                            onClick={() => onToggleExclude(t, n)}
                            className="min-h-[34px] px-3 rounded-lg border border-line bg-surface text-xs text-accent whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            복귀
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <p className="text-xs text-ink-muted leading-relaxed">
            선수마다 번호를 골라 주세요. 이미 사용 중인 번호를 고르면 서로 바뀝니다. 번호 순서대로 쿼터마다 5명씩 자동 출전(5파울 선수는 인원이 부족할 때만 포함)되며, 제외한 선수는 순서에서만 빠지고 기록은 그대로 유지됩니다.
          </p>
        </div>
      )}
    </div>
  );
}
