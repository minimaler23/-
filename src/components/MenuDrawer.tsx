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
import { PWAInstallButton } from './PWAInstallButton';

interface MenuDrawerProps {
  game: Game;
  hasClock: boolean;
  autoShot: boolean;
  theme: ThemeMode;
  onCopyLedger: () => void;
  onCopyResult: () => void;
  onCopySummary: () => void;
  onCopyImage: () => void;
  onOpenStats: () => void;
  onToggleAutoShot: () => void;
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
  theme,
  onCopyLedger,
  onCopyResult,
  onCopySummary,
  onCopyImage,
  onOpenStats,
  onToggleAutoShot,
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
      className="bg-surface border border-line rounded-2xl p-3 sm:p-4 grid grid-cols-2 gap-2.5"
    >
      <button
        type="button"
        onClick={onCopyLedger}
        className="col-span-2 min-h-[46px] px-4 rounded-xl bg-accent hover:opacity-90 text-accent-ink font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
      >
        <Send className="w-4 h-4" />
        누적 시트용 복사 (공유 시트에 붙이기)
      </button>

      <button
        type="button"
        onClick={onCopyResult}
        className="col-span-2 min-h-[44px] px-4 rounded-xl bg-surface-elevated hover:border-accent/60 border border-line text-sm font-semibold text-ink flex items-center justify-center gap-2 cursor-pointer"
      >
        <ClipboardCopy className="w-4 h-4 text-accent" />
        이 경기 결과 복사 (스프레드시트용)
      </button>

      <button
        type="button"
        onClick={onCopySummary}
        className="col-span-2 sm:col-span-1 min-h-[44px] px-4 rounded-xl bg-surface-elevated hover:border-accent/60 border border-line text-sm font-semibold text-ink flex items-center justify-center gap-2 cursor-pointer"
      >
        <MessageSquare className="w-4 h-4 text-[#16a34a]" />
        결과 요약 복사 (단톡방용)
      </button>

      <button
        type="button"
        onClick={onCopyImage}
        className="col-span-2 sm:col-span-1 min-h-[44px] px-4 rounded-xl bg-surface-elevated hover:border-accent/60 border border-line text-sm font-semibold text-ink flex items-center justify-center gap-2 cursor-pointer"
      >
        <ImageIcon className="w-4 h-4 text-[#f59e0b]" />
        쿼터별 점수 이미지 복사
      </button>

      <button
        type="button"
        onClick={onOpenStats}
        className="col-span-2 min-h-[44px] px-4 rounded-xl bg-surface-elevated hover:border-accent/60 border border-line text-sm font-semibold text-ink flex items-center justify-center gap-2 cursor-pointer"
      >
        <BarChart3 className="w-4 h-4 text-[#8b5cf6]" />
        누적 통계 보기
      </button>

      <button
        type="button"
        onClick={onToggleTheme}
        className={`${hasClock ? 'col-span-1' : 'col-span-2'} min-h-[42px] px-3 rounded-xl bg-surface-inset hover:bg-surface-elevated border border-line text-xs sm:text-sm font-semibold text-ink flex items-center justify-center gap-1.5 cursor-pointer`}
      >
        {theme === 'dark' ? (
          <>
            <Sun className="w-4 h-4 text-[#fbbf24]" />
            라이트 모드로 전환
          </>
        ) : (
          <>
            <Moon className="w-4 h-4 text-accent" />
            다크 모드로 전환
          </>
        )}
      </button>

      {hasClock && (
        <button
          type="button"
          onClick={onToggleAutoShot}
          className={`min-h-[42px] px-3 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer ${
            autoShot
              ? 'bg-accent/15 border-accent text-accent'
              : 'bg-surface-inset border-line text-ink-muted'
          }`}
        >
          24초 자동 리셋: {autoShot ? 'ON' : 'OFF'}
        </button>
      )}

      <label className="col-span-2 sm:col-span-1 flex flex-col gap-1">
        <span className="text-xs text-ink-muted">장소 (점수 이미지에 표시)</span>
        <input
          type="text"
          defaultValue={game.place || ''}
          key={`place-${game.date}-${game.place}`}
          maxLength={30}
          placeholder="예: OO체육관"
          onBlur={(e) => onPlaceChange(e.target.value.trim())}
          className="w-full min-h-[42px] px-3 rounded-xl bg-surface-inset border border-line focus:border-accent text-sm text-ink outline-none"
        />
      </label>

      <label className="col-span-2 sm:col-span-1 flex flex-col gap-1">
        <span className="text-xs text-ink-muted">날짜·시간</span>
        <input
          type="datetime-local"
          value={game.date}
          onChange={(e) => onDateChange(e.target.value)}
          className="w-full min-h-[42px] px-3 rounded-xl bg-surface-inset border border-line focus:border-accent text-sm text-ink outline-none tabular-nums"
        />
      </label>

      <label className="col-span-2 flex flex-col gap-1">
        <span className="text-xs text-ink-muted">경기 방식</span>
        <select
          value={game.mode || '2'}
          onChange={(e) => onModeChange(e.target.value as GameMode)}
          aria-label="경기 방식"
          className="w-full min-h-[42px] px-3 rounded-xl bg-surface-inset border border-line focus:border-accent text-sm text-ink outline-none"
        >
          <option value="2">2팀 경기</option>
          <option value="3m">3파전: 2팀씩 맞대결</option>
          <option value="3q">3파전: 쿼터마다 교대</option>
        </select>
      </label>

      <button
        type="button"
        onClick={onExportExcel}
        className="min-h-[48px] px-3 py-2 rounded-xl bg-surface-inset hover:bg-surface-elevated border border-line text-sm font-semibold text-ink flex flex-col items-center justify-center cursor-pointer"
      >
        <span className="flex items-center gap-1.5">
          <FileSpreadsheet className="w-4 h-4 text-[#16a34a]" />
          엑셀로 저장
        </span>
        <span className="text-[11px] font-normal text-ink-muted">모든 경기 · 시트별</span>
      </button>

      <button
        type="button"
        onClick={onBackup}
        className="min-h-[48px] px-3 py-2 rounded-xl bg-surface-inset hover:bg-surface-elevated border border-line text-sm font-semibold text-ink flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <Download className="w-4 h-4 text-accent" />
        백업 저장
      </button>

      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="min-h-[46px] px-3 rounded-xl bg-surface-inset hover:bg-surface-elevated border border-line text-sm font-semibold text-ink flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <Upload className="w-4 h-4 text-ink-soft" />
        백업 불러오기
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
        className={`min-h-[46px] px-3 rounded-xl border text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
          armedDelete
            ? 'bg-[#dc2626] border-[#dc2626] text-white'
            : 'bg-surface-inset border-line text-[#ef4444] hover:bg-[#dc2626]/12 hover:border-[#dc2626]/50'
        }`}
      >
        <Trash2 className="w-4 h-4" />
        {armedDelete ? '한 번 더 누르면 삭제' : '경기 삭제'}
      </button>

      <div className="col-span-2 flex justify-center pt-1">
        <PWAInstallButton compact />
      </div>
    </section>
  );
}
