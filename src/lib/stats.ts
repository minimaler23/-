import * as XLSX from 'xlsx';
import {
  DEFAULT_GAME_LEN_MS,
  getQuarterList,
  getQuarterShort,
  MODE_CONFIGS,
  OT_LEN_MS,
  PAIR_COMBOS,
  playerKey,
  SHOT_CLOCK_24_MS,
  TEAM_LETTERS,
} from './constants';
import type {
  AggStat,
  AppStore,
  BackupPayload,
  Game,
  JerseyColor,
  MVPSummary,
  PlayerDetailStat,
  PlayerQuickStat,
  Position,
  QuarterClock,
  RecorderMode,
  StatKey,
  StatSortBy,
} from '../types';

export function isThreeTeamMode(game: Game): boolean {
  return !!game.mode && game.mode !== '2';
}

export function getTeamName(game: Game, teamIndex: number): string {
  return game.tn?.[teamIndex] || `${TEAM_LETTERS[teamIndex] || teamIndex + 1}팀`;
}

export function getTeamJerseyColor(game: Game, teamIndex: number): JerseyColor {
  return game.tc?.[teamIndex] || (teamIndex === 1 ? 'b' : 'w');
}

export function getActivePair(game: Game, quarter: number): [number, number] {
  if (!isThreeTeamMode(game)) return [0, 1];
  const key = game.mode === '3q' ? quarter : 0;
  return game.pairs?.[key] || [0, 1];
}

export function isTeamInQuarter(game: Game, teamIndex: number, quarter: number): boolean {
  if (!isThreeTeamMode(game)) return true;
  const key = game.mode === '3q' ? quarter : 0;
  return (game.pairs?.[key] || [0, 1]).includes(teamIndex);
}

export function getQuarterClock(game: Game, quarter: number): QuarterClock {
  return (
    game.cl?.[quarter] || {
      g: quarter > 4 ? OT_LEN_MS : (game.len ?? DEFAULT_GAME_LEN_MS),
      s: SHOT_CLOCK_24_MS,
    }
  );
}

