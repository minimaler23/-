import { Undo2 } from 'lucide-react';
import { parsePlayerKey } from '../lib/constants';
import type { RecorderMode, StatKey } from '../types';

interface MobileActionDockProps {
  mode: RecorderMode;
  selectedKey: string | null;
  canUndo: boolean;
  onRecord: (stat: StatKey) => void;
  onUndo: () => void;
}

interface QuickBtn {
  key: StatKey;
  label: string;
  style: string;
}

interface QuickGroup {
  id: string;
  label?: string;
  wrapCls?: string;
  buttons: QuickBtn[];
}

const MADE_CLS = 'border-[#16a34a]/80 bg-[#16a34a]/18 text-[#16a34a]';
const MISS_CLS = 'border-[#dc2626]/70 bg-[#dc2626]/12 text-[#ef4444]';

const LITE_ROW_GROUPS: QuickGroup[] = [
  {
    id: '2pt',
    label: '2점',
    wrapCls: 'bg-[#2563eb]/10 border-[#2563eb]/30',
    buttons: [
      { key: '2m', label: '+2', style: MADE_CLS },
      { key: '2x', label: '2실', style: MISS_CLS },
    ],
  },
  {
    id: '3pt',
    label: '3점',
    wrapCls: 'bg-[#7c3aed]/10 border-[#7c3aed]/30',
    buttons: [
      { key: '3m', label: '+3', style: MADE_CLS },
      { key: '3x', label: '3실', style: MISS_CLS },
    ],
  },
  {
    id: 'ft',
    label: '자유투',
    wrapCls: 'bg-[#0e7490]/10 border-[#0e7490]/35',
    buttons: [
      { key: 'fm', label: '+1', style: MADE_CLS },
      { key: 'fx', label: '자실', style: MISS_CLS },
    ],
  },
  {
    id: 'foul',
    buttons: [
      { key: 'pf', label: '파울', style: 'border-line bg-surface-elevated text-ink' },
    ],
  },
];

// Full Record Mode: 7 + 7 layout requested by user
// Row 1: +1 자실 | +2 2실 | +3 3실 | 어시
const FULL_ROW1_GROUPS: QuickGroup[] = [
  {
    id: 'ft',
    label: '자유투',
    wrapCls: 'bg-[#0e7490]/10 border-[#0e7490]/35',
    buttons: [
      { key: 'fm', label: '+1', style: MADE_CLS },
      { key: 'fx', label: '자실', style: MISS_CLS },
    ],
  },
  {
    id: '2pt',
    label: '2점',
    wrapCls: 'bg-[#2563eb]/10 border-[#2563eb]/30',
    buttons: [
      { key: '2m', label: '+2', style: MADE_CLS },
      { key: '2x', label: '2실', style: MISS_CLS },
    ],
  },
  {
    id: '3pt',
    label: '3점',
    wrapCls: 'bg-[#7c3aed]/10 border-[#7c3aed]/30',
    buttons: [
      { key: '3m', label: '+3', style: MADE_CLS },
      { key: '3x', label: '3실', style: MISS_CLS },
    ],
  },
  {
    id: 'as',
    buttons: [
      { key: 'as', label: '어시', style: 'border-[#b45309]/70 bg-[#b45309]/18 text-ink' },
    ],
  },
];

// Row 2: 공리 수리 | 스틸 블록 | 턴오 파울 | 되돌리기
const FULL_ROW2_GROUPS: QuickGroup[] = [
  {
    id: 'reb',
    label: '리바운드',
    wrapCls: 'bg-[#0284c7]/10 border-[#0284c7]/30',
    buttons: [
      { key: 'or', label: '공리', style: 'border-[#0284c7]/70 bg-[#0284c7]/15 text-ink' },
      { key: 'dr', label: '수리', style: 'border-[#475569]/80 bg-[#475569]/20 text-ink' },
    ],
  },
  {
    id: 'def',
    label: '수비',
    wrapCls: 'bg-[#be185d]/8 border-[#be185d]/25',
    buttons: [
      { key: 'st', label: '스틸', style: 'border-[#be185d]/70 bg-[#be185d]/16 text-ink' },
      { key: 'bk', label: '블록', style: 'border-[#4338ca]/70 bg-[#4338ca]/18 text-ink' },
    ],
  },
  {
    id: 'err',
    label: '턴오·파울',
    wrapCls: 'bg-[#b91c1c]/10 border-[#b91c1c]/35',
    buttons: [
      { key: 'to', label: '턴오', style: 'border-[#b91c1c]/75 bg-[#b91c1c]/18 text-ink' },
      { key: 'pf', label: '파울', style: 'border-[#78716c]/80 bg-[#57534e]/25 text-ink' },
    ],
  },
];

interface QuickRecordButtonsProps {
  mode: RecorderMode;
  canUndo: boolean;
  onRecord: (stat: StatKey) => void;
  onUndo: () => void;
  tall?: boolean;
}

