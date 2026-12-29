import { getLocalNowISO, MODE_CONFIGS } from './constants';
import type { AppStore, Game, Position, RecorderMode } from '../types';

export function createEmptyGame(prev?: Game, teamsOverride?: string[][]): Game {
  return {
    date: getLocalNowISO(),
    place: prev?.place || '',
    teams: teamsOverride ? teamsOverride.map((t) => [...t]) : [[], []],
    q: {},
    log: [],
    tn: [...(prev?.tn || ['', ''])],
    tc: prev?.tc ? [...prev.tc] : undefined,
    mode: prev?.mode,
    pairs: prev?.pairs ? { ...prev.pairs } : undefined,
  };
}

export function normalizeStore(raw: unknown): AppStore {
  const fallback: AppStore = {
    games: [createEmptyGame()],
    i: 0,
    members: [],
    pos: {},
  };

  if (!raw || typeof raw !== 'object') return fallback;
  const parsed = raw as Partial<AppStore>;
  if (!Array.isArray(parsed.games) || parsed.games.length === 0) {
    return {
      ...fallback,
      members: Array.isArray(parsed.members) ? parsed.members : [],
      pos: parsed.pos && typeof parsed.pos === 'object' ? parsed.pos : {},
    };
  }

  const games: Game[] = parsed.games.map((g) => ({
    ...g,
    date: typeof g.date === 'string' ? g.date : getLocalNowISO(),
    place: typeof g.place === 'string' ? g.place : '',
    teams: Array.isArray(g.teams) && g.teams.length >= 2 ? g.teams : [[], []],
    q: g.q && typeof g.q === 'object' ? g.q : {},
    log: Array.isArray(g.log)
      ? g.log.filter((e) => e && (e.k as string) !== 'an')
      : [],
    tn: Array.isArray(g.tn) ? g.tn : ['', ''],
  }));

  const members = Array.isArray(parsed.members)
    ? parsed.members
    : [...new Set(games.flatMap((g) => g.teams.flat()))];

  const pos: Record<string, Position> = {};
  if (parsed.pos && typeof parsed.pos === 'object') {
    for (const [k, v] of Object.entries(parsed.pos)) {
      if (v === 'G' || v === 'F' || v === 'C') pos[k] = v;
    }
  }

  return {
    games,
    i: Math.max(0, Math.min(Number(parsed.i) || 0, games.length - 1)),
    members,
    pos,
    autoShot: typeof parsed.autoShot === 'boolean' ? parsed.autoShot : true,
    showTimeout: typeof parsed.showTimeout === 'boolean' ? parsed.showTimeout : false,
    lastBackup: parsed.lastBackup,
    hintOff: parsed.hintOff,
  };
}

export function loadStore(mode: RecorderMode): AppStore {
  try {
    const raw = localStorage.getItem(MODE_CONFIGS[mode].storageKey);
    if (!raw) return normalizeStore(null);
    return normalizeStore(JSON.parse(raw));
  } catch {
    return normalizeStore(null);
  }
}

export function saveStore(mode: RecorderMode, store: AppStore): void {
  try {
    localStorage.setItem(MODE_CONFIGS[mode].storageKey, JSON.stringify(store));
  } catch {
    // Ignore quota / private browsing errors gracefully
  }
}

export function getSavedGameCount(mode: RecorderMode): number {
  try {
    const raw = localStorage.getItem(MODE_CONFIGS[mode].storageKey);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as Partial<AppStore>;
    if (!Array.isArray(parsed.games)) return 0;
    return parsed.games.filter((g) => Array.isArray(g.log) && g.log.length > 0).length;
  } catch {
    return 0;
  }
}

export function getOtherModeStore(currentMode: RecorderMode): AppStore | null {
  const other: RecorderMode = currentMode === 'record' ? 'lite' : 'record';
  try {
    const raw = localStorage.getItem(MODE_CONFIGS[other].storageKey);
    if (!raw) return null;
    const normalized = normalizeStore(JSON.parse(raw));
    if (!normalized.members.length) return null;
    return normalized;
  } catch {
    return null;
  }
}

export function getRecentGameShortcut(): import('../types').RecentGameShortcut | null {
  const candidates: import('../types').RecentGameShortcut[] = [];
  for (const mode of ['record', 'lite'] as RecorderMode[]) {
    try {
      const raw = localStorage.getItem(MODE_CONFIGS[mode].storageKey);
      if (!raw) continue;
      const s = normalizeStore(JSON.parse(raw));
      s.games.forEach((g, idx) => {
        if (!g.log.length && s.games.length === 1) return;
        const ptsA = g.log.reduce((a, e) => a + (e.p.startsWith('0:') ? (e.k === '2m' ? 2 : e.k === '3m' ? 3 : e.k === 'fm' ? 1 : 0) : 0), 0);
        const ptsB = g.log.reduce((a, e) => a + (e.p.startsWith('1:') ? (e.k === '2m' ? 2 : e.k === '3m' ? 3 : e.k === 'fm' ? 1 : 0) : 0), 0);
        const nameA = g.tn?.[0] || 'A팀';
        const nameB = g.tn?.[1] || 'B팀';
        const scoreLine = `${nameA} ${ptsA} : ${ptsB} ${nameB}`;
        candidates.push({
          mode,
          gameIndex: idx,
          date: g.date,
          scoreLine,
          logCount: g.log.length,
          done: Boolean(g.done),
        });
      });
    } catch {
      // Ignore
    }
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.date.localeCompare(a.date));
  return candidates[0];
}

const THEME_KEY = 'sb-theme';
const MUTE_KEY = 'sb-muted';

export function loadTheme(): 'dark' | 'light' {
  try {
    return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveTheme(theme: 'dark' | 'light'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore
  }
}

export function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore
  }
}

let audioCtx: AudioContext | null = null;

export function ensureAudioContext(): void {
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
  } catch {
    // Audio unavailable
  }
}

export function playBuzzer(): void {
  if (loadMuted()) return;
  try {
    ensureAudioContext();
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = 440;
    osc.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 1);
  } catch {
    // Audio unavailable
  }
}

let activeWakeLock: WakeLockSentinel | null = null;

export async function setWakeLock(on: boolean): Promise<void> {
  try {
    if (on && 'wakeLock' in navigator) {
      activeWakeLock = await navigator.wakeLock.request('screen');
    } else if (!on && activeWakeLock) {
      await activeWakeLock.release();
      activeWakeLock = null;
    }
  } catch {
    // Wake lock not supported or denied
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      textarea.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