export function formatGameClock(ms: number): string {
  const gs = Math.ceil(Math.max(0, ms) / 1000);
  const m = String(Math.floor(gs / 60)).padStart(2, '0');
  const s = String(gs % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function formatShotClock(ms: number): string {
  return String(Math.ceil(Math.max(0, ms) / 1000)).padStart(2, '0');
}

export function getPosition(store: AppStore, name: string): Position {
  const p = store.pos?.[name];
  return p === 'G' || p === 'F' || p === 'C' ? p : '';
}

export function getPositionRank(store: AppStore, name: string): number {
  const p = getPosition(store, name);
  return p ? 'GFC'.indexOf(p) : 3;
}

export function getGameNumber(games: Game[], index: number): number {
  const targetDate = games[index]?.date.slice(0, 10);
  return games.slice(0, index + 1).filter((g) => g.date.slice(0, 10) === targetDate).length;
}

export function countGamesOnDay(games: Game[], dateStr: string, skipGame?: Game): number {
  const day = dateStr.slice(0, 10);
  return games.filter((g) => g !== skipGame && g.date.slice(0, 10) === day).length;
}

export function getQuickStatsMap(game: Game): Record<string, PlayerQuickStat> {
  const map: Record<string, PlayerQuickStat> = {};
  for (const e of game.log) {
    const s = map[e.p] || (map[e.p] = { pts: 0, pf: 0 });
    if (e.k === '2m') s.pts += 2;
    else if (e.k === '3m') s.pts += 3;
    else if (e.k === 'fm') s.pts += 1;
    else if (e.k === 'pf') s.pf += 1;
  }
  return map;
}

export function computePlayerStatRow(
  game: Game,
  teamIndex: number,
  name: string,
  mode: RecorderMode
): (string | number)[] {
  const config = MODE_CONFIGS[mode];
  const k = playerKey(teamIndex, name);
  const c: Record<StatKey, number> = {
    '2m': 0,
    '2x': 0,
    '3m': 0,
    '3x': 0,
    fm: 0,
    fx: 0,
    or: 0,
    dr: 0,
    as: 0,
    st: 0,
    bk: 0,
    to: 0,
    pf: 0,
  };
  for (const e of game.log) {
    if (e.p === k) c[e.k] = (c[e.k] || 0) + 1;
  }

  const qs = [...(game.q[k] || [])].sort((a, b) => a - b);
  const T = qs.reduce((acc, q) => acc + (q > 4 ? 5 : 10), 0);
  const pct = (m: number, x: number): number | '' => (m + x ? m / (m + x) : '');
  const pts = c['2m'] * 2 + c['3m'] * 3 + c.fm;
  const qLabel = qs.map((q) => (q > 4 ? `OT${q - 4}` : String(q))).join(', ');

  if (!config.hasFullStats) {
    return [
      name,
      qLabel,
      T,
      c['2m'],
      c['2m'] + c['2x'],
      pct(c['2m'], c['2x']),
      c['3m'],
      c['3m'] + c['3x'],
      pct(c['3m'], c['3x']),
      c.fm,
      c.fm + c.fx,
      pct(c.fm, c.fx),
      c.pf,
      pts,
    ];
  }

  const eff =
    pts +
    c.or * 1.3 +
    c.dr +
    (c.as + c.st + c.bk) * 1.3 -
    (c['2x'] + c['3x'] + c.fx + c.to * 1.3);
  const avg = T ? (eff / T) * 10 : '';
  const stars =
    avg === ''
      ? ''
      : '⭐'.repeat(avg >= 9 ? 5 : avg >= 6 ? 4 : avg >= 3 ? 3 : avg >= 0 ? 2 : 1);

  return [
    name,
    qLabel,
    T,
    c['2m'],
    c['2m'] + c['2x'],
    pct(c['2m'], c['2x']),
    c['3m'],
    c['3m'] + c['3x'],
    pct(c['3m'], c['3x']),
    c.fm,
    c.fm + c.fx,
    pct(c.fm, c.fx),
    c.or,
    c.dr,
    c.or + c.dr,
    c.as,
    c.st,
    c.bk,
    c.to,
    c.pf,
    T ? eff : '',
    avg,
    stars,
    pts,
  ];
}

export function computeTeamStatRow(
  game: Game,
  teamIndex: number,
  mode: RecorderMode
): (string | number)[] {
  const config = MODE_CONFIGS[mode];
  const prefix = `${teamIndex}:`;
  const c: Record<StatKey, number> = {
    '2m': 0,
    '2x': 0,
    '3m': 0,
    '3x': 0,
    fm: 0,
    fx: 0,
    or: 0,
    dr: 0,
    as: 0,
    st: 0,
    bk: 0,
    to: 0,
    pf: 0,
  };
  let hasLog = false;
  for (const e of game.log) {
    if (e.p.startsWith(prefix)) {
      c[e.k] = (c[e.k] || 0) + 1;
      hasLog = true;
    }
  }

  const pct = (m: number, x: number): number | '' => (m + x ? m / (m + x) : '');
  const pts = Math.max(0, c['2m'] * 2 + c['3m'] * 3 + c.fm + getTeamScoreAdj(game, teamIndex));
  const pf = Math.max(0, c.pf + getTeamFoulAdjTotal(game, teamIndex));
  const teamLabel = getTeamName(game, teamIndex);

  if (!config.hasFullStats) {
    return [
      teamLabel,
      c['2m'],
      c['2m'] + c['2x'],
      pct(c['2m'], c['2x']),
      c['3m'],
      c['3m'] + c['3x'],
      pct(c['3m'], c['3x']),
      c.fm,
      c.fm + c.fx,
      pct(c.fm, c.fx),
      pf,
      pts,
    ];
  }

  const playerPts = c['2m'] * 2 + c['3m'] * 3 + c.fm;
  const eff =
    playerPts +
    c.or * 1.3 +
    c.dr +
    (c.as + c.st + c.bk) * 1.3 -
    (c['2x'] + c['3x'] + c.fx + c.to * 1.3);

  return [
    teamLabel,
    c['2m'],
    c['2m'] + c['2x'],
    pct(c['2m'], c['2x']),
    c['3m'],
    c['3m'] + c['3x'],
    pct(c['3m'], c['3x']),
    c.fm,
    c.fm + c.fx,
    pct(c.fm, c.fx),
    c.or,
    c.dr,
    c.or + c.dr,
    c.as,
    c.st,
    c.bk,
    c.to,
    pf,
    hasLog ? eff : '',
    pts,
  ];
}

export function getTeamScoreAdj(game: Game, teamIndex: number): number {
  const prefix = `${teamIndex}:`;
  let sum = 0;
  for (const [k, v] of Object.entries(game.tadj || {})) {
    if (k.startsWith(prefix)) sum += v?.pts || 0;
  }
  return sum;
}

export function getQuarterScoreAdj(game: Game, teamIndex: number, quarter: number): number {
  return game.tadj?.[`${teamIndex}:${quarter}`]?.pts || 0;
}

export function getTeamFoulAdj(game: Game, teamIndex: number, quarter: number): number {
  const prefix = `${teamIndex}:`;
  let sum = 0;
  for (const [k, v] of Object.entries(game.tadj || {})) {
    if (!k.startsWith(prefix)) continue;
    const q = Number(k.slice(prefix.length));
    if (quarter >= 4 ? q >= 4 : q === quarter) sum += v?.pf || 0;
  }
  return sum;
}

export function getTeamFoulAdjTotal(game: Game, teamIndex: number): number {
  const prefix = `${teamIndex}:`;
  let sum = 0;
  for (const [k, v] of Object.entries(game.tadj || {})) {
    if (k.startsWith(prefix)) sum += v?.pf || 0;
  }
  return sum;
}

export function applyTeamAdjustment(
  game: Game,
  teamIndex: number,
  quarter: number,
  field: 'pts' | 'pf',
  delta: number
): Game {
  if (delta === 0) return game;
  const currentTotal =
    field === 'pts'
      ? computeTeamTotal(game, teamIndex)
      : computeTeamFouls(game, teamIndex, quarter);
  const clampedDelta = delta < 0 ? Math.max(delta, -currentTotal) : delta;
  if (clampedDelta === 0) return game;

  const key = `${teamIndex}:${quarter}`;
  const prevMap = game.tadj || {};
  const prevEntry = prevMap[key] || {};
  const nextVal = (prevEntry[field] || 0) + clampedDelta;
  const nextEntry = { ...prevEntry, [field]: nextVal };
  if (!nextEntry.pts) delete nextEntry.pts;
  if (!nextEntry.pf) delete nextEntry.pf;

  const nextMap = { ...prevMap };
  if (nextEntry.pts || nextEntry.pf) {
    nextMap[key] = nextEntry;
  } else {
    delete nextMap[key];
  }
  return { ...game, tadj: Object.keys(nextMap).length > 0 ? nextMap : undefined };
}

export function hasTeamAdjustments(game: Game): boolean {
  return Boolean(game.tadj && Object.keys(game.tadj).length > 0);
}

export function computeTeamTotal(game: Game, teamIndex: number): number {
  let sum = 0;
  for (const e of game.log) {
    if (Number(e.p.slice(0, e.p.indexOf(':'))) !== teamIndex) continue;
    if (e.k === '2m') sum += 2;
    else if (e.k === '3m') sum += 3;
    else if (e.k === 'fm') sum += 1;
  }
  return Math.max(0, sum + getTeamScoreAdj(game, teamIndex));
}

export function computeQuarterPoints(game: Game, teamIndex: number, quarter: number): number {
  let sum = 0;
  for (const e of game.log) {
    if (e.q !== quarter) continue;
    if (Number(e.p.slice(0, e.p.indexOf(':'))) !== teamIndex) continue;
    if (e.k === '2m') sum += 2;
    else if (e.k === '3m') sum += 3;
    else if (e.k === 'fm') sum += 1;
  }
  return Math.max(0, sum + getQuarterScoreAdj(game, teamIndex, quarter));
}

export function computeTeamFouls(game: Game, teamIndex: number, quarter: number): number {
  const prefix = `${teamIndex}:`;
  const count = game.log.filter(
    (e) => e.k === 'pf' && (quarter >= 4 ? e.q >= 4 : e.q === quarter) && e.p.startsWith(prefix)
  ).length;
  return Math.max(0, count + getTeamFoulAdj(game, teamIndex, quarter));
}

export function getActivePlayers(game: Game, teamIndex: number): string[] {
  return (game.teams[teamIndex] || []).filter((n) => !game.ex?.[playerKey(teamIndex, n)]);
}

export function getRotationNumber(game: Game, teamIndex: number, name: string): number {
  return getActivePlayers(game, teamIndex).indexOf(name) + 1;
}

export function autoFillTeamQuarter(game: Game, teamIndex: number, quarter: number): Game {
  const L = getActivePlayers(game, teamIndex);
  if (!L.length) return game;

  const ptr = [...(game.ptr || [0, 0, 0])];
  const pp = { ...(game.pp || {}) };
  const qMap: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(game.q || {})) qMap[k] = [...v];

  pp[`${teamIndex}:${quarter}`] = ptr[teamIndex] || 0;

  const hasQ = (n: string) => (qMap[playerKey(teamIndex, n)] || []).includes(quarter);
  const have = L.filter(hasQ);
  const need = Math.min(5, L.length) - have.length;
  const isFouledOut = (n: string) =>
    game.log.filter((e) => e.p === playerKey(teamIndex, n) && e.k === 'pf').length >= 5;

  const startPtr = ptr[teamIndex] || 0;
  const order = Array.from({ length: L.length }, (_, s) => (startPtr + s) % L.length);
  const pick: [number, string][] = [];

  for (const strict of [true, false]) {
    for (const ix of order) {
      const n = L[ix];
      if (
        pick.length < need &&
        !have.includes(n) &&
        !pick.some((p) => p[1] === n) &&
        (!strict || !isFouledOut(n))
      ) {
        pick.push([ix, n]);
      }
    }
  }

  for (const [, n] of pick) {
    const k = playerKey(teamIndex, n);
    const list = qMap[k] || [];
    if (!list.includes(quarter)) list.push(quarter);
    qMap[k] = list;
  }

  if (pick.length > 0) {
    const last = Math.max(...pick.map(([ix]) => (ix - startPtr + L.length) % L.length));
    ptr[teamIndex] = (startPtr + last + 1) % L.length;
  }

  return { ...game, ptr, pp, q: qMap };
}

export function autoFillQuarterIfEmpty(game: Game, quarter: number): Game {
  let next = game;
  const activePair = getActivePair(game, quarter);
  for (const t of activePair) {
    const hasAny = (next.teams[t] || []).some((n) =>
      (next.q[playerKey(t, n)] || []).includes(quarter)
    );
    if (!hasAny) {
      next = autoFillTeamQuarter(next, t, quarter);
    }
  }
  return next;
}

export function refillTeamQuarter(game: Game, teamIndex: number, quarter: number): Game {
  const qMap: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(game.q || {})) qMap[k] = [...v];

  for (const n of game.teams[teamIndex] || []) {
    const k = playerKey(teamIndex, n);
    if (qMap[k] && !game.log.some((e) => e.p === k && e.q === quarter)) {
      qMap[k] = qMap[k].filter((x) => x !== quarter);
    }
  }

  const ptr = [...(game.ptr || [0, 0, 0])];
  if (game.pp?.[`${teamIndex}:${quarter}`] != null) {
    ptr[teamIndex] = game.pp[`${teamIndex}:${quarter}`];
  }

  return autoFillTeamQuarter({ ...game, q: qMap, ptr }, teamIndex, quarter);
}

