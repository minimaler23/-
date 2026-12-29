import { useState } from 'react';
import { ArrowRight, ChevronRight, ClipboardList, Moon, Sun, Timer, Wifi } from 'lucide-react';
import { normalizeRoomId } from '../lib/clockSync';
import { MODE_CONFIGS } from '../lib/constants';
import { getRecentGameShortcut, getSavedGameCount } from '../lib/storage';
import type { RecorderMode, ThemeMode } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface LauncherViewProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSelectMode: (mode: RecorderMode, gameIndex?: number) => void;
  onJoinClockRoom: (roomId: string) => void;
}

export function LauncherView({
  theme,
  onToggleTheme,
  onSelectMode,
  onJoinClockRoom,
}: LauncherViewProps) {
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const fullCount = getSavedGameCount('record');
  const liteCount = getSavedGameCount('lite');
  const recent = getRecentGameShortcut();

  const handleJoin = () => {
    const normalized = normalizeRoomId(codeInput);
    if (!normalized) {
      setCodeError('6자리 영문·숫자 코드를 입력하세요');
      return;
    }
    setCodeError(null);
    onJoinClockRoom(normalized);
  };

  const cards: {
    mode: RecorderMode;
    icon: typeof ClipboardList;
    count: number;
    features: string[];
    accentClass: string;
  }[] = [
    {
      mode: 'record',
      icon: ClipboardList,
      count: fullCount,
      features: ['득점·리바·어시·스틸·블록·턴오버·파울', '팀기여도·Q평균·별점·MVP 자동 계산', '쿼터별 점수 이미지·엑셀·누적 시트'],
      accentClass: 'text-accent bg-accent/12 border-accent/30',
    },
    {
      mode: 'lite',
      icon: Timer,
      count: liteCount,
      features: ['경기 시계·24초/14초·버저·작전타임', '2점·3점·자유투·파울 빠른 기록', '공격권·팀파울 보너스·쿼터별 점수표'],
      accentClass: 'text-[#f97316] bg-[#f97316]/12 border-[#f97316]/30',
    },
  ];

  return (
    <main className="min-h-dvh flex flex-col justify-center px-4 py-8 max-w-3xl mx-auto relative">
      <div className="flex justify-end mb-2">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="테마 전환"
          className="min-h-[40px] px-3 rounded-full bg-surface border border-line hover:border-accent/60 text-xs font-semibold text-ink flex items-center gap-1.5 cursor-pointer"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-[#fbbf24]" />
              라이트
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-accent" />
              다크
            </>
          )}
        </button>
      </div>

      <div className="flex flex-col items-center text-center mb-8">
        <img
          src="./icon-192.png"
          alt="농구 기록기 아이콘"
          className="w-20 h-20 rounded-2xl border border-line mb-4"
        />
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-ink">
          농구 기록기
        </h1>
        <p className="mt-2 text-sm sm:text-base text-ink-muted max-w-md leading-relaxed">
          모드를 선택해 경기를 기록하세요. 기록은 이 브라우저에 자동 저장되며 오프라인에서도 동작합니다.
        </p>
      </div>

      {recent && (
        <button
          type="button"
          onClick={() => onSelectMode(recent.mode, recent.gameIndex)}
          className="mb-5 w-full bg-surface hover:bg-surface-elevated border border-accent/60 rounded-2xl p-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold text-accent mb-0.5">
              최근 경기 바로 이어하기 · {MODE_CONFIGS[recent.mode].title}
            </div>
            <div className="text-base sm:text-lg font-extrabold text-ink truncate tabular-nums">
              {recent.scoreLine}
            </div>
            <div className="text-xs text-ink-muted tabular-nums">
              {recent.date.replace('T', ' ')} · 기록 {recent.logCount}건
              {recent.done ? ' · 완료' : ''}
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-accent shrink-0" />
        </button>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {cards.map(({ mode, icon: Icon, count, features, accentClass }) => {
          const cfg = MODE_CONFIGS[mode];
          return (
            <button
              key={mode}
              type="button"
              onClick={() => onSelectMode(mode)}
              className="group text-left bg-surface hover:bg-surface-elevated border border-line hover:border-accent/70 rounded-2xl p-6 transition-all flex flex-col h-full cursor-pointer active:scale-[0.99]"
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${accentClass}`}>
                  <Icon className="w-6 h-6" />
                </div>
                <ChevronRight className="w-5 h-5 text-ink-muted group-hover:text-accent group-hover:translate-x-0.5 transition-all mt-1" />
              </div>

              <h2 className="text-xl font-bold text-ink mb-1.5">{cfg.title}</h2>
              <p className="text-sm text-ink-muted mb-5 leading-snug">{cfg.subtitle}</p>

              <ul className="space-y-1.5 text-xs text-ink-soft mb-6 flex-1">
                {features.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span className="w-1 h-1 rounded-full bg-line shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-3.5 border-t border-line-subtle flex items-center justify-between text-xs tabular-nums">
                <span className="text-ink-muted">
                  {count > 0 ? `저장된 경기 ${count}개` : '아직 기록 없음'}
                </span>
                <span className="font-semibold text-accent">열기</span>
              </div>
            </button>
          );
        })}
      </div>

      <section className="mt-5 bg-surface border border-line rounded-2xl p-4 flex flex-col gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-ink">
          <Wifi className="w-4 h-4 text-[#16a34a]" />
          실시간 시계 접속 (다른 기기용)
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={codeInput}
            maxLength={6}
            onChange={(e) => {
              setCodeInput(e.target.value.toUpperCase());
              setCodeError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleJoin();
            }}
            placeholder="6자리 코드 입력 (예: AB12CD)"
            aria-label="시계 방 코드"
            className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-surface-inset border border-line focus:border-accent text-sm font-mono font-bold tracking-widest text-ink outline-none uppercase"
          />
          <button
            type="button"
            onClick={handleJoin}
            className="min-h-[44px] px-4 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            시계 열기
          </button>
        </div>
        {codeError && <p className="text-xs text-[#ef4444]">{codeError}</p>}
      </section>

      <div className="mt-6 flex flex-col items-center gap-3">
        <PWAInstallButton />
        <p className="text-xs text-ink-muted text-center">
          기존 스코어보드·간소화 백업 JSON 파일을 각 모드에서 그대로 불러올 수 있습니다.
        </p>
      </div>
    </main>
  );
}
