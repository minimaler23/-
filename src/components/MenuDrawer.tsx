import { useRef, useState, useEffect } from 'react';
import {
  BarChart3,
  ClipboardCopy,
  Download,
  FileSpreadsheet,
  Image as ImageIcon,
  MessageSquare,
  Moon,
  Send,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Game, GameMode, ThemeMode } from '../types';
import { DateTimeField } from './GameInfoInput';
import { PWAInstallButton } from './PWAInstallButton';

interface MenuDrawerProps {
  game: Game;
  hasClock: boolean;
  autoShot: boolean;
  showTimeout: boolean;
  theme: ThemeMode;
  onCopyLedger: () => void;
  onCopyResult: () => void;
  onCopySummary: () => void;
  onCopyImage: () => void;
  onOpenStats: () => void;
  onToggleAutoShot: () => void;
  onToggleShowTimeout: () => void;
  onToggleTheme: () => void;
  onPlaceChange: (place: string) => void;
  onDateChange: (date: string) => void;
  onModeChange: (mode: GameMode) => void;
  onExportExcel: () => void;
  onBackup: () => void;
  onRestoreFile: (file: File) => void;
  onDeleteGame: () => void;
}

export function MenuDrawer({
  game,
  hasClock,
  autoShot,
  showTimeout,
  theme,
  onCopyLedger,
  onCopyResult,
  onCopySummary,
  onCopyImage,
  onOpenStats,
  onToggleAutoShot,
  onToggleShowTimeout,
  onToggleTheme,
  onPlaceChange,
  onDateChange,
  onModeChange,
  onExportExcel,
  onBackup,
  onRestoreFile,
  onDeleteGame,
}: MenuDrawerProps) {
  const [armedDelete, setArmedDelete] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setArmedDelete(false);
  }, [game]);

  useEffect(() => {
    if (!armedDelete) return;
    const id = window.setTimeout(() => setArmedDelete(false), 4000);
    return () => window.clearTimeout(id);
  }, [armedDelete]);

  const handleDeleteClick = () => {
    if (!armedDelete) {
      setArmedDelete(true);
      return;
    }
    setArmedDelete(false);
    onDeleteGame();
  };

  return (
    <section
      aria-label="더보기 메뉴"
      className="bg-surface border border-line rounded-2xl p-2.5 sm:p-4 grid grid-cols-2 gap-2 sm:gap-2.5 w-full min-w-0 overflow-hidden"
    >
      <button
        type="button"
        onClick={onCopyLedger}
        className="col-span-2 min-w-0 min-h-[44px] px-3 sm:px-4 rounded-xl bg-accent hover:opacity-90 text-accent-ink font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer"
      >
        <Send className="w-4 h-4 shrink-0" />
        <span className="truncate">
          누적 시트용 복사<span className="hidden sm:inline"> (공유 시트에 붙이기)</span>
        </span>
      </button>

      <button
        type="button"
        onClick={onCopyResult}
        className="col-span-2 min-w-0 min-h-[42px] px-3 sm:px-4 rounded-xl bg-surface-elevated hover:border-accent/60 border border-line text-xs sm:text-sm font-semibold text-ink flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer"
      >
        <ClipboardCopy className="w-4 h-4 text-accent shrink-0" />
        <span className="truncate">
          이 경기 결과 복사<span className="hidden sm:inline"> (스프레드시트용)</span>
        </span>
      </button>

      <button
        type="button"
        onClick={onCopySummary}
        className="col-span-1 min-w-0 min-h-[42px] px-2 sm:px-3 rounded-xl bg-surface-elevated hover:border-accent/60 border border-line text-xs sm:text-sm font-semibold text-ink flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer"
      >
        <MessageSquare className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#16a34a] shrink-0" />
        <span className="truncate">요약 복사</span>
      </button>

      <button
        type="button"
        onClick={onCopyImage}
        className="col-span-1 min-w-0 min-h-[42px] px-2 sm:px-3 rounded-xl bg-surface-elevated hover:border-accent/60 border border-line text-xs sm:text-sm font-semibold text-ink flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer"
      >
        <ImageIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#f59e0b] shrink-0" />
        <span className="truncate">점수 이미지</span>
      </button>

      <button
        type="button"
        onClick={onOpenStats}
        className="col-span-2 min-w-0 min-h-[42px] px-3 sm:px-4 rounded-xl bg-surface-elevated hover:border-accent/60 border border-line text-xs sm:text-sm font-semibold text-ink flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer"
      >
        <BarChart3 className="w-4 h-4 text-[#8b5cf6] shrink-0" />
        <span className="truncate">누적 통계 보기</span>
      </button>

      <button
        type="button"
        onClick={onToggleTheme}
        className="col-span-2 min-w-0 min-h-[40px] px-2 sm:px-3 rounded-xl bg-surface-inset hover:bg-surface-elevated border border-line text-xs sm:text-sm font-semibold text-ink flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer"
      >
        {theme === 'dark' ? (
          <>
            <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#fbbf24] shrink-0" />
            <span className="truncate">라이트 모드</span>
          </>
        ) : (
          <>
            <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-accent shrink-0" />
            <span className="truncate">다크 모드</span>
          </>
        )}
      </button>

      {hasClock && (
        <button
          type="button"
          onClick={onToggleAutoShot}
          className={`col-span-1 min-w-0 min-h-[40px] px-2 sm:px-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center cursor-pointer ${
            autoShot
              ? 'bg-accent/15 border-accent text-accent'
              : 'bg-surface-inset border-line text-ink-muted'
          }`}
        >
          <span className="truncate">24초 자동: {autoShot ? 'ON' : 'OFF'}</span>
        </button>
      )}

      <button
        type="button"
        onClick={onToggleShowTimeout}
        className={`${hasClock ? 'col-span-1' : 'col-span-2'} min-w-0 min-h-[40px] px-2 sm:px-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center cursor-pointer ${
          showTimeout
            ? 'bg-accent/15 border-accent text-accent'
            : 'bg-surface-inset border-line text-ink-muted'
        }`}
      >
        <span className="truncate">작전타임: {showTimeout ? 'ON' : 'OFF'}</span>
      </button>

      <label className="col-span-2 min-w-0 flex flex-col gap-1">
        <span className="text-[11px] sm:text-xs text-ink-muted">장소 (점수 이미지에 표시)</span>
        <input
          type="text"
          defaultValue={game.place || ''}
          key={`place-${game.date}-${game.place}`}
          maxLength={30}
          placeholder="예: OO체육관"
          onBlur={(e) => onPlaceChange(e.target.value.trim())}
          className="w-full min-w-0 h-[38px] px-3 rounded-xl bg-surface-inset border border-line focus:border-accent text-xs sm:text-sm text-ink outline-none"
        />
      </label>

      <div className="col-span-2 min-w-0 flex flex-col gap-1">
        <span className="text-[11px] sm:text-xs text-ink-muted">날짜·시간</span>
        <DateTimeField value={game.date} onChange={onDateChange} />
      </div>

      <label className="col-span-2 min-w-0 flex flex-col gap-1">
        <span className="text-[11px] sm:text-xs text-ink-muted">경기 방식</span>
        <select
          value={game.mode || '2'}
          onChange={(e) => onModeChange(e.target.value as GameMode)}
          aria-label="경기 방식"
          className="w-full min-w-0 h-[38px] px-3 rounded-xl bg-surface-inset border border-line focus:border-accent text-xs sm:text-sm text-ink outline-none"
        >
          <option value="2">2팀 경기</option>
          <option value="3m">3파전: 2팀씩 맞대결</option>
          <option value="3q">3파전: 쿼터마다 교대</option>
        </select>
      </label>

      <button
        type="button"
        onClick={onExportExcel}
        className="col-span-1 min-w-0 min-h-[44px] px-2 sm:px-3 py-1.5 rounded-xl bg-surface-inset hover:bg-surface-elevated border border-line text-xs sm:text-sm font-semibold text-ink flex flex-col items-center justify-center cursor-pointer"
      >
        <span className="flex items-center gap-1 sm:gap-1.5 max-w-full">
          <FileSpreadsheet className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#16a34a] shrink-0" />
          <span className="truncate">엑셀 저장</span>
        </span>
        <span className="text-[10px] sm:text-[11px] font-normal text-ink-muted truncate max-w-full">
          모든 경기 · 시트별
        </span>
      </button>

      <button
        type="button"
        onClick={onBackup}
        className="col-span-1 min-w-0 min-h-[44px] px-2 sm:px-3 rounded-xl bg-surface-inset hover:bg-surface-elevated border border-line text-xs sm:text-sm font-semibold text-ink flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-accent shrink-0" />
        <span className="truncate">백업 저장</span>
      </button>

      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="col-span-1 min-w-0 min-h-[42px] px-2 sm:px-3 rounded-xl bg-surface-inset hover:bg-surface-elevated border border-line text-xs sm:text-sm font-semibold text-ink flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer"
      >
        <Upload className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-soft shrink-0" />
        <span className="truncate">백업 불러오기</span>
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onRestoreFile(file);
          e.target.value = '';
        }}
      />

      <button
        type="button"
        onClick={handleDeleteClick}
        className={`col-span-1 min-w-0 min-h-[42px] px-2 sm:px-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer transition-colors ${
          armedDelete
            ? 'bg-[#dc2626] border-[#dc2626] text-white'
            : 'bg-surface-inset border-line text-[#ef4444] hover:bg-[#dc2626]/12 hover:border-[#dc2626]/50'
        }`}
      >
        <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
        <span className="truncate">{armedDelete ? '다시 눌러 삭제' : '경기 삭제'}</span>
      </button>

      <div className="col-span-2 flex justify-center pt-0.5">
        <PWAInstallButton compact />
      </div>
    </section>
  );
}
