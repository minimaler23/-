import { useState } from 'react';
import { BarChart3, Copy, X } from 'lucide-react';
import { MODE_CONFIGS } from '../lib/constants';
import { aggregateSeasonStats, buildAggStatsTSV } from '../lib/stats';
import type { AggStat, Game, RecorderMode, StatKey, StatSortBy } from '../types';

interface StatsModalProps {
  open: boolean;
  games: Game[];
  mode: RecorderMode;
  onClose: () => void;
  onCopyTSV: (tsv: string) => void;
}

export function StatsModal({ open, games, mode, onClose, onCopyTSV }: StatsModalProps) {
  const [sortBy, setSortBy] = useState<StatSortBy>('pts');

  if (!open) return null;

  const hasFull = MODE_CONFIGS[mode].hasFullStats;
  const rows = aggregateSeasonStats(games, sortBy);

  const fmtShoot = (r: AggStat, m: StatKey, x: StatKey) => {
    const made = r.c[m] || 0;
    const att = made + (r.c[x] || 0);
    return att ? `${made}/${att} (${Math.round((made / att) * 100)}%)` : '-';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="누적 통계"
      className="fixed inset-0 z-50 bg-canvas text-ink overflow-auto p-3 sm:p-5"
    >
      <div className="max-w-6xl mx-auto flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-line">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <BarChart3 className="w-5 h-5 text-accent shrink-0" />
            <h2 className="text-lg sm:text-xl font-bold truncate">누적 통계</h2>
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as StatSortBy)}
            aria-label="정렬"
            className="min-h-[40px] px-3 rounded-xl bg-surface border border-line text-sm text-ink outline-none"
          >
            <option value="pts">득점 합계순</option>
            <option value="avg">경기당 득점순</option>
            <option value="g">출전 경기순</option>
          </select>

          <button
            type="button"
            onClick={() => onCopyTSV(buildAggStatsTSV(rows, mode))}
            className="min-h-[40px] px-3.5 rounded-xl bg-accent hover:opacity-90 text-accent-ink text-sm font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Copy className="w-4 h-4" />
            복사
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-3.5 rounded-xl bg-surface hover:bg-surface-elevated border border-line text-sm font-semibold text-ink flex items-center gap-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
            닫기
          </button>
        </div>

        {rows.length === 0 ? (
          <div className="text-center py-16 text-ink-muted text-sm">
            아직 누적된 기록이 없습니다.
          </div>
        ) : (
          <div className="overflow-x-auto stat-scroll border border-line rounded-2xl bg-surface">
            <table className="w-full border-collapse text-center text-xs sm:text-sm whitespace-nowrap tabular-nums">
              <thead>
                <tr className="bg-surface-inset text-ink-muted">
                  <th className="border-b border-r border-line px-2.5 py-2.5">#</th>
                  <th className="border-b border-r border-line px-3 py-2.5 text-left">이름</th>
                  <th className="border-b border-r border-line px-2.5 py-2.5">경기</th>
                  <th className="border-b border-r border-line px-2.5 py-2.5">쿼터</th>
                  <th className="border-b border-r border-line px-2.5 py-2.5 text-accent">득점</th>
                  <th className="border-b border-r border-line px-2.5 py-2.5">경기당</th>
                  <th className="border-b border-r border-line px-2.5 py-2.5">2점</th>
                  <th className="border-b border-r border-line px-2.5 py-2.5">3점</th>
                  <th className="border-b border-r border-line px-2.5 py-2.5">자유투</th>
                  {hasFull && (
                    <>
                      <th className="border-b border-r border-line px-2.5 py-2.5">리바</th>
                      <th className="border-b border-r border-line px-2.5 py-2.5">어시</th>
                      <th className="border-b border-r border-line px-2.5 py-2.5">스틸</th>
                      <th className="border-b border-r border-line px-2.5 py-2.5">블록</th>
                      <th className="border-b border-r border-line px-2.5 py-2.5">턴오버</th>
                    </>
                  )}
                  <th className="border-b border-line px-2.5 py-2.5">파울</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.n} className="hover:bg-surface-elevated">
                    <td className="border-b border-r border-line-subtle px-2.5 py-2 text-ink-muted">
                      {i + 1}
                    </td>
                    <td className="border-b border-r border-line-subtle px-3 py-2 text-left font-semibold text-ink">
                      {r.n}
                    </td>
                    <td className="border-b border-r border-line-subtle px-2.5 py-2">{r.g}</td>
                    <td className="border-b border-r border-line-subtle px-2.5 py-2">{r.q}</td>
                    <td className="border-b border-r border-line-subtle px-2.5 py-2 font-bold text-accent">
                      {r.pts}
                    </td>
                    <td className="border-b border-r border-line-subtle px-2.5 py-2">
                      {r.avg.toFixed(1)}
                    </td>
                    <td className="border-b border-r border-line-subtle px-2.5 py-2">
                      {fmtShoot(r, '2m', '2x')}
                    </td>
                    <td className="border-b border-r border-line-subtle px-2.5 py-2">
                      {fmtShoot(r, '3m', '3x')}
                    </td>
                    <td className="border-b border-r border-line-subtle px-2.5 py-2">
                      {fmtShoot(r, 'fm', 'fx')}
                    </td>
                    {hasFull && (
                      <>
                        <td className="border-b border-r border-line-subtle px-2.5 py-2">
                          {(r.c.or || 0) + (r.c.dr || 0)}
                        </td>
                        <td className="border-b border-r border-line-subtle px-2.5 py-2">
                          {r.c.as || 0}
                        </td>
                        <td className="border-b border-r border-line-subtle px-2.5 py-2">
                          {r.c.st || 0}
                        </td>
                        <td className="border-b border-r border-line-subtle px-2.5 py-2">
                          {r.c.bk || 0}
                        </td>
                        <td className="border-b border-r border-line-subtle px-2.5 py-2">
                          {r.c.to || 0}
                        </td>
                      </>
                    )}
                    <td className="border-b border-line-subtle px-2.5 py-2">{r.c.pf || 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
