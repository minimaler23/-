export type AppView = 'home' | 'record' | 'lite';
export type RecorderMode = 'record' | 'lite';
export type GameMode = '2' | '3m' | '3q';
export type Position = 'G' | 'F' | 'C' | '';
export type JerseyColor = 'w' | 'b';

export type StatKey =
  | '2m'
  | '2x'
  | '3m'
  | '3x'
  | 'fm'
  | 'fx'
  | 'or'
  | 'dr'
  | 'as'
  | 'st'
  | 'bk'
  | 'to'
  | 'pf';

export interface ActionDef {
  key: StatKey;
  label: string;
  code: string;
  shortcut: string;
  color: string;
}

export interface LogEntry {
  p: string; // `${teamIndex}:${playerName}`
  k: StatKey;
  q: number; // 1..4 regular, 5..7 OT1..OT3
}

export interface QuarterClock {
  g: number; // game clock ms
  s: number; // shot clock ms
}

export interface Game {
  id?: string;
  date: string; // YYYY-MM-DDTHH:mm
  place: string;
  teams: string[][];
  q: Record<string, number[]>;
  log: LogEntry[];
  tn: string[];
  tc?: JerseyColor[];
  mode?: GameMode;
  pairs?: Record<number, [number, number]>;
  ot?: number;
  flip?: boolean;
  ptr?: number[];
  pp?: Record<string, number>;
  ex?: Record<string, boolean>;
  cl?: Record<number, QuarterClock>;
  len?: number; // regular quarter length in ms (default 600000)
  poss?: number | null; // team index with possession arrow
  to?: number[]; // remaining timeouts per team
  tadj?: Record<string, { pts?: number; pf?: number }>; // direct clock-screen adjustments keyed by `${teamIndex}:${quarter}`
  done?: boolean;
  doneAt?: number;
  synced?: number;
}

export interface AppStore {
  games: Game[];
  i: number;
  members: string[];
  pos: Record<string, Position>;
  autoShot?: boolean; // auto-reset shot clock to 24s on made 2pt/3pt
  showTimeout?: boolean; // show timeout controls on scoreboard (default false)
  lastBackup?: number;
  hintOff?: boolean;
}

export type ThemeMode = 'dark' | 'light';

export interface PlayerDetailStat {
  teamIndex: number;
  name: string;
  teamName: string;
  pts: number;
  quarters: number[];
  minutes: number;
  c: Record<StatKey, number>;
  qPts: { q: number; pts: number }[];
  eff: number | null;
  avgEff: number | null;
  stars: string;
  teamAvgPts: number;
  teamAvgEff: number | null;
}

export interface MVPSummary {
  teamIndex: number;
  name: string;
  teamName: string;
  pts: number;
  eff: number | null;
  pf: number;
}

export interface RecentGameShortcut {
  mode: RecorderMode;
  gameIndex: number;
  date: string;
  scoreLine: string;
  logCount: number;
  done: boolean;
}

export interface AggStat {
  n: string;
  g: number;
  q: number;
  c: Partial<Record<StatKey, number>>;
  pts: number;
  avg: number;
}

export type StatSortBy = 'pts' | 'avg' | 'g';

export interface PlayerQuickStat {
  pts: number;
  pf: number;
}

export interface BackupPayload {
  app: string;
  members: string[];
  pos: Record<string, Position>;
  games: Game[];
}

export interface ClockRoomState {
  roomId: string;
  gameClockMs: number;
  shotClockMs: number;
  running: boolean;
  quarter: number;
  defaultLenMs: number;
  teamAName: string;
  teamBName: string;
  teamAScore: number;
  teamBScore: number;
  teamAFouls: number;
  teamBFouls: number;
  swapped: boolean;
  buzzerSeq: number;
  updatedAtMs: number;
}
