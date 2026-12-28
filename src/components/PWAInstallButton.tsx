import { Download, Share } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { canInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (canInstall) {
    return (
      <button
        type="button"
        onClick={() => void promptInstall()}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent/15 hover:bg-accent/25 border border-accent/50 text-accent font-semibold cursor-pointer whitespace-nowrap ${
          compact ? 'min-h-[38px] px-3 text-xs' : 'min-h-[44px] px-5 text-sm'
        }`}
      >
        <Download className="w-4 h-4" />
        앱으로 설치하기
      </button>
    );
  }

  if (isIOS) {
    return (
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => setShowIOSGuide((v) => !v)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-surface-elevated hover:bg-surface border border-line text-ink font-medium cursor-pointer whitespace-nowrap ${
            compact ? 'min-h-[38px] px-3 text-xs' : 'min-h-[42px] px-4 text-xs'
          }`}
        >
          <Share className="w-3.5 h-3.5 text-accent" />
          홈 화면에 추가 안내
        </button>
        {showIOSGuide && (
          <p className="text-xs text-ink-soft text-center bg-surface border border-line rounded-xl px-3 py-2 max-w-xs">
            Safari 하단 공유 버튼 → <b>홈 화면에 추가</b>를 선택하면 오프라인 앱으로 설치됩니다.
          </p>
        )}
      </div>
    );
  }

  return null;
}
