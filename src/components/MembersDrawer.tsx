import { useState } from 'react';
import { ArrowDownToLine, ChevronDown, ChevronUp, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { POS_LABELS, TEAM_LETTERS } from '../lib/constants';
import { getPosition } from '../lib/stats';
import type { AppStore, Game, Position, RecorderMode } from '../types';

interface MembersDrawerProps {
  mode: RecorderMode;
  store: AppStore;
  game: Game;
  defaultOpen: boolean;
  otherModeMemberCount: number;
  onAddMembers: (rawText: string, pos: Position) => void;
  onImportOtherModeMembers: () => void;
  onRenameMember: (index: number, newName: string) => boolean;
  onTogglePosition: (index: number, pos: Exclude<Position, ''>) => void;
  onAssignTeam: (teamIndex: number, name: string) => void;
  onDeleteMember: (index: number) => void;
}

export function MembersDrawer({
  mode,
  store,
  game,
  defaultOpen,
  otherModeMemberCount,
  onAddMembers,
  onImportOtherModeMembers,
  onRenameMember,
  onTogglePosition,
  onAssignTeam,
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
              이름 옆의 {game.teams.map((_, t) => TEAM_LETTERS[t]).join('·')}를 눌러 팀을 정합니다. 이름을 누르면 수정됩니다.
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

          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleAdd();
              }}
              placeholder="이름 (쉼표로 여러 명)"
              aria-label="참여자 이름"
              className="flex-1 min-w-[140px] min-h-[42px] px-3 rounded-xl bg-surface-inset border border-line focus:border-accent text-sm text-ink outline-none"
            />
            <select
              value={pos}
              onChange={(e) => setPos(e.target.value as Position)}
              aria-label="포지션"
              className="min-h-[42px] px-2.5 rounded-xl bg-surface-inset border border-line text-sm text-ink outline-none"
            >
              <option value="">포지션</option>
              <option value="G">가드</option>
              <option value="F">포워드</option>
              <option value="C">센터</option>
            </select>
            <button
              type="button"
              onClick={handleAdd}
              className="min-h-[42px] px-4 rounded-xl bg-accent hover:opacity-90 text-accent-ink text-sm font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              추가
            </button>
          </div>

          {store.members.length === 0 ? (
            <p className="text-xs text-ink-muted py-3 text-center">등록된 멤버가 없습니다.</p>
          ) : (
            <div className="grid gap-1.5 sm:grid-cols-2">
              {store.members.map((n, i) => {
                const isEditing = editingIndex === i;
                const currentPos = getPosition(store, n);

                return (
                  <div
                    key={`${n}-${i}`}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-surface-inset border border-line-subtle"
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
                          className="flex-1 min-w-0 min-h-[36px] px-2 rounded-lg bg-surface border border-accent text-sm text-ink outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameSubmit(i)}
                          className="min-h-[36px] px-2.5 rounded-lg bg-accent text-accent-ink text-xs font-bold shrink-0 cursor-pointer"
                        >
                          저장
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingIndex(-1)}
                          className="min-h-[36px] px-2 rounded-lg border border-line text-ink-muted text-xs shrink-0 cursor-pointer"
                        >
                          취소
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingIndex(i);
                            setEditingValue(n);
                          }}
                          aria-label={`${n} 이름 수정`}
                          className="flex-1 min-w-0 min-h-[36px] text-left font-semibold text-sm text-ink hover:text-accent flex items-center gap-1 truncate cursor-pointer"
                        >
                          <span className="truncate">{n}</span>
                          <Pencil className="w-3 h-3 opacity-45 shrink-0" />
                        </button>

                        <div className="flex gap-1 shrink-0">
                          {(['G', 'F', 'C'] as const).map((k) => (
                            <button
                              key={k}
                              type="button"
                              onClick={() => onTogglePosition(i, k)}
                              className={`min-h-[34px] px-2 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                                currentPos === k
                                  ? 'bg-[#8b5cf6] border-[#8b5cf6] text-white'
                                  : 'bg-surface border-line text-ink-muted hover:text-ink'
                              }`}
                            >
                              {POS_LABELS[k][0]}
                            </button>
                          ))}
                        </div>

                        <div className="flex gap-1 pl-1.5 border-l border-line shrink-0">
                          {game.teams.map((teamMembers, t) => {
                            const active = teamMembers.includes(n);
                            return (
                              <button
                                key={t}
                                type="button"
                                onClick={() => onAssignTeam(t, n)}
                                className={`min-h-[34px] min-w-[30px] px-2 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                                  active
                                    ? 'bg-accent border-accent text-accent-ink'
                                    : 'bg-surface border-line text-ink-muted hover:text-ink'
                                }`}
                              >
                                {TEAM_LETTERS[t]}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() => onDeleteMember(i)}
                          aria-label={`${n} 명단에서 삭제`}
                          className="min-h-[34px] min-w-[32px] flex items-center justify-center rounded-lg text-ink-muted hover:text-[#ef4444] hover:bg-[#dc2626]/10 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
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
