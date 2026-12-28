import { useEffect, useState } from 'react';
import { Pause, Play, Timer, Volume2, X } from 'lucide-react';
import { playBuzzer } from '../lib/storage';
import { SevenSeg } from './SevenSeg';

interface TimeoutModalProps {
  open: boolean;
  teamName: string;
  initialSeconds: 60 | 30;
  onClose: () => void;
}

export function TimeoutModal({ open, teamName, initialSeconds, onClose }: TimeoutModalProps) {
  const [remaining, setRemaining] = useState<number>(initialSeconds);
  const [running, setRunning] = useState<boolean>(true);

  useEffect(() => {
    if (open) {
      setRemaining(initialSeconds);
      setRunning(true);
    }
  }, [open, initialSeconds]);

  useEffect(() => {
    if (!open || !running) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playBuzzer();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, running]);

  if (!open) return null;

  const formatted = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="작전타임 타이머"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm bg-gradient-to-br from-[#0d1730] to-[#080c15] border border-[#26354d] rounded-3xl p-6 flex flex-col items-center gap-5 text-white">
        <div className="flex items-center justify-between w-full">
          <span className="flex items-center gap-1.5 text-sm font-bold text-[#0ea5ff]">
            <Timer className="w-4 h-4" />
            작전타임 · {teamName}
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

        <div className={remaining <= 10 ? 'led-red' : 'led-amber'}>
          <SevenSeg value={formatted} label={`작전타임 ${remaining}초 남음`} className="h-24" />
        </div>

        <div className="flex items-center gap-2 w-full">
          <button
            type="button"
            onClick={() => {
              setRemaining(60);
              setRunning(true);
            }}
            className={`flex-1 min-h-[42px] rounded-xl text-xs font-bold border cursor-pointer ${
              initialSeconds === 60 && remaining > 30
                ? 'bg-[#0ea5ff] border-[#0ea5ff] text-[#04111f]'
                : 'bg-white/10 border-white/15 text-white'
            }`}
          >
            60초
          </button>
          <button
            type="button"
            onClick={() => {
              setRemaining(30);
              setRunning(true);
            }}
            className={`flex-1 min-h-[42px] rounded-xl text-xs font-bold border cursor-pointer ${
              remaining <= 30 && remaining > 0
                ? 'bg-[#0ea5ff] border-[#0ea5ff] text-[#04111f]'
                : 'bg-white/10 border-white/15 text-white'
            }`}
          >
            30초
          </button>
          <button
            type="button"
            onClick={() => playBuzzer()}
            className="min-h-[42px] px-3 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-2 w-full">
          <button
            type="button"
            onClick={() => setRunning((v) => !v)}
            disabled={remaining === 0}
            className="flex-1 min-h-[48px] rounded-xl bg-[#16a34a] disabled:opacity-40 hover:bg-[#15803d] text-white font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {running ? '일시정지' : '계속'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[48px] rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-sm cursor-pointer"
          >
            종료
          </button>
        </div>
      </div>
    </div>
  );
}
