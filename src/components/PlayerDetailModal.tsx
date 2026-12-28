import { X } from 'lucide-react';
import { getQuarterShort, POS_LABELS } from '../lib/constants';
import type { PlayerDetailStat, Position } from '../types';

interface PlayerDetailModalProps {
  detail: PlayerDetailStat | null;
  position: Position;
  hasFullStats: boolean;
  onClose: () => void;
}

export function PlayerDetailModal({
  detail,
  position,
  hasFullStats,
  onClose,
}: PlayerDetailModalProps) {
  if (!detail) return null;

  const maxQPts = Math.max(1, ...detail.qPts.map((q) => q.pts));
  const shootRow = (label: string, made: number, miss: number, color: string) => {
    const att = made + miss;
    const pct = att > 0 ? Math.round((made / att) * 100) : 0;
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between text-xs tabular-nums">
          <span className="text-ink-muted font-medium">{label}</span>
          <span className="text-ink font-semibold">
            {att > 0 ? `${made}/${att} (${pct}%)` : '-'}
          </span>
        </div>
        <div className="h-2 rounded-full bg-surface-inset overflow-hidden border border-line-subtle">
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${att > 0 ? pct : 0}%`, backgroundColor: color }}
          />
        </div>
      </div>
    );
  };

  const ptsDiff = detail.pts - detail.teamAvgPts;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${detail.name} 상세 기록`}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-surface border border-line rounded-t-3xl sm:rounded-2xl max-h-[90dvh] overflow-y-auto p-5 flex flex-col gap-4"
      >
        <div className="w-10 h-1 bg-line rounded-full mx-auto sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs text-ink-muted font-medium">
              {detail.teamName}
              {position ? ` · ${POS_LABELS[position]}` : ''}
            </div>
            <h2 className="text-2xl font-extrabold text-ink tracking-tight">{detail.name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-surface-inset border border-line flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Headline KPIs */}
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-surface-inset border border-line-subtle rounded-xl p-3 text-center">
            <div className="text-[11px] text-ink-muted">득점</div>
            <div className="text-2xl font-extrabold text-accent tabular-nums">{detail.pts}</div>
            <div className="text-[11px] text-ink-muted tabular-nums">
              팀평균 {ptsDiff >= 0 ? `+${ptsDiff.toFixed(1)}` : ptsDiff.toFixed(1)}
            </div>
          </div>

          <div className="bg-surface-inset border border-line-subtle rounded-xl p-3 text-center">
            <div className="text-[11px] text-ink-muted">출전</div>
            <div className="text-2xl font-extrabold text-ink tabular-nums">
              {detail.quarters.length}Q
            </div>
            <div className="text-[11px] text-ink-muted tabular-nums">{detail.minutes}분</div>
          </div>

          <div className="bg-surface-inset border border-line-subtle rounded-xl p-3 text-center">
            <div className="text-[11px] text-ink-muted">
              {hasFullStats ? '팀기여도' : '파울'}
            </div>
            <div
              className={`text-2xl font-extrabold tabular-nums ${
                !hasFullStats && detail.c.pf >= 5
                  ? 'text-[#ff6b6b]'
                  : !hasFullStats && detail.c.pf === 4
                    ? 'text-[#fbbf24]'
                    : 'text-ink'
              }`}
            >
              {hasFullStats ? (detail.eff != null ? detail.eff.toFixed(1) : '-') : detail.c.pf}
            </div>
            <div className="text-[11px] text-ink-muted tabular-nums">
              {hasFullStats
                ? detail.avgEff != null
                  ? `Q평균 ${detail.avgEff.toFixed(1)}`
                  : '-'
                : detail.c.pf >= 5
                  ? '파울아웃'
                  : '개인 파울'}
            </div>
          </div>
        </div>

        {/* Quarter scoring flow */}
        <div className="bg-surface-inset border border-line-subtle rounded-xl p-3.5">
          <div className="text-xs font-bold text-ink-soft mb-3">쿼터별 득점 흐름</div>
          <div className="grid grid-flow-col auto-cols-fr gap-2 items-end h-24">
            {detail.qPts.map((item) => {
              const heightPct = item.pts > 0 ? Math.max(18, Math.round((item.pts / maxQPts) * 100)) : 4;
              return (
                <div key={item.q} className="flex flex-col items-center gap-1 h-full justify-end">
                  <span className="text-xs font-bold tabular-nums text-ink">
                    {item.pts > 0 ? item.pts : ''}
                  </span>
                  <div
                    className={`w-full max-w-[36px] rounded-t-lg transition-all ${
                      item.pts > 0 ? 'bg-accent' : 'bg-line-subtle'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                  <span className="text-[11px] text-ink-muted font-mono">
                    {getQuarterShort(item.q)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Shooting splits */}
        <div className="bg-surface-inset border border-line-subtle rounded-xl p-3.5 flex flex-col gap-3">
          <div className="text-xs font-bold text-ink-soft">야투 성공률</div>
          {shootRow('2점', detail.c['2m'], detail.c['2x'], '#2563eb')}
          {shootRow('3점', detail.c['3m'], detail.c['3x'], '#7c3aed')}
          {shootRow('자유투', detail.c.fm, detail.c.fx, '#0e7490')}
        </div>

        {/* Full stats breakdown */}
        {hasFullStats && (
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center tabular-nums">
            {[
              { label: '공리바', val: detail.c.or },
              { label: '수리바', val: detail.c.dr },
              { label: '어시', val: detail.c.as },
              { label: '스틸', val: detail.c.st },
              { label: '블록', val: detail.c.bk },
              { label: '턴오버', val: detail.c.to },
            ].map((item) => (
              <div
                key={item.label}
                className="bg-surface-inset border border-line-subtle rounded-xl py-2 px-1"
              >
                <div className="text-[10px] text-ink-muted">{item.label}</div>
                <div className="text-base font-bold text-ink">{item.val}</div>
              </div>
            ))}
          </div>
        )}

        {hasFullStats && detail.stars && (
          <div className="flex items-center justify-between text-xs px-1 text-ink-muted">
            <span>
              팀 평균 기여도:{' '}
              <b className="text-ink tabular-nums">
                {detail.teamAvgEff != null ? detail.teamAvgEff.toFixed(1) : '-'}
              </b>
            </span>
            <span className="text-sm">{detail.stars}</span>
          </div>
        )}
      </div>
    </div>
  );
}
