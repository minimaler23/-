import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { MAX_GAME_LEN_MS, SHOT_CLOCK_24_MS } from './constants';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { ClockRoomState } from '../types';

const ROOM_ID_RE = /^[A-Z0-9]{6}$/;
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeRoomId(raw: string): string | null {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return ROOM_ID_RE.test(cleaned) ? cleaned : null;
}

export function generateRoomId(): string {
  let id = '';
  for (let i = 0; i < 6; i += 1) {
    id += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return id;
}

export function buildClockShareUrl(roomId: string): string {
  const base = window.location.href.split('#')[0];
  return `${base}#clock/${roomId}`;
}

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function clampName(raw: string, fallback: string): string {
  const trimmed = raw.trim().slice(0, 20);
  return trimmed.length > 0 ? trimmed : fallback;
}

function sanitizeRoomPayload(room: ClockRoomState) {
  return {
    roomId: room.roomId,
    gameClockMs: clampInt(room.gameClockMs, 0, MAX_GAME_LEN_MS),
    shotClockMs: clampInt(room.shotClockMs, 0, SHOT_CLOCK_24_MS),
    running: Boolean(room.running),
    quarter: clampInt(room.quarter, 1, 7),
    defaultLenMs: clampInt(room.defaultLenMs, 60000, MAX_GAME_LEN_MS),
    teamAName: clampName(room.teamAName, 'A팀'),
    teamBName: clampName(room.teamBName, 'B팀'),
    teamAScore: clampInt(room.teamAScore, 0, 999),
    teamBScore: clampInt(room.teamBScore, 0, 999),
    teamAFouls: clampInt(room.teamAFouls, 0, 99),
    teamBFouls: clampInt(room.teamBFouls, 0, 99),
    swapped: Boolean(room.swapped),
    buzzerSeq: clampInt(room.buzzerSeq, 0, 999999),
    updatedAtMs: clampInt(room.updatedAtMs, 1000000000000, 4102444800000),
  };
}

export function computeLiveClocks(
  room: ClockRoomState,
  nowMs: number = Date.now()
): { g: number; s: number } {
  if (!room.running) {
    return { g: room.gameClockMs, s: room.shotClockMs };
  }
  const elapsed = Math.max(0, nowMs - room.updatedAtMs);
  return {
    g: Math.max(0, room.gameClockMs - elapsed),
    s: Math.max(0, room.shotClockMs - elapsed),
  };
}

export async function createClockRoom(initial: ClockRoomState): Promise<void> {
  const path = `clockRooms/${initial.roomId}`;
  const clean = sanitizeRoomPayload(initial);
  try {
    await setDoc(doc(db, 'clockRooms', clean.roomId), {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchClockRoom(roomId: string): Promise<ClockRoomState | null> {
  const normalized = normalizeRoomId(roomId);
  if (!normalized) return null;
  const path = `clockRooms/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'clockRooms', normalized));
    if (!snap.exists()) return null;
    return snap.data() as ClockRoomState;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateClockRoom(
  roomId: string,
  patch: Partial<Omit<ClockRoomState, 'roomId'>>
): Promise<void> {
  const normalized = normalizeRoomId(roomId);
  if (!normalized) return;
  const path = `clockRooms/${normalized}`;
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (patch.gameClockMs !== undefined) {
    cleanPatch.gameClockMs = clampInt(patch.gameClockMs, 0, MAX_GAME_LEN_MS);
  }
  if (patch.shotClockMs !== undefined) {
    cleanPatch.shotClockMs = clampInt(patch.shotClockMs, 0, SHOT_CLOCK_24_MS);
  }
  if (patch.running !== undefined) {
    cleanPatch.running = Boolean(patch.running);
  }
  if (patch.quarter !== undefined) {
    cleanPatch.quarter = clampInt(patch.quarter, 1, 7);
  }
  if (patch.defaultLenMs !== undefined) {
    cleanPatch.defaultLenMs = clampInt(patch.defaultLenMs, 60000, MAX_GAME_LEN_MS);
  }
  if (patch.teamAName !== undefined) {
    cleanPatch.teamAName = clampName(patch.teamAName, 'A팀');
  }
  if (patch.teamBName !== undefined) {
    cleanPatch.teamBName = clampName(patch.teamBName, 'B팀');
  }
  if (patch.teamAScore !== undefined) {
    cleanPatch.teamAScore = clampInt(patch.teamAScore, 0, 999);
  }
  if (patch.teamBScore !== undefined) {
    cleanPatch.teamBScore = clampInt(patch.teamBScore, 0, 999);
  }
  if (patch.teamAFouls !== undefined) {
    cleanPatch.teamAFouls = clampInt(patch.teamAFouls, 0, 99);
  }
  if (patch.teamBFouls !== undefined) {
    cleanPatch.teamBFouls = clampInt(patch.teamBFouls, 0, 99);
  }
  if (patch.swapped !== undefined) {
    cleanPatch.swapped = Boolean(patch.swapped);
  }
  if (patch.buzzerSeq !== undefined) {
    cleanPatch.buzzerSeq = clampInt(patch.buzzerSeq, 0, 999999);
  }
  cleanPatch.updatedAtMs = clampInt(
    patch.updatedAtMs ?? Date.now(),
    1000000000000,
    4102444800000
  );

  try {
    await updateDoc(doc(db, 'clockRooms', normalized), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeClockRoom(
  roomId: string,
  onData: (room: ClockRoomState | null) => void,
  onError?: (error: Error) => void
): () => void {
  const normalized = normalizeRoomId(roomId);
  if (!normalized) {
    onData(null);
    return () => {};
  }
  const path = `clockRooms/${normalized}`;
  return onSnapshot(
    doc(db, 'clockRooms', normalized),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data() as ClockRoomState);
    },
    (error) => {
      console.error('Clock room subscription error:', error);
      onError?.(error);
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (!onError) throw wrapped;
      }
    }
  );
}
