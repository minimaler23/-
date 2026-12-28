import { Undo2 } from 'lucide-react';
import { parsePlayerKey } from '../lib/constants';
import type { StatKey } from '../types';

interface MobileActionDockProps {
  selectedKey: string | null;
  canUndo: boolean;
  onRecord: (stat: StatKey) => void;
  onUndo: () => void;
}

const QUICK_BUTTONS: { key: StatKey; label: string; style: string }[] = [
  {
    key: '2m',
    label: '+2',
    style: 'border-[#16a34a] bg-[#16a34a]/20 text-[#16a34a] dark:text-[#4ade80]',
  },
  {
    key: '2x',
    label: '2실',
    style: 'border-[#dc2626]/70 bg-[#dc2626]/12 text-[#dc2626] dark:text-[#fca5a5]',
  },
  {
    key: '3m',
    label: '+3',
    style: 'border-[#16a34a] bg-[#16a34a]/20 text-[#16a34a] dark:text-[#4ade80]',
  },
  {
    key: '3x',
    label: '3실',
    style: 'border-[#dc2626]/70 bg-[#dc2626]/12 text-[#dc2626] dark:text-[#fca5a5]',
  },
  {
    key: 'fm',
    label: '+1',
    style: 'border-[#16a34a] bg-[#16a34a]/20 text-[#16a34a] dark:text-[#4ade80]',
  },
  {
    key: 'fx',
    label: '자실',
    style: 'border-[#dc2626]/70 bg-[#dc2626]/12 text-[#dc2626] dark:text-[#fca5a5]',
  },
  {
    key: 'pf',
    label: '파울',
    style: 'border-line bg-surface-elevated text-ink',
  },
];

export function MobileActionDock({
  selectedKey,
  canUndo,
  onRecord,
  onUndo,
}: MobileActionDockProps) {
  const name = selectedKey ? parsePlayerKey(selectedKey).name : null;

  return (
    <div
      aria-label="빠른 기록 바"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur-md border-t border-line px-2 pt-1.5 pb-safe shadow-[0_-6px_24px_rgba(0,0,0,0.28)]"
    >
      <div className="flex items-center justify-between gap-2 px-1 mb-1">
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
      <div className="grid grid-cols-8 gap-1">
        {QUICK_BUTTONS.map((btn) => (
          <button
            key={btn.key}
            type="button"
            onClick={() => onRecord(btn.key)}
            className={`min-h-[44px] rounded-lg border font-extrabold text-xs flex items-center justify-center active:scale-95 transition-transform cursor-pointer whitespace-nowrap ${btn.style}`}
          >
            {btn.label}
          </button>
        ))}
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="되돌리기"
          className="min-h-[44px] rounded-lg border border-line bg-surface-inset disabled:opacity-35 text-ink flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
        >
          <Undo2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
