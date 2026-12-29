import { useState } from 'react';
import {
  ArrowDownToLine,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Users,
} from 'lucide-react';
import { getQuarterLabel, playerKey, POS_LABELS, TEAM_LETTERS } from '../lib/constants';
import { getActivePair, getActivePlayers, getPosition, getTeamName } from '../lib/stats';
import type { AppStore, Game, Position, RecorderMode } from '../types';

interface MembersDrawerProps {
  mode: RecorderMode;
  store: AppStore;
  game: Game;
  quarter: number;
  defaultOpen: boolean;
  otherModeMemberCount: number;
  onAddMembers: (rawText: string, pos: Position) => void;
  onImportOtherModeMembers: () => void;
  onRenameMember: (index: number, newName: string) => boolean;
  onTogglePosition: (index: number, pos: Exclude<Position, ''>) => void;
  onAssignTeam: (teamIndex: number, name: string) => void;
  onSwapRotation: (teamIndex: number, memberName: string, targetNumber: number) => void;
  onToggleExclude: (teamIndex: number, memberName: string) => void;
  onRefillQuarter: (teamIndex: number) => void;
  onDeleteMember: (index: number) => void;
}

const TEAM_ROT_STYLES = [
  'bg-accent/15 border-accent/55 text-accent',
  'bg-[#10b981]/15 border-[#10b981]/55 text-[#059669] dark:text-[#4ade80]',
  'bg-[#f59e0b]/15 border-[#f59e0b]/55 text-[#d97706] dark:text-[#fbbf24]',
];

