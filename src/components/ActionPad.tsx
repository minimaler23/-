import { Check, Undo2, X } from 'lucide-react';
import { MODE_CONFIGS, parsePlayerKey } from '../lib/constants';
import type { ActionDef, RecorderMode, StatKey } from '../types';

interface ActionPadProps {
  mode: RecorderMode;
  selectedKey: string | null;
  statusMessage: string | null;
  canUndo: boolean;
  onRecord: (stat: StatKey) => void;
  onUndo: () => void;
}

const SCORE_TAG: Partial<Record<StatKey, string>> = {
  '2m': '+2',
  '3m': '+3',
  fm: '+1',
};

export function ActionPad({
  mode,
  selectedKey,
  statusMessage,
  canUndo,
  onRecord,
  onUndo,
}: ActionPadProps) {
  const cfg = MODE_CONFIGS[mode];
  const actions = cfg.actions;
  const selectedName = selectedKey ? parsePlayerKey(selectedKey).name : null;

  const renderActionBtn = (
    action: ActionDef,
    displayLabel: string,
    extraClass = '',
    compact = false
  ) => {
    const isMade = action.key.endsWith('m');
    const isMiss = action.key.endsWith('x');
    const scoreTag = SCORE_TAG[action.key];

    const tintStyle = isMade
      ? 'border-[#16a34a] bg-[#16a34a]/14 hover:bg-[#16a34a]/24 text-ink'
      : isMiss
        ? 'border-[#dc2626] bg-[#dc2626]/12 hover:bg-[#dc2626]/22 text-ink'
        : 'border-line bg-surface-elevated hover:border-accent text-ink';

    return (
      <button
        key={action.key}
        type="button"
        onClick={() => onRecord(action.key)}
        style={!isMade && !isMiss ? { borderColor: action.color, backgroundColor: `${action.color}24` } : undefined}
        className={`relative ${
          compact
            ? 'min-h-[50px] sm:min-h-[54px] px-2 py-2 text-xs sm:text-sm border'
            : 'min-h-[56px] sm:min-h-[60px] px-2 py-2 text-sm sm:text-base border-2'
        } rounded-xl font-bold flex items-center justify-center gap-0.5 sm:gap-1 whitespace-nowrap active:scale-[0.97] transition-all cursor-pointer ${tintStyle} ${extraClass}`}
      >
        {isMade && <Check className={compact ? 'w-3.5 h-3.5 text-[#16a34a] shrink-0' : 'w-4 h-4 text-[#16a34a] shrink-0'} />}
        {isMiss && <X className={compact ? 'w-3.5 h-3.5 text-[#dc2626] shrink-0' : 'w-4 h-4 text-[#dc2626] shrink-0'} />}
        <span>{displayLabel}</span>
        {scoreTag && (
          <span className={`${compact ? 'text-[10px]' : 'text-[11px]'} font-extrabold text-[#16a34a] font-mono tabular-nums ml-0.5`}>
            {scoreTag}
          </span>
        )}
        <span className="hidden md:inline text-[10px] opacity-50 font-mono ml-0.5">
          {action.shortcut}
        </span>
      </button>
    );
  };

  const shotGroups: { title: string; made: ActionDef; miss: ActionDef }[] = [
    { title: '2점', made: actions[0], miss: actions[1] },
    { title: '3점', made: actions[2], miss: actions[3] },
    { title: '자유투', made: actions[4], miss: actions[5] },
  ];

  const isCompact = !cfg.hasFullStats;

  return (
    <div
      className={`bg-surface border border-accent/80 rounded-2xl flex flex-col min-w-0 ${
        isCompact ? 'p-2.5 sm:p-3 gap-2.5' : 'p-3 gap-3'
      }`}
    >
      <div className={`text-center min-h-[18px] ${isCompact ? 'text-xs' : 'text-sm'}`}>
        {statusMessage ? (
          <span className="text-[#d97706] dark:text-[#fbbf24] font-semibold">⚠ {statusMessage}</span>
        ) : selectedName ? (
          <span className="text-ink">
            <b className="text-accent">{selectedName}</b> 선수 기록
          </span>
        ) : (
          <span className="text-ink-muted">먼저 선수를 선택하세요</span>
        )}
      </div>

      {cfg.hasFullStats ? (
        <div className="grid grid-cols-2 gap-2">
          {shotGroups.map((g) => (
            <div
              key={g.title}
              className="bg-surface-inset border border-line-subtle rounded-xl p-2 text-center"
            >
              <div className="text-xs font-bold text-ink-soft mb-1.5">{g.title}</div>
              <div className="grid grid-cols-2 gap-1.5">
                {renderActionBtn(g.made, '성공')}
                {renderActionBtn(g.miss, '실패')}
              </div>
            </div>
          ))}

          <div className="bg-surface-inset border border-line-subtle rounded-xl p-2 text-center">
            <div className="text-xs font-bold text-ink-soft mb-1.5">리바운드</div>
            <div className="grid grid-cols-2 gap-1.5">
              {renderActionBtn(actions[6], '공격')}
              {renderActionBtn(actions[7], '수비')}
            </div>
          </div>

          <div className="col-span-2 grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            {actions.slice(8).map((a, idx) =>
              renderActionBtn(a, a.label, idx === 4 ? 'col-span-2 sm:col-span-1' : '')
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2">
          {shotGroups.map((g) => (
            <div
              key={g.title}
              className="bg-surface-inset border border-line-subtle rounded-xl p-2 text-center"
            >
              <div className="text-xs font-bold text-ink-soft mb-1.5">{g.title}</div>
              <div className="grid grid-cols-2 gap-1.5">
                {renderActionBtn(g.made, '성공', '', true)}
                {renderActionBtn(g.miss, '실패', '', true)}
              </div>
            </div>
          ))}

          <div className="bg-surface-inset border border-line-subtle rounded-xl p-2 flex flex-col justify-between">
            <div className="text-xs font-bold text-ink-soft mb-1.5 text-center">파울</div>
            {renderActionBtn(actions[6], '파울', 'w-full text-sm', true)}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          className={`${
            isCompact ? 'min-h-[40px] px-3.5 text-xs sm:text-sm' : 'min-h-[44px] px-4 text-sm'
          } rounded-xl bg-surface-inset hover:bg-surface-elevated disabled:opacity-40 disabled:cursor-not-allowed border border-line font-semibold text-ink flex items-center gap-1.5 whitespace-nowrap cursor-pointer`}
        >
          <Undo2 className={isCompact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
          되돌리기 (Z)
        </button>
      </div>
    </div>
  );
}
