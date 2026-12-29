import type { ActionDef, Position, RecorderMode, StatKey } from '../types';

export const ACTION_COLORS: Record<StatKey, string> = {
  '2m': '#2563eb',
  '2x': '#2563eb',
  '3m': '#7c3aed',
  '3x': '#7c3aed',
  fm: '#0e7490',
  fx: '#0e7490',
  or: '#0284c7',
  dr: '#475569',
  as: '#b45309',
  st: '#be185d',
  bk: '#4338ca',
  to: '#b91c1c',
  pf: '#57534e',
};

export const FULL_ACTIONS: ActionDef[] = [
  { key: '2m', label: '2점 성공', code: 'Digit1', shortcut: '1', color: ACTION_COLORS['2m'] },
  { key: '2x', label: '2점 실패', code: 'KeyQ', shortcut: 'Q', color: ACTION_COLORS['2x'] },
  { key: '3m', label: '3점 성공', code: 'Digit2', shortcut: '2', color: ACTION_COLORS['3m'] },
  { key: '3x', label: '3점 실패', code: 'KeyW', shortcut: 'W', color: ACTION_COLORS['3x'] },
  { key: 'fm', label: '자유투 성공', code: 'Digit3', shortcut: '3', color: ACTION_COLORS.fm },
  { key: 'fx', label: '자유투 실패', code: 'KeyE', shortcut: 'E', color: ACTION_COLORS.fx },
  { key: 'or', label: '공격 리바', code: 'KeyR', shortcut: 'R', color: ACTION_COLORS.or },
  { key: 'dr', label: '수비 리바', code: 'KeyF', shortcut: 'F', color: ACTION_COLORS.dr },
  { key: 'as', label: '어시스트', code: 'KeyA', shortcut: 'A', color: ACTION_COLORS.as },
  { key: 'st', label: '스틸', code: 'KeyS', shortcut: 'S', color: ACTION_COLORS.st },
  { key: 'bk', label: '블록', code: 'KeyB', shortcut: 'B', color: ACTION_COLORS.bk },
  { key: 'to', label: '턴오버', code: 'KeyT', shortcut: 'T', color: ACTION_COLORS.to },
  { key: 'pf', label: '파울', code: 'KeyV', shortcut: 'V', color: ACTION_COLORS.pf },
];

export const LITE_ACTIONS: ActionDef[] = [
  ...FULL_ACTIONS.slice(0, 6),
  FULL_ACTIONS[12], // pf
];

export const FULL_HEADERS =
  '이름,출전(Q),출전(T),2(성),2(시),2(%),3(성),3(시),3(%),자(성),자(시),자(%),오(리),디(리),합계,어시,스틸,블록,턴오버,파울,팀기여도,Q평균 팀기여도,별점,점수'.split(
    ','
  );

export const LITE_HEADERS =
  '이름,출전(Q),출전(T),2(성),2(시),2(%),3(성),3(시),3(%),자(성),자(시),자(%),파울,점수'.split(
    ','
  );

export const TEAM_FULL_HEADERS =
  '팀,2(성),2(시),2(%),3(성),3(시),3(%),자(성),자(시),자(%),오(리),디(리),합계,어시,스틸,블록,턴오버,파울,팀기여도,점수'.split(
    ','
  );

export const TEAM_LITE_HEADERS =
  '팀,2(성),2(시),2(%),3(성),3(시),3(%),자(성),자(시),자(%),파울,점수'.split(
    ','
  );

export interface ModeConfig {
  mode: RecorderMode;
  storageKey: string;
  backupAppTag: string;
  backupPrefix: string;
  excelFilename: string;
  title: string;
  subtitle: string;
  actions: ActionDef[];
  headers: string[];
  hasClock: boolean;
  hasFullStats: boolean;
}

export const MODE_CONFIGS: Record<RecorderMode, ModeConfig> = {
  record: {
    mode: 'record',
    storageKey: 'sb',
    backupAppTag: '스코어보드',
    backupPrefix: '스코어보드_백업_',
    excelFilename: '스코어보드_기록.xlsx',
    title: '기록 전용',
    subtitle: '경기 시계·24초·버저 포함 · 전체 기록·팀기여도',
    actions: FULL_ACTIONS,
    headers: FULL_HEADERS,
    hasClock: true,
    hasFullStats: true,
  },
  lite: {
    mode: 'lite',
    storageKey: 'sb-lite',
    backupAppTag: '간소화기록',
    backupPrefix: '간소화_백업_',
    excelFilename: '스코어보드_간소화.xlsx',
    title: '기록 전용 간소화',
    subtitle: '경기 시계·24초·버저 포함 · 2점/3점/자유투/파울',
    actions: LITE_ACTIONS,
    headers: LITE_HEADERS,
    hasClock: true,
    hasFullStats: false,
  },
};

export const PAIR_COMBOS: [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 0],
];

export const POS_LABELS: Record<Exclude<Position, ''>, string> = {
  G: '가드',
  F: '포워드',
  C: '센터',
};

export const TEAM_LETTERS = 'ABC';
export const DEFAULT_GAME_LEN_MS = 600000; // 10 min
export const OT_LEN_MS = 300000; // 5 min
export const SHOT_CLOCK_24_MS = 24000;
export const SHOT_CLOCK_14_MS = 14000;
export const MAX_GAME_LEN_MS = 5940000; // 99 min
export const QUARTER_BREAK_MS = 120000; // 2 min (between 1-2Q and 3-4Q)
export const HALFTIME_BREAK_MS = 900000; // 15 min (between 2-3Q)

export interface QuarterBreakInfo {
  label: string;
  durationSec: number;
  nextQuarter: number;
}

export function getQuarterBreakInfo(completedQuarter: number): QuarterBreakInfo | null {
  if (completedQuarter === 1) {
    return {
      label: '1→2쿼터 휴식',
      durationSec: QUARTER_BREAK_MS / 1000,
      nextQuarter: 2,
    };
  }
  if (completedQuarter === 2) {
    return {
      label: '하프타임 휴식',
      durationSec: HALFTIME_BREAK_MS / 1000,
      nextQuarter: 3,
    };
  }
  if (completedQuarter === 3) {
    return {
      label: '3→4쿼터 휴식',
      durationSec: QUARTER_BREAK_MS / 1000,
      nextQuarter: 4,
    };
  }
  return null;
}

export function getQuarterLabel(q: number): string {
  return q <= 4 ? `${q}쿼터` : `연장${q - 4}`;
}

export function getQuarterShort(q: number): string {
  return q <= 4 ? `${q}Q` : `OT${q - 4}`;
}

export function getQuarterList(ot = 0): number[] {
  return Array.from({ length: 4 + ot }, (_, i) => i + 1);
}

export function getLocalNowISO(): string {
  return new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

export function playerKey(teamIndex: number, name: string): string {
  return `${teamIndex}:${name}`;
}

export function parsePlayerKey(key: string): { teamIndex: number; name: string } {
  const idx = key.indexOf(':');
  return {
    teamIndex: Number(key.slice(0, idx)),
    name: key.slice(idx + 1),
  };
}
