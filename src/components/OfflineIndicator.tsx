import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="bg-[#78350f]/90 border-b border-[#d97706]/50 text-[#fef3c7] px-3 py-1.5 text-xs font-medium flex items-center justify-center gap-1.5"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>오프라인 모드 — 기록은 이 기기에 안전하게 저장됩니다.</span>
    </div>
  );
}
