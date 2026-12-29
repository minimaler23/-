import { useEffect, useState } from 'react';
import { Calendar, Check, Clock, MapPin, Pencil } from 'lucide-react';
import { getLocalNowISO } from '../lib/constants';

function parseLocalDateTime(raw: string): {
  datePart: string;
  hour: number;
  minute: number;
} {
  const safe = raw && raw.includes('T') ? raw : getLocalNowISO();
  const [dPart = '', tPart = '00:00'] = safe.split('T');
  const [hStr = '0', mStr = '0'] = tPart.split(':');
  const hour = Math.max(0, Math.min(23, Number(hStr) || 0));
  const minute = Math.max(0, Math.min(59, Number(mStr) || 0));
  return { datePart: dPart || getLocalNowISO().slice(0, 10), hour, minute };
}

function formatLocalDateTime(datePart: string, hour: number, minute: number): string {
  return `${datePart}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function formatGameDateTimeDisplay(raw: string): string {
  const { datePart, hour, minute } = parseLocalDateTime(raw);
  return `${datePart} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

interface DateTimeFieldProps {
  value: string;
  onChange: (nextDate: string) => void;
  compact?: boolean;
}

const BASE_MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export function DateTimeField({ value, onChange }: DateTimeFieldProps) {
  const { datePart, hour, minute } = parseLocalDateTime(value);
  const minuteOptions = BASE_MINUTES.includes(minute)
    ? BASE_MINUTES
    : [...BASE_MINUTES, minute].sort((a, b) => a - b);

  return (
    <div className="flex items-center gap-1.5 w-full min-w-0">
      <input
        type="date"
        aria-label="경기 날짜"
        value={datePart}
        onChange={(e) => {
          if (!e.target.value) return;
          onChange(formatLocalDateTime(e.target.value, hour, minute));
        }}
        className="flex-1 min-w-0 h-[38px] px-2 rounded-xl bg-surface-inset border border-line focus:border-accent text-xs sm:text-sm text-ink outline-none tabular-nums"
      />

      <div className="flex items-center gap-1 shrink-0">
        <select
          aria-label="경기 시"
          value={hour}
          onChange={(e) => onChange(formatLocalDateTime(datePart, Number(e.target.value), minute))}
          className="w-[62px] sm:w-[68px] h-[38px] px-1.5 rounded-xl bg-surface-inset border border-line focus:border-accent text-xs sm:text-sm text-ink outline-none tabular-nums font-semibold"
        >
          {Array.from({ length: 24 }, (_, h) => (
            <option key={h} value={h}>
              {String(h).padStart(2, '0')}시
            </option>
          ))}
        </select>
        <span className="text-ink-muted font-bold text-xs shrink-0">:</span>
        <select
          aria-label="경기 분"
          value={minute}
          onChange={(e) => onChange(formatLocalDateTime(datePart, hour, Number(e.target.value)))}
          className="w-[62px] sm:w-[68px] h-[38px] px-1.5 rounded-xl bg-surface-inset border border-line focus:border-accent text-xs sm:text-sm text-ink outline-none tabular-nums font-semibold"
        >
          {minuteOptions.map((m) => (
            <option key={m} value={m}>
              {String(m).padStart(2, '0')}분
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

interface GameInfoCardProps {
  gameKey: string;
  date: string;
  place: string;
  hasRecordedData: boolean;
  onPlaceChange: (place: string) => void;
  onDateChange: (date: string) => void;
}

export function GameInfoCard({
  gameKey,
  date,
  place,
  hasRecordedData,
  onPlaceChange,
  onDateChange,
}: GameInfoCardProps) {
  const [editing, setEditing] = useState<boolean>(() => !place.trim() && !hasRecordedData);
  const [draftPlace, setDraftPlace] = useState<string>(place);

  useEffect(() => {
    setDraftPlace(place);
  }, [place]);

  useEffect(() => {
    setEditing(!place.trim() && !hasRecordedData);
    // Reset only when switching games
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameKey]);

  const handleSave = () => {
    const trimmed = draftPlace.trim();
    if (trimmed !== place) onPlaceChange(trimmed);
    setEditing(false);
  };

  if (!editing) {
    return (
      <div className="bg-surface/80 border border-line-subtle rounded-2xl px-3 py-1.5 flex items-center justify-between gap-2 min-w-0">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 min-w-0 text-xs sm:text-sm text-ink-soft">
          <span className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap">
            <Calendar className="w-3.5 h-3.5 text-accent shrink-0" />
            <b className="font-semibold text-ink">{formatGameDateTimeDisplay(date)}</b>
          </span>
          {place.trim() && (
            <span className="inline-flex items-center gap-1 min-w-0 max-w-full">
              <MapPin className="w-3.5 h-3.5 text-[#f97316] shrink-0" />
              <b className="font-semibold text-ink truncate">{place.trim()}</b>
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            setDraftPlace(place);
            setEditing(true);
          }}
          className="h-[28px] px-2.5 rounded-full bg-surface-inset hover:bg-surface-elevated border border-line text-[11px] font-semibold text-ink-muted hover:text-ink flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
        >
          <Pencil className="w-3 h-3" />
          수정
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="경기 일시 및 장소 입력"
      className="bg-surface border border-line rounded-2xl p-2.5 sm:p-3 flex flex-col gap-2 min-w-0 overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-ink">
          <Clock className="w-4 h-4 text-accent shrink-0" />
          경기 일시 · 장소
        </span>
        <button
          type="button"
          onClick={handleSave}
          className="h-[30px] px-3 rounded-full bg-accent hover:opacity-90 text-accent-ink text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Check className="w-3.5 h-3.5" />
          완료
        </button>
      </div>

      <input
        type="text"
        aria-label="경기 장소"
        value={draftPlace}
        maxLength={30}
        placeholder="장소 (예: OO체육관)"
        onChange={(e) => setDraftPlace(e.target.value)}
        onBlur={() => {
          const trimmed = draftPlace.trim();
          if (trimmed !== place) onPlaceChange(trimmed);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') handleSave();
        }}
        className="w-full min-w-0 h-[38px] px-3 rounded-xl bg-surface-inset border border-line focus:border-accent text-xs sm:text-sm text-ink outline-none"
      />

      <DateTimeField value={date} onChange={onDateChange} />
    </section>
  );
}