export function buildSummaryText(
  game: Game,
  gameNo: number,
  mode: RecorderMode
): string {
  const hasFull = MODE_CONFIGS[mode].hasFullStats;
  const ts = isThreeTeamMode(game) ? [0, 1, 2] : [0, 1];
  const lines: string[] = [`🏀 ${game.date.replace('T', ' ')} ${gameNo}경기`];

  lines.push(
    isThreeTeamMode(game)
      ? ts.map((t) => `${getTeamName(game, t)} ${computeTeamTotal(game, t)}`).join(' · ')
      : `${getTeamName(game, 0)} ${computeTeamTotal(game, 0)} : ${computeTeamTotal(game, 1)} ${getTeamName(game, 1)}`
  );

  const maxQ = Math.max(0, ...game.log.map((e) => e.q));
  for (let q = 1; q <= maxQ; q++) {
    if (!game.log.some((e) => e.q === q)) continue;
    const p = ts.filter((t) => isTeamInQuarter(game, t, q));
    lines.push(
      `${getQuarterShort(q)} ${p.map((t) => `${getTeamName(game, t)} ${computeQuarterPoints(game, t, q)}`).join(' : ')}`
    );
  }

  const playerAgg: Record<string, { n: string; pts: number; reb: number; as: number }> = {};
  for (const e of game.log) {
    const idx = e.p.indexOf(':');
    const name = e.p.slice(idx + 1);
    const r = playerAgg[e.p] || (playerAgg[e.p] = { n: name, pts: 0, reb: 0, as: 0 });
    if (e.k === '2m') r.pts += 2;
    else if (e.k === '3m') r.pts += 3;
    else if (e.k === 'fm') r.pts += 1;
    else if (e.k === 'or' || e.k === 'dr') r.reb += 1;
    else if (e.k === 'as') r.as += 1;
  }

  const top = (field: 'pts' | 'reb' | 'as', unit: string, limit: number) =>
    Object.values(playerAgg)
      .filter((r) => r[field] > 0)
      .sort((a, b) => b[field] - a[field])
      .slice(0, limit)
      .map((r) => `${r.n} ${r[field]}${unit}`)
      .join(' · ');

  const topPts = top('pts', '점', 3);
  if (topPts) lines.push(`득점 ${topPts}`);
  if (hasFull) {
    const topReb = top('reb', '', 1);
    const topAst = top('as', '', 1);
    if (topReb) lines.push(`리바운드 ${topReb}`);
    if (topAst) lines.push(`어시스트 ${topAst}`);
  }
  const mvp = getGameMVP(game, mode);
  if (mvp) {
    lines.push(
      `MVP ${mvp.name} (${mvp.teamName}, ${mvp.pts}점${mvp.eff != null ? ` · 기여도 ${mvp.eff.toFixed(1)}` : ''})`
    );
  }
  return lines.join('\n');
}

