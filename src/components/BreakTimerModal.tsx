import { useEffect, useRef, useState } from 'react';
import { Coffee, Pause, Play, Volume2, X } from 'lucide-react';
import { HALFTIME_BREAK_MS, QUARTER_BREAK_MS } from '../lib/constants';
import { playBuzzer } from '../lib/storage';
import { SevenSeg } from './SevenSeg';

export interface BreakTimerState {
  label: string;
  durationSec: number;
  nextQuarter: number | null;
}

interface BreakTimerModalProps {
  state: BreakTimerState | null;
  onStartNextQuarter: (nextQuarter: number) => void;
  onClose: () => void;
}

const QUARTER_BREAK_SEC = QUARTER_BREAK_MS / 1000;
const HALFTIME_BREAK_SEC = HALFTIME_BREAK_MS / 1000;

export function BreakTimerModal({
  state,
  onStartNextQuarter,
  onClose,
}: BreakTimerModalProps) {
  const [remainingMs, setRemainingMs] = useState<number>(0);
  const [running, setRunning] = useState<boolean>(false);
  const [presetSec, setPresetSec] = useState<number>(QUARTER_BREAK_SEC);
  const lastTickRef = useRef<number>(0);

  useEffect(() => {
    if (!state) return;
    setRemainingMs(state.durationSec * 1000);
    setPresetSec(state.durationSec);
    lastTickRef.current = Date.now();
    setRunning(true);
  }, [state]);

  useEffect(() => {
    if (!state || !running) return;
    lastTickRef.current = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;
      setRemainingMs((prev) => {
        const next = Math.max(0, prev - delta);
        if (next === 0 && prev > 0) {
          setRunning(false);
          playBuzzer();
        }
        return next;
      });
    }, 200);
    return () => window.clearInterval(id);
  }, [state, running]);

  if (!state) return null;

  const remainingSec = Math.ceil(Math.max(0, remainingMs) / 1000);
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const applyPreset = (sec: number) => {
    setPresetSec(sec);
    setRemainingMs(sec * 1000);
    lastTickRef.current = Date.now();
    setRunning(true);
  };

  const adjustSec = (deltaSec: number) => {
    setRemainingMs((prev) => Math.max(0, Math.min(3600000, prev + deltaSec * 1000)));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="쿼터 쉬는시간 타이머"
      className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-gradient-to-br from-[#0d1730] to-[#080c15] border border-[#26354d] rounded-3xl p-5 sm:p-6 flex flex-col items-center gap-4 text-white shadow-2xl">
        <div className="flex items-center justify-between w-full gap-2">
          <span className="flex items-center gap-2 text-sm sm:text-base font-extrabold text-[#fbbf24]">
            <Coffee className="w-4 h-4 shrink-0" />
            {state.label}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className={remainingSec <= 30 ? 'led-red' : 'led-amber'}>
          <SevenSeg
            value={formatted}
            label={`쉬는시간 ${mins}분 ${secs}초 남음`}
            className="h-24 sm:h-28"
          />
        </div>

        {remainingSec === 0 && (
          <div className="px-3 py-1 rounded-full bg-[#dc2626]/25 border border-[#ef4444]/60 text-[#fca5a5] text-xs font-extrabold">
            쉬는시간 종료! 다음 쿼터를 시작하세요
          </div>
        )}

        <div className="flex items-center gap-2 w-full">
          <button
            type="button"
            onClick={() => applyPreset(QUARTER_BREAK_SEC)}
            className={`flex-1 min-h-[40px] rounded-xl text-xs sm:text-sm font-bold border cursor-pointer transition-colors ${
              presetSec === QUARTER_BREAK_SEC
                ? 'bg-[#0ea5ff] border-[#0ea5ff] text-[#04111f]'
                : 'bg-white/10 border-white/15 text-white hover:bg-white/15'
            }`}
          >
            쿼터 휴식 2분
          </button>
          <button
            type="button"
            onClick={() => applyPreset(HALFTIME_BREAK_SEC)}
            className={`flex-1 min-h-[40px] rounded-xl text-xs sm:text-sm font-bold border cursor-pointer transition-colors ${
              presetSec === HALFTIME_BREAK_SEC
                ? 'bg-[#f59e0b] border-[#f59e0b] text-[#04111f]'
                : 'bg-white/10 border-white/15 text-white hover:bg-white/15'
            }`}
          >
            하프타임 15분
          </button>
          <button
            type="button"
            onClick={() => playBuzzer()}
            aria-label="버저 울리기"
            className="min-h-[40px] px-3 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center justify-center cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-1.5 w-full">
          {[
            { label: '−1분', delta: -60 },
            { label: '+1분', delta: 60 },
            { label: '−10초', delta: -10 },
            { label: '+10초', delta: 10 },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => adjustSec(item.delta)}
              className="min-h-[34px] px-3 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold tabular-nums cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2 w-full">
          <button
            type="button"
            onClick={() => {
              if (remainingMs <= 0) return;
              lastTickRef.current = Date.now();
              setRunning((v) => !v);
            }}
            disabled={remainingMs <= 0}
            className="flex-1 min-h-[48px] rounded-xl bg-[#16a34a] disabled:opacity-40 hover:bg-[#15803d] text-white font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {running ? '일시정지' : '계속'}
          </button>
          {state.nextQuarter ? (
            <button
              type="button"
              onClick={() => onStartNextQuarter(state.nextQuarter!)}
              className="flex-1 min-h-[48px] rounded-xl bg-[#0ea5ff] hover:bg-[#38bdf8] text-[#04111f] font-extrabold text-sm cursor-pointer"
            >
              {state.nextQuarter}Q 이동
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-sm cursor-pointer"
            >
              닫기
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