export function QuickRecordButtons({
  mode,
  canUndo,
  onRecord,
  onUndo,
  tall = false,
}: QuickRecordButtonsProps) {
  const isFull = mode === 'record';
  const row1Groups = isFull ? FULL_ROW1_GROUPS : LITE_ROW_GROUPS;
  const btnHeight = tall
    ? 'min-h-[44px] sm:min-h-[50px] [@media(max-height:520px)]:min-h-[38px]'
    : 'min-h-[42px] sm:min-h-[46px] [@media(max-height:520px)]:min-h-[36px]';

  const renderDivider = (key: string) => (
    <span
      key={key}
      aria-hidden="true"
      className="w-px self-stretch my-1 bg-ink-muted/35 shrink-0"
    />
  );

  const renderGroup = (g: QuickGroup) => (
    <div
      key={g.id}
      style={{ flexGrow: g.buttons.length }}
      className={`basis-0 flex items-stretch gap-1 min-w-0 ${
        g.wrapCls ? `p-0.5 rounded-xl border ${g.wrapCls}` : 'py-0.5'
      }`}
    >
      {g.buttons.map((btn) => (
        <button
          key={btn.key}
          type="button"
          onClick={() => onRecord(btn.key)}
          className={`flex-1 min-w-0 ${btnHeight} px-1 rounded-lg border font-extrabold text-xs sm:text-sm flex items-center justify-center active:scale-95 transition-transform cursor-pointer whitespace-nowrap ${btn.style}`}
        >
          {btn.label}
        </button>
      ))}
    </div>
  );

  const renderUndo = () => (
    <div key="undo" style={{ flexGrow: 1 }} className="basis-0 flex items-stretch py-0.5 min-w-0">
      <button
        type="button"
        onClick={onUndo}
        disabled={!canUndo}
        aria-label="되돌리기"
        title="되돌리기"
        className={`flex-1 min-w-0 ${btnHeight} rounded-lg border border-line bg-surface-inset disabled:opacity-35 text-ink flex items-center justify-center active:scale-95 transition-transform cursor-pointer`}
      >
        <Undo2 className="w-4 h-4" />
      </button>
    </div>
  );

  return (
    <div className="flex flex-col gap-1.5 [@media(max-height:520px)]:gap-1">
      {/* Row 1 */}
      <div className="flex items-stretch gap-1 sm:gap-1.5 w-full">
        {row1Groups.map((g, idx) => (
          <div
            key={g.id}
            style={{ flexGrow: g.buttons.length }}
            className="basis-0 flex items-stretch gap-1 sm:gap-1.5 min-w-0"
          >
            {idx > 0 && renderDivider(`d1-${g.id}`)}
            {renderGroup(g)}
          </div>
        ))}
        {!isFull && (
          <div style={{ flexGrow: 1 }} className="basis-0 flex items-stretch gap-1 sm:gap-1.5 min-w-0">
            {renderDivider('d1-undo')}
            {renderUndo()}
          </div>
        )}
      </div>

      {/* Row 2 (Full Record Mode): +1 자실 | 스틸 블록 | 파울 턴오 | 되돌리기 */}
      {isFull && (
        <div className="flex items-stretch gap-1 sm:gap-1.5 w-full">
          {FULL_ROW2_GROUPS.map((g, idx) => (
            <div
              key={g.id}
              style={{ flexGrow: g.buttons.length }}
              className="basis-0 flex items-stretch gap-1 sm:gap-1.5 min-w-0"
            >
              {idx > 0 && renderDivider(`d2-${g.id}`)}
              {renderGroup(g)}
            </div>
          ))}
          <div style={{ flexGrow: 1 }} className="basis-0 flex items-stretch gap-1 sm:gap-1.5 min-w-0">
            {renderDivider('d2-undo')}
            {renderUndo()}
          </div>
        </div>
      )}
    </div>
  );
}

export function MobileActionDock({
  mode,
  selectedKey,
  canUndo,
  onRecord,
  onUndo,
}: MobileActionDockProps) {
  const name = selectedKey ? parsePlayerKey(selectedKey).name : null;

  return (
    <div
      aria-label="빠른 기록 바"
      className="fixed bottom-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur-md border-t border-line px-2 sm:px-4 pt-1.5 [@media(max-height:520px)]:pt-1 pb-safe shadow-[0_-6px_24px_rgba(0,0,0,0.28)]"
    >
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between gap-2 px-0.5 mb-1 [@media(max-height:520px)]:mb-0.5">
          <span className="text-[11px] font-semibold truncate text-ink-muted">
            {name ? (
              <>
                선택: <b className="text-accent">{name}</b>
              </>
            ) : (
              '선수를 선택해 빠른 기록'
            )}
          </span>
        </div>

        <QuickRecordButtons
          mode={mode}
          canUndo={canUndo}
          onRecord={onRecord}
          onUndo={onUndo}
        />
      </div>
    </div>
  );
}