export function ensureGameId(game: Game): Game {
  if (game.id) return game;
  return {
    ...game,
    id: `${game.date.slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6)}`,
  };
}

export function buildLedgerTSV(game: Game, gameNo: number, mode: RecorderMode): string {
  const ts = isThreeTeamMode(game) ? [0, 1, 2] : [0, 1];
  const id = game.id || `${game.date.slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6)}`;
  const res = buildSummaryText(game, gameNo, mode).split('\n')[1];
  const rows: (string | number)[][] = [];

  for (const t of ts) {
    for (const n of game.teams[t] || []) {
      const k = playerKey(t, n);
      const c: Partial<Record<StatKey, number>> = {};
      for (const e of game.log) {
        if (e.p === k) c[e.k] = (c[e.k] || 0) + 1;
      }
      const qn = (game.q[k] || []).length;
      if (!qn && !Object.keys(c).length) continue;
      const m2 = c['2m'] || 0;
      const m3 = c['3m'] || 0;
      const fm = c.fm || 0;
      rows.push([
        id,
        game.date.slice(0, 10),
        game.place || '',
        res,
        getTeamName(game, t),
        n,
        qn,
        m2 * 2 + m3 * 3 + fm,
        m2,
        m2 + (c['2x'] || 0),
        m3,
        m3 + (c['3x'] || 0),
        fm,
        fm + (c.fx || 0),
        c.or || 0,
        c.dr || 0,
        c.as || 0,
        c.st || 0,
        c.bk || 0,
        c.to || 0,
        c.pf || 0,
      ]);
    }
  }

  const esc = (v: string) => (/["\t\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return rows.map((r) => r.map((v) => esc(String(v))).join('\t')).join('\n');
}

export function aggregateSeasonStats(games: Game[], sortBy: StatSortBy): AggStat[] {
  const map: Record<string, { n: string; g: number; q: number; c: Partial<Record<StatKey, number>> }> = {};

  for (const g of games) {
    const seen: Record<string, boolean> = {};
    for (const e of g.log) {
      const name = e.p.slice(e.p.indexOf(':') + 1);
      const r = map[name] || (map[name] = { n: name, g: 0, q: 0, c: {} });
      r.c[e.k] = (r.c[e.k] || 0) + 1;
      seen[name] = true;
    }
    for (const [k, qs] of Object.entries(g.q || {})) {
      if (!Array.isArray(qs) || !qs.length) continue;
      const name = k.slice(k.indexOf(':') + 1);
      const r = map[name] || (map[name] = { n: name, g: 0, q: 0, c: {} });
      r.q += qs.length;
      seen[name] = true;
    }
    for (const name of Object.keys(seen)) {
      map[name].g += 1;
    }
  }

  const list: AggStat[] = Object.values(map).map((r) => {
    const pts = (r.c['2m'] || 0) * 2 + (r.c['3m'] || 0) * 3 + (r.c.fm || 0);
    return {
      ...r,
      pts,
      avg: r.g ? pts / r.g : 0,
    };
  });

  const sorter: Record<StatSortBy, (r: AggStat) => number> = {
    pts: (r) => r.pts,
    avg: (r) => r.avg,
    g: (r) => r.g,
  };
  const fn = sorter[sortBy];
  return list.sort((a, b) => fn(b) - fn(a) || a.n.localeCompare(b.n));
}

export function buildAggStatsTSV(rows: AggStat[], mode: RecorderMode): string {
  const hasFull = MODE_CONFIGS[mode].hasFullStats;
  const headers = [
    '순위',
    '이름',
    '경기',
    '쿼터',
    '득점',
    '경기당 득점',
    '2점 성공',
    '2점 시도',
    '3점 성공',
    '3점 시도',
    '자유투 성공',
    '자유투 시도',
    ...(hasFull ? ['리바운드', '어시스트', '스틸', '블록', '턴오버'] : []),
    '파울',
  ];

  const data = rows.map((r, i) => {
    const c = (k: StatKey) => r.c[k] || 0;
    return [
      i + 1,
      r.n,
      r.g,
      r.q,
      r.pts,
      r.avg.toFixed(1),
      c('2m'),
      c('2m') + c('2x'),
      c('3m'),
      c('3m') + c('3x'),
      c('fm'),
      c('fm') + c('fx'),
      ...(hasFull
        ? [c('or') + c('dr'), c('as'), c('st'), c('bk'), c('to')]
        : []),
      c('pf'),
    ];
  });

  return [headers, ...data].map((r) => r.join('\t')).join('\n');
}

interface FormulaEntry {
  cell: string;
  spec: { f: string; t: 'n' | 's'; v: number | string; z?: string };
}

function buildWorksheetData(
  game: Game,
  gameNo: number,
  mode: RecorderMode
): { ws: XLSX.WorkSheet; rows: (string | number | null | undefined)[][]; formulas: FormulaEntry[] } {
  const config = MODE_CONFIGS[mode];
  const title = `${gameNo}경기 ${game.teams.map((_, t) => game.tn?.[t] || TEAM_LETTERS[t]).join(' vs ')} · ${game.date.replace('T', ' ')}`;
  const rawRows: (string | number | null | undefined)[][] = [];
  const rawFormulas: FormulaEntry[] = [];

  game.teams.forEach((ns, t) => {
    if (t > 1 && !ns.length) return;
    rawRows.push([null, t ? null : title]);
    rawRows.push([null, null, ...config.headers]);
    const startRow = rawRows.length + 1;

    ns.forEach((n, i) => {
      const r = rawRows.length + 1;
      const v = computePlayerStatRow(game, t, n, mode);
      rawRows.push([null, i ? null : game.tn?.[t] || TEAM_LETTERS[t], ...v]);

      const pushF = (col: string, expr: string, val: number | string, z?: string) => {
        rawFormulas.push({
          cell: `${col}${r}`,
          spec: { f: expr, t: typeof val === 'number' ? 'n' : 's', v: val, z },
        });
      };

      pushF('H', `IF(G${r}=0,"",F${r}/G${r})`, v[5], '0%');
      pushF('K', `IF(J${r}=0,"",I${r}/J${r})`, v[8], '0%');
      pushF('N', `IF(M${r}=0,"",L${r}/M${r})`, v[11], '0%');

      if (config.hasFullStats) {
        pushF('Q', `O${r}+P${r}`, v[14]);
        pushF(
          'W',
          `IF(E${r}=0,"",Z${r}+O${r}*1.3+P${r}+(R${r}+S${r}+T${r})*1.3-((G${r}-F${r})+(J${r}-I${r})+(M${r}-L${r})+U${r}*1.3))`,
          v[20]
        );
        pushF('X', `IF(OR(E${r}=0,W${r}=""),"",W${r}/E${r}*10)`, v[21], '0.00');
        pushF(
          'Y',
          `IF(X${r}="","",IF(X${r}>=9,"⭐⭐⭐⭐⭐",IF(X${r}>=6,"⭐⭐⭐⭐",IF(X${r}>=3,"⭐⭐⭐",IF(X${r}>=0,"⭐⭐","⭐")))))`,
          v[22]
        );
        pushF('Z', `F${r}*2+I${r}*3+L${r}`, v[23]);
      } else {
        pushF('P', `F${r}*2+I${r}*3+L${r}`, v[13]);
      }
    });

    const endRow = rawRows.length;
    const sumRow = endRow + 1;
    rawRows.push([]);
    const sumCols = config.hasFullStats ? ['E', 'Z'] : ['E', 'P'];
    const sumIdx = config.hasFullStats ? 23 : 13;
    for (const col of sumCols) {
      if (ns.length > 0) {
        const totalVal = ns.reduce(
          (acc, n) => acc + Number(computePlayerStatRow(game, t, n, mode)[col === 'E' ? 2 : sumIdx] || 0),
          0
        );
        rawFormulas.push({
          cell: `${col}${sumRow}`,
          spec: { f: `SUM(${col}${startRow}:${col}${endRow})`, t: 'n', v: totalVal },
        });
      }
    }
  });

  // Shift left by 1 column to match original exported sheet layout
  const rows = rawRows.map((row) => row.slice(1));
  const shiftCell = (addr: string) => {
    const p = XLSX.utils.decode_cell(addr);
    p.c -= 1;
    return XLSX.utils.encode_cell(p);
  };
  const shiftFormula = (expr: string) =>
    expr.replace(
      /\b([A-Z]{1,2})(\d+)\b/g,
      (_m, col, row) => `${XLSX.utils.encode_col(XLSX.utils.decode_col(col) - 1)}${row}`
    );

  const formulas: FormulaEntry[] = rawFormulas.map((e) => ({
    cell: shiftCell(e.cell),
    spec: { ...e.spec, f: shiftFormula(e.spec.f) },
  }));

  const ws = XLSX.utils.aoa_to_sheet(rows);
  for (const { cell, spec } of formulas) {
    const cellObj: XLSX.CellObject = spec.z
      ? { f: spec.f, t: spec.t, v: spec.v, z: spec.z }
      : { f: spec.f, t: spec.t, v: spec.v };
    ws[cell] = cellObj;
  }

  const ref = ws['!ref'] || 'A1';
  const rg = XLSX.utils.decode_range(ref);
  for (const { cell } of formulas) {
    const p = XLSX.utils.decode_cell(cell);
    rg.e.r = Math.max(rg.e.r, p.r);
    rg.e.c = Math.max(rg.e.c, p.c);
  }
  ws['!ref'] = XLSX.utils.encode_range(rg);
  ws['!cols'] = [{ wch: 10 }, { wch: 14 }, { wch: 10 }];

  return { ws, rows, formulas };
}

export function buildResultTSV(game: Game, gameNo: number, mode: RecorderMode): string {
  const { rows, formulas } = buildWorksheetData(game, gameNo, mode);
  const M: string[][] = rows.map((r) => Array.from(r, (v) => (v == null ? '' : String(v))));

  for (const { cell, spec } of formulas) {
    const p = XLSX.utils.decode_cell(cell);
    while (M.length <= p.r) M.push([]);
    while (M[p.r].length <= p.c) M[p.r].push('');
    let expr = spec.f;
    if (spec.z === '0%') {
      expr = expr.replace(/^(IF\(.*?,"",)(.*)\)$/, '$1TEXT($2,"0%"))');
    } else if (spec.z === '0.00') {
      expr = expr.replace(/^(IF\(.*?,"",)(.*)\)$/, '$1ROUND($2,2))');
    }
    M[p.r][p.c] = `=${expr}`;
  }

  M.forEach((r, ri) => {
    if (ri > 1 && r[1] && r[2] && /^[\dO]/.test(r[2])) {
      r[2] = r[2]
        .split(', ')
        .map((x) => (/^\d+$/.test(x) ? `${x}Q` : x))
        .join(', ');
    }
  });

  const esc = (v: string) => (/["\t\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return M.map((r) => Array.from(r, (v) => esc(v ?? '')).join('\t')).join('\n');
}

export function buildExcelBlob(store: AppStore, mode: RecorderMode): Blob {
  const wb = XLSX.utils.book_new();
  const used = new Set<string>();

  store.games.forEach((g, i) => {
    const gNo = getGameNumber(store.games, i);
    const rawName = `${g.date.slice(5, 10).replace('-', '')}_${gNo}`;
    let sheetName = rawName.replace(/[\\/?*[\]:]/g, '').slice(0, 28) || '경기';
    if (used.has(sheetName)) sheetName = `${sheetName}_${i}`;
    used.add(sheetName);
    const { ws } = buildWorksheetData(g, gNo, mode);
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  });

  const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function buildBackupPayload(store: AppStore, mode: RecorderMode): BackupPayload {
  return {
    app: MODE_CONFIGS[mode].backupAppTag,
    members: store.members,
    pos: store.pos,
    games: store.games,
  };
}

export function validateAndMergeBackup(
  current: AppStore,
  parsed: unknown,
  mode: RecorderMode
): { ok: true; store: AppStore; addedCount: number } | { ok: false } {
  const config = MODE_CONFIGS[mode];
  if (!parsed || typeof parsed !== 'object') return { ok: false };
  const d = parsed as Partial<BackupPayload>;

  const valid =
    d.app === config.backupAppTag &&
    Array.isArray(d.members) &&
    d.members.every((n) => typeof n === 'string') &&
    Array.isArray(d.games) &&
    d.games.every(
      (g) =>
        g &&
        typeof g.date === 'string' &&
        typeof g.place === 'string' &&
        Array.isArray(g.teams) &&
        [2, 3].includes(g.teams.length) &&
        Object.values(g.pairs || {}).every(
          (p) =>
            Array.isArray(p) &&
            p.length === 2 &&
            p.every((i) => Number.isInteger(i) && i >= 0 && i < g.teams.length)
        ) &&
        g.teams.flat().every((n) => typeof n === 'string') &&
        g.q &&
        typeof g.q === 'object' &&
        Object.values(g.q).every(Array.isArray) &&
        Array.isArray(g.log) &&
        g.log.every(
          (e) =>
            e &&
            typeof e.p === 'string' &&
            e.q >= 1 &&
            e.q <= 7 &&
            config.actions.some((a) => a.key === e.k)
        )
    );

  if (!valid || !d.games || !d.members) return { ok: false };

  const games = [...current.games];
  const toAdd = d.games.filter(
    (g) => !games.some((x) => x.date === g.date && x.log.length >= g.log.length)
  );
  for (const g of toAdd) {
    const idx = games.findIndex((x) => x.date === g.date);
    if (idx < 0) games.push(g);
    else games[idx] = g;
  }

  const members = [...new Set([...current.members, ...d.members])];
  const incomingPos: Record<string, Position> = {};
  for (const [k, v] of Object.entries(d.pos || {})) {
    if (v === 'G' || v === 'F' || v === 'C') incomingPos[k] = v;
  }

  return {
    ok: true,
    addedCount: toAdd.length,
    store: {
      ...current,
      games,
      members,
      pos: { ...incomingPos, ...current.pos },
    },
  };
}

export function renameMemberInStore(
  store: AppStore,
  memberIndex: number,
  newName: string
): AppStore {
  const old = store.members[memberIndex];
  const members = [...store.members];
  members[memberIndex] = newName;

  const pos = { ...store.pos };
  if (pos[old]) {
    pos[newName] = pos[old];
    delete pos[old];
  }

  const mvRecord = <T,>(obj?: Record<string, T>): Record<string, T> => {
    const out: Record<string, T> = {};
    for (const [k, v] of Object.entries(obj || {})) {
      const idx = k.indexOf(':');
      const nextKey = k.slice(idx + 1) === old ? `${k.slice(0, idx + 1)}${newName}` : k;
      out[nextKey] = v;
    }
    return out;
  };

  const games = store.games.map((g) => ({
    ...g,
    teams: g.teams.map((ns) => ns.map((n) => (n === old ? newName : n))),
    q: mvRecord(g.q),
    ex: g.ex ? mvRecord(g.ex) : undefined,
    log: g.log.map((e) => {
      const idx = e.p.indexOf(':');
      return e.p.slice(idx + 1) === old
        ? { ...e, p: `${e.p.slice(0, idx + 1)}${newName}` }
        : e;
    }),
  }));

  return { ...store, members, pos, games };
}

export function getQuarterListForGame(game: Game): number[] {
  return getQuarterList(game.ot || 0);
}

export function getPairOptions(): [number, number][] {
  return PAIR_COMBOS;
}

export function getTeamTimeouts(game: Game, teamIndex: number): number {
  const val = game.to?.[teamIndex];
  return typeof val === 'number' && Number.isFinite(val) ? Math.max(0, val) : 2;
}

function emptyCounts(): Record<StatKey, number> {
  return {
    '2m': 0,
    '2x': 0,
    '3m': 0,
    '3x': 0,
    fm: 0,
    fx: 0,
    or: 0,
    dr: 0,
    as: 0,
    st: 0,
    bk: 0,
    to: 0,
    pf: 0,
  };
}

export function buildPlayerDetailStat(
  game: Game,
  teamIndex: number,
  name: string,
  mode: RecorderMode
): PlayerDetailStat {
  const hasFull = MODE_CONFIGS[mode].hasFullStats;
  const k = playerKey(teamIndex, name);
  const c = emptyCounts();
  const qMapPts: Record<number, number> = {};

  for (const e of game.log) {
    if (e.p !== k) continue;
    c[e.k] = (c[e.k] || 0) + 1;
    const ptsDelta = e.k === '2m' ? 2 : e.k === '3m' ? 3 : e.k === 'fm' ? 1 : 0;
    if (ptsDelta > 0) qMapPts[e.q] = (qMapPts[e.q] || 0) + ptsDelta;
  }

  const quarters = [...(game.q[k] || [])].sort((a, b) => a - b);
  const minutes = quarters.reduce((acc, q) => acc + (q > 4 ? 5 : 10), 0);
  const pts = c['2m'] * 2 + c['3m'] * 3 + c.fm;
  const eff = hasFull
    ? pts +
      c.or * 1.3 +
      c.dr +
      (c.as + c.st + c.bk) * 1.3 -
      (c['2x'] + c['3x'] + c.fx + c.to * 1.3)
    : null;
  const avgEff = eff != null && minutes > 0 ? (eff / minutes) * 10 : null;
  const stars =
    avgEff == null
      ? ''
      : '⭐'.repeat(avgEff >= 9 ? 5 : avgEff >= 6 ? 4 : avgEff >= 3 ? 3 : avgEff >= 0 ? 2 : 1);

  const qList = getQuarterList(game.ot || 0);
  const qPts = qList.map((q) => ({ q, pts: qMapPts[q] || 0 }));

  const roster = game.teams[teamIndex] || [];
  let activeCount = 0;
  let teamPtsSum = 0;
  let teamEffSum = 0;
  let teamEffCount = 0;

  for (const pName of roster) {
    const pk = playerKey(teamIndex, pName);
    const played =
      (game.q[pk] || []).length > 0 || game.log.some((e) => e.p === pk);
    if (!played) continue;
    activeCount += 1;
    const row = computePlayerStatRow(game, teamIndex, pName, mode);
    teamPtsSum += Number(row[hasFull ? 23 : 13] || 0);
    if (hasFull && typeof row[20] === 'number') {
      teamEffSum += row[20];
      teamEffCount += 1;
    }
  }

  return {
    teamIndex,
    name,
    teamName: getTeamName(game, teamIndex),
    pts,
    quarters,
    minutes,
    c,
    qPts,
    eff,
    avgEff,
    stars,
    teamAvgPts: activeCount > 0 ? teamPtsSum / activeCount : 0,
    teamAvgEff: teamEffCount > 0 ? teamEffSum / teamEffCount : null,
  };
}

export function getGameMVP(game: Game, mode: RecorderMode): MVPSummary | null {
  if (!game.log.length) return null;
  const hasFull = MODE_CONFIGS[mode].hasFullStats;
  const candidates: MVPSummary[] = [];

  game.teams.forEach((ns, t) => {
    ns.forEach((n) => {
      const k = playerKey(t, n);
      if (!game.log.some((e) => e.p === k)) return;
      const detail = buildPlayerDetailStat(game, t, n, mode);
      candidates.push({
        teamIndex: t,
        name: n,
        teamName: detail.teamName,
        pts: detail.pts,
        eff: detail.eff,
        pf: detail.c.pf,
      });
    });
  });

  if (!candidates.length) return null;

  candidates.sort((a, b) => {
    if (hasFull && a.eff != null && b.eff != null && b.eff !== a.eff) {
      return b.eff - a.eff;
    }
    if (b.pts !== a.pts) return b.pts - a.pts;
    return a.pf - b.pf;
  });

  return candidates[0];
}

