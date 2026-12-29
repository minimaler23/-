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

function shiftDateTimeMinutes(raw: string, deltaMinutes: number): string {
  const { datePart, hour, minute } = parseLocalDateTime(raw);
  const [y, m, d] = datePart.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, hour, minute);
  dt.setMinutes(dt.getMinutes() + deltaMinutes);
  const nextDate = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
  return formatLocalDateTime(nextDate, dt.getHours(), dt.getMinutes());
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

export function DateTimeField({ value, onChange, compact = false }: DateTimeFieldProps) {
  const { datePart, hour, minute } = parseLocalDateTime(value);
  const minuteOptions = BASE_MINUTES.includes(minute)
    ? BASE_MINUTES
    : [...BASE_MINUTES, minute].sort((a, b) => a - b);

  const btnCls = compact
    ? 'min-h-[30px] px-2 rounded-lg bg-surface-inset hover:bg-surface-elevated border border-line text-[11px] font-semibold text-ink-soft hover:text-ink cursor-pointer tabular-nums whitespace-nowrap'
    : 'min-h-[34px] px-2.5 rounded-xl bg-surface-inset hover:bg-surface-elevated border border-line text-xs font-semibold text-ink-soft hover:text-ink cursor-pointer tabular-nums whitespace-nowrap';

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-1.5">
        <input
          type="date"
          aria-label="경기 날짜"
          value={datePart}
          onChange={(e) => {
            if (!e.target.value) return;
            onChange(formatLocalDateTime(e.target.value, hour, minute));
          }}
          className={`w-full ${compact ? 'min-h-[38px] text-xs' : 'min-h-[42px] text-sm'} px-3 rounded-xl bg-surface-inset border border-line focus:border-accent text-ink outline-none tabular-nums`}
        />

        <div className="flex items-center gap-1 min-w-0">
          <select
            aria-label="경기 시"
            value={hour}
            onChange={(e) => onChange(formatLocalDateTime(datePart, Number(e.target.value), minute))}
            className={`flex-1 min-w-0 ${compact ? 'min-h-[38px] text-xs' : 'min-h-[42px] text-sm'} px-2 rounded-xl bg-surface-inset border border-line focus:border-accent text-ink outline-none tabular-nums font-semibold`}
          >
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, '0')}시
              </option>
            ))}
          </select>
          <span className="text-ink-muted font-bold text-sm shrink-0">:</span>
          <select
            aria-label="경기 분"
            value={minute}
            onChange={(e) => onChange(formatLocalDateTime(datePart, hour, Number(e.target.value)))}
            className={`flex-1 min-w-0 ${compact ? 'min-h-[38px] text-xs' : 'min-h-[42px] text-sm'} px-2 rounded-xl bg-surface-inset border border-line focus:border-accent text-ink outline-none tabular-nums font-semibold`}
          >
            {minuteOptions.map((m) => (
              <option key={m} value={m}>
                {String(m).padStart(2, '0')}분
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        {[
          { label: '−1시간', delta: -60 },
          { label: '−30분', delta: -30 },
          { label: '+30분', delta: 30 },
          { label: '+1시간', delta: 60 },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onChange(shiftDateTimeMinutes(value, item.delta))}
            className={btnCls}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onChange(getLocalNowISO())}
          className={`${btnCls} text-accent border-accent/40`}
        >
          지금
        </button>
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
      <div className="bg-surface/80 border border-line-subtle rounded-2xl px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 min-w-0 text-xs sm:text-sm text-ink-soft">
          <span className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap">
            <Calendar className="w-3.5 h-3.5 text-accent shrink-0" />
            <b className="font-semibold text-ink">{formatGameDateTimeDisplay(date)}</b>
          </span>
          {place.trim() && (
            <span className="inline-flex items-center gap-1 min-w-0">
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
          className="min-h-[30px] px-2.5 rounded-full bg-surface-inset hover:bg-surface-elevated border border-line text-[11px] font-semibold text-ink-muted hover:text-ink flex items-center gap-1 shrink-0 cursor-pointer"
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
      className="bg-surface border border-line rounded-2xl p-3 flex flex-col gap-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-sm font-bold text-ink">
          <Clock className="w-4 h-4 text-accent" />
          경기 일시 · 장소
        </span>
        <button
          type="button"
          onClick={handleSave}
          className="min-h-[32px] px-3 rounded-full bg-accent hover:opacity-90 text-accent-ink text-xs font-bold flex items-center gap-1 cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          완료
        </button>
      </div>

      <label className="flex flex-col gap-1">
        <span className="text-xs text-ink-muted flex items-center gap-1">
          <MapPin className="w-3 h-3" />
          장소 (점수 이미지에 표시)
        </span>
        <input
          type="text"
          value={draftPlace}
          maxLength={30}
          placeholder="예: OO체육관"
          onChange={(e) => setDraftPlace(e.target.value)}
          onBlur={() => {
            const trimmed = draftPlace.trim();
            if (trimmed !== place) onPlaceChange(trimmed);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSave();
          }}
          className="w-full min-h-[42px] px-3 rounded-xl bg-surface-inset border border-line focus:border-accent text-sm text-ink outline-none"
        />
      </label>

      <div className="flex flex-col gap-1">
        <span className="text-xs text-ink-muted flex items-center gap-1">
          <Calendar className="w-3 h-3" />
          날짜 · 시간
        </span>
        <DateTimeField value={date} onChange={onDateChange} />
      </div>
    </section>
  );
}
