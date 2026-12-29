import { useEffect, useRef, useState, type ReactNode } from 'react';

interface TapAdjustButtonProps {
  onAdjust: (delta: 1 | -1) => void;
  ariaLabel: string;
  className?: string;
  title?: string;
  children: ReactNode;
}

interface TouchGestureState {
  active: boolean;
  startTime: number;
  startX: number;
  startY: number;
  maxTouches: number;
  moved: boolean;
}

const EMPTY_GESTURE: TouchGestureState = {
  active: false,
  startTime: 0,
  startX: 0,
  startY: 0,
  maxTouches: 0,
  moved: false,
};

export function TapAdjustButton({
  onAdjust,
  ariaLabel,
  className = '',
  title = '탭 +1 · 두 손가락 탭 −1',
  children,
}: TapAdjustButtonProps) {
  const gestureRef = useRef<TouchGestureState>({ ...EMPTY_GESTURE });
  const lastTouchEndRef = useRef<number>(0);
  const pulseTimerRef = useRef<number | null>(null);
  const [pulse, setPulse] = useState<{ id: number; delta: 1 | -1 } | null>(null);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  const trigger = (delta: 1 | -1) => {
    onAdjust(delta);
    try {
      navigator.vibrate?.(delta > 0 ? 10 : 18);
    } catch {
      // Vibration API unavailable
    }
    setPulse((prev) => ({ id: (prev?.id || 0) + 1, delta }));
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    pulseTimerRef.current = window.setTimeout(() => setPulse(null), 420);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const g = gestureRef.current;
    if (!g.active) {
      const first = e.touches[0];
      gestureRef.current = {
        active: true,
        startTime: Date.now(),
        startX: first ? first.clientX : 0,
        startY: first ? first.clientY : 0,
        maxTouches: e.touches.length,
        moved: false,
      };
    } else if (e.touches.length > g.maxTouches) {
      g.maxTouches = e.touches.length;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const g = gestureRef.current;
    if (!g.active || g.moved) return;
    const first = e.touches[0];
    if (!first) return;
    const dx = first.clientX - g.startX;
    const dy = first.clientY - g.startY;
    if (dx * dx + dy * dy > 28 * 28) {
      g.moved = true;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const g = gestureRef.current;
    if (!g.active) return;
    // Wait until all fingers are lifted so a 2-finger tap never fires +1 first
    if (e.touches.length > 0) return;

    const elapsed = Date.now() - g.startTime;
    const maxTouches = g.maxTouches;
    const moved = g.moved;
    gestureRef.current = { ...EMPTY_GESTURE };
    lastTouchEndRef.current = Date.now();

    if (moved || elapsed > 650) return;
    trigger(maxTouches >= 2 ? -1 : 1);
  };

  const handleTouchCancel = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    gestureRef.current = { ...EMPTY_GESTURE };
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    // Ignore synthetic click immediately following touch handling
    if (Date.now() - lastTouchEndRef.current < 500) return;
    trigger(e.shiftKey ? -1 : 1);
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    trigger(-1);
  };

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      title={title}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      className={`relative touch-none select-none cursor-pointer transition-transform active:scale-[0.97] ${className}`}
    >
      {children}
      {pulse && (
        <span
          key={pulse.id}
          aria-hidden="true"
          className={`pointer-events-none absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md text-xs sm:text-sm font-black tabular-nums leading-none shadow-lg ${
            pulse.delta > 0
              ? 'bg-[#22c55e] text-[#052e16]'
              : 'bg-[#ef4444] text-white'
          }`}
        >
          {pulse.delta > 0 ? '+1' : '−1'}
        </span>
      )}
    </button>
  );
}
