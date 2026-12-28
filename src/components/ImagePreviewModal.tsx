import { Download, X } from 'lucide-react';
import { downloadBlob } from '../lib/storage';

interface ImagePreviewModalProps {
  dataUrl: string | null;
  onClose: () => void;
}

export function ImagePreviewModal({ dataUrl, onClose }: ImagePreviewModalProps) {
  if (!dataUrl) return null;

  const handleDownload = () => {
    fetch(dataUrl)
      .then((res) => res.blob())
      .then((blob) => downloadBlob(blob, '농구기록_점수표.png'))
      .catch(() => {});
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="쿼터별 점수 이미지"
      className="fixed inset-0 z-50 bg-canvas/95 overflow-auto p-4"
    >
      <div className="max-w-2xl mx-auto flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-bold text-ink">쿼터별 점수 이미지</h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="min-h-[40px] px-3 rounded-xl bg-accent text-accent-ink text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              저장
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3 rounded-xl bg-surface border border-line text-ink text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
              닫기
            </button>
          </div>
        </div>
        <p className="text-xs sm:text-sm text-ink-soft">
          자동 복사가 지원되지 않는 환경입니다. 아래 이미지를 길게 눌러 복사/저장하거나 저장 버튼을 누르세요.
        </p>
        <img
          src={dataUrl}
          alt="쿼터별 점수 카드"
          className="w-full rounded-2xl border border-line"
        />
      </div>
    </div>
  );
}