export function MembersDrawer({
  mode,
  store,
  game,
  quarter,
  defaultOpen,
  otherModeMemberCount,
  onAddMembers,
  onImportOtherModeMembers,
  onRenameMember,
  onTogglePosition,
  onAssignTeam,
  onSwapRotation,
  onToggleExclude,
  onRefillQuarter,
  onDeleteMember,
}: MembersDrawerProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [input, setInput] = useState('');
  const [pos, setPos] = useState<Position>('');
  const [editingIndex, setEditingIndex] = useState<number>(-1);
  const [editingValue, setEditingValue] = useState('');

  const handleAdd = () => {
    if (!input.trim()) return;
    onAddMembers(input, pos);
    setInput('');
  };

  const handleRenameSubmit = (index: number) => {
    const ok = onRenameMember(index, editingValue);
    if (ok) {
      setEditingIndex(-1);
      setEditingValue('');
    }
  };

  const otherModeLabel = mode === 'record' ? '간소화' : '기록 전용';
  const activePair = getActivePair(game, quarter);
  const hasAnyTeamMembers = game.teams.some((t) => t.length > 0);

  return (
    <div className="bg-surface border border-line rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-[46px] px-4 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-surface-elevated transition-colors"
      >
        <span className="flex items-center gap-2 font-bold text-sm text-ink">
          <Users className="w-4 h-4 text-accent" />
          전체 참여 명단
          <span className="text-ink-muted font-normal tabular-nums">({store.members.length}명)</span>
        </span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-ink-muted" />
        ) : (
          <ChevronDown className="w-4 h-4 text-ink-muted" />
        )}
      </button>

      {open && (
        <div className="px-3 sm:px-4 pb-4 pt-2 border-t border-line-subtle flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink-muted">
              이름 옆 번호로 로테이션 순서를 바꿀 수 있습니다(이미 사용 중인 번호 선택 시 맞교환). {game.teams.map((_, t) => TEAM_LETTERS[t]).join('·')}를 눌러 팀을 정하세요.
            </p>
            {otherModeMemberCount > 0 && (
              <button
                type="button"
                onClick={onImportOtherModeMembers}
                className="min-h-[34px] px-2.5 rounded-lg bg-surface-inset hover:bg-surface-elevated border border-line text-xs font-semibold text-accent flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
                {otherModeLabel} 명단 가져오기 ({otherModeMemberCount})
              </button>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-1.5 sm:gap-2 min-w-0">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleAdd();
              }}
              placeholder="이름 (쉼표로 여러 명)"
              aria-label="참여자 이름"
              className="w-full sm:flex-1 min-w-0 h-[38px] sm:h-[42px] px-3 rounded-xl bg-surface-inset border border-line focus:border-accent text-xs sm:text-sm text-ink outline-none"
            />
            <div className="flex items-center gap-1.5 w-full sm:w-auto shrink-0">
              <select
                value={pos}
                onChange={(e) => setPos(e.target.value as Position)}
                aria-label="포지션"
                className="flex-1 sm:flex-none h-[38px] sm:h-[42px] px-2.5 rounded-xl bg-surface-inset border border-line text-xs sm:text-sm text-ink outline-none min-w-0"
              >
                <option value="">포지션</option>
                <option value="G">가드</option>
                <option value="F">포워드</option>
                <option value="C">센터</option>
              </select>
              <button
                type="button"
                onClick={handleAdd}
                className="h-[38px] sm:h-[42px] px-4 rounded-xl bg-accent hover:opacity-90 text-accent-ink text-xs sm:text-sm font-bold flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                추가
              </button>
            </div>
          </div>

          {hasAnyTeamMembers && (
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              {activePair.map((t) => {
                const active = getActivePlayers(game, t);
                return (
                  <div
                    key={t}
                    className="flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-xl bg-surface-inset border border-line-subtle text-xs max-w-full min-w-0"
                  >
                    <b className="text-ink truncate max-w-[110px]">{getTeamName(game, t)}</b>
                    <span className="text-ink-muted tabular-nums shrink-0">{active.length}명</span>
                    <button
                      type="button"
                      onClick={() => onRefillQuarter(t)}
                      className="h-[26px] px-2 rounded-lg bg-surface hover:bg-surface-elevated border border-line text-[11px] font-semibold text-accent flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3 shrink-0" />
                      {getQuarterLabel(quarter)} 채우기
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {store.members.length === 0 ? (
            <p className="text-xs text-ink-muted py-3 text-center">등록된 멤버가 없습니다.</p>
          ) : (
            <div className="grid gap-1.5 lg:grid-cols-2">
              {store.members.map((n, i) => {
                const isEditing = editingIndex === i;
                const currentPos = getPosition(store, n);
                const assignedTeam = game.teams.findIndex((team) => team.includes(n));
                const isExcluded =
                  assignedTeam >= 0 && Boolean(game.ex?.[playerKey(assignedTeam, n)]);
                const teamActivePlayers =
                  assignedTeam >= 0 ? getActivePlayers(game, assignedTeam) : [];
                const rotNumber =
                  assignedTeam >= 0 && !isExcluded ? teamActivePlayers.indexOf(n) + 1 : 0;

                return (
                  <div
                    key={`${n}-${i}`}
                    className={`flex flex-wrap sm:flex-nowrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-surface-inset border border-line-subtle min-w-0 overflow-hidden ${
                      isExcluded ? 'opacity-70' : ''
                    }`}
                  >
                    {isEditing ? (
                      <>
                        <input
                          type="text"
                          value={editingValue}
                          maxLength={20}
                          autoFocus
                          aria-label="새 이름"
                          onChange={(e) => setEditingValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                              e.preventDefault();
                              handleRenameSubmit(i);
                            } else if (e.key === 'Escape') {
                              setEditingIndex(-1);
                            }
                          }}
                          className="flex-1 min-w-0 min-h-[34px] px-2 rounded-lg bg-surface border border-accent text-xs sm:text-sm text-ink outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameSubmit(i)}
                          className="min-h-[34px] px-2.5 rounded-lg bg-accent text-accent-ink text-xs font-bold shrink-0 cursor-pointer"
                        >
                          저장
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingIndex(-1)}
                          className="min-h-[34px] px-2 rounded-lg border border-line text-ink-muted text-xs shrink-0 cursor-pointer"
                        >
                          취소
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5 flex-1 min-w-0">
                          {/* 1. Name */}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingIndex(i);
                              setEditingValue(n);
                            }}
                            aria-label={`${n} 이름 수정`}
                            className={`flex-1 min-w-[56px] min-h-[32px] text-left font-semibold text-xs sm:text-sm text-ink hover:text-accent flex items-center gap-1 truncate cursor-pointer ${
                              isExcluded ? 'line-through text-ink-muted' : ''
                            }`}
                          >
                            <span className="truncate">{n}</span>
                            <Pencil className="w-3 h-3 opacity-45 shrink-0" />
                          </button>

                          {/* 2. Rotation Number Select (Between Name and Position) */}
                          {assignedTeam >= 0 && !isExcluded && teamActivePlayers.length > 0 && (
                            <select
                              value={rotNumber}
                              aria-label={`${n} 로테이션 번호`}
                              onChange={(e) =>
                                onSwapRotation(assignedTeam, n, Number(e.target.value))
                              }
                              className={`w-[54px] sm:w-[60px] h-[32px] px-1 rounded-lg border text-[11px] sm:text-xs font-bold tabular-nums outline-none shrink-0 cursor-pointer ${
                                TEAM_ROT_STYLES[assignedTeam] ||
                                'bg-surface border-line text-ink'
                              }`}
                            >
                              {teamActivePlayers.map((_, k) => (
                                <option
                                  key={k}
                                  value={k + 1}
                                  className="bg-surface text-ink font-semibold"
                                >
                                  {k + 1}번
                                </option>
                              ))}
                            </select>
                          )}
                          {assignedTeam >= 0 && isExcluded && (
                            <span className="px-1.5 py-0.5 rounded-md bg-line/60 text-[10px] font-semibold text-ink-muted shrink-0">
                              제외됨
                            </span>
                          )}

                          {/* 3. Position Buttons */}
                          <div className="flex gap-1 shrink-0">
                            {(['G', 'F', 'C'] as const).map((k) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => onTogglePosition(i, k)}
                                className={`h-[32px] min-w-[26px] px-1.5 sm:px-2 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                                  currentPos === k
                                    ? 'bg-[#8b5cf6] border-[#8b5cf6] text-white'
                                    : 'bg-surface border-line text-ink-muted hover:text-ink'
                                }`}
                              >
                                {POS_LABELS[k][0]}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* 4. Team Assignment + Exclude/Restore + Delete */}
                        <div className="flex items-center justify-end gap-1 w-full sm:w-auto sm:pl-1.5 sm:border-l sm:border-line shrink-0">
                          {game.teams.map((teamMembers, t) => {
                            const active = teamMembers.includes(n);
                            return (
                              <button
                                key={t}
                                type="button"
                                onClick={() => onAssignTeam(t, n)}
                                className={`h-[30px] sm:h-[32px] min-w-[28px] px-2 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                                  active
                                    ? 'bg-accent border-accent text-accent-ink'
                                    : 'bg-surface border-line text-ink-muted hover:text-ink'
                                }`}
                              >
                                {TEAM_LETTERS[t]}
                              </button>
                            );
                          })}

                          {assignedTeam >= 0 && (
                            <button
                              type="button"
                              onClick={() => onToggleExclude(assignedTeam, n)}
                              className={`h-[30px] sm:h-[32px] px-2 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                isExcluded
                                  ? 'bg-accent/15 border-accent/60 text-accent'
                                  : 'bg-surface border-line text-ink-muted hover:border-[#f59e0b]/60 hover:text-ink'
                              }`}
                            >
                              {isExcluded ? '복귀' : '제외'}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onDeleteMember(i)}
                            aria-label={`${n} 명단에서 삭제`}
                            className="h-[30px] sm:h-[32px] w-[28px] flex items-center justify-center rounded-lg text-ink-muted hover:text-[#ef4444] hover:bg-[#dc2626]/10 shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
