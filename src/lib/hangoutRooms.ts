import { isLiveSupabaseConfigured, supabase } from './supabase';

export interface HangoutRoom {
  code: string;
  name: string;
  hostAlias: string;
  hostDept: string;
  focusGame: string;
  visibility: 'public' | 'private';
  maxPlayers: number;
  members: string[];
  isDefault?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface RoomPeerPresence {
  alias: string;
  avatarColor: string;
  jacketColor: string;
  hairColor: string;
  x: number;
  z: number;
  activeTable?: string;
}

const ROOMS_LOCAL_CACHE = 'unisec_hangout_rooms_v1';

export function makeDefaultRooms(): HangoutRoom[] {
  const now = Date.now();
  return [
    {
      code: 'UNIS-7X',
      name: 'Main Rooftop Commons',
      hostAlias: 'campus_host',
      hostDept: 'SEC',
      focusGame: 'All Tables',
      visibility: 'public',
      maxPlayers: 12,
      members: ['rooftop_peer', 'lab_guest'],
      isDefault: true,
      createdAt: now - 3600000,
      updatedAt: now,
    },
    {
      code: 'UNO-24',
      name: 'Midnight Campus UNO Lounge',
      hostAlias: 'arularasi_u',
      hostDept: 'IT',
      focusGame: 'Campus UNO',
      visibility: 'public',
      maxPlayers: 6,
      members: ['arularasi_u', 'aaron_h'],
      isDefault: true,
      createdAt: now - 1800000,
      updatedAt: now,
    },
    {
      code: 'BLUF-88',
      name: 'Block 3 Bluff & Dice Pit',
      hostAlias: 'aadhithya_v',
      hostDept: 'ECE',
      focusGame: 'Bluff Bar',
      visibility: 'public',
      maxPlayers: 8,
      members: ['aadhithya_v', 'alan_b'],
      isDefault: true,
      createdAt: now - 900000,
      updatedAt: now,
    },
  ];
}

function readLocalRooms(): HangoutRoom[] {
  try {
    const raw = localStorage.getItem(ROOMS_LOCAL_CACHE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  const seeded = makeDefaultRooms();
  saveLocalRooms(seeded);
  return seeded;
}

function saveLocalRooms(rooms: HangoutRoom[]): void {
  try {
    localStorage.setItem(ROOMS_LOCAL_CACHE, JSON.stringify(rooms));
  } catch {
    // ignore storage errors
  }
}

export async function fetchHangoutRooms(): Promise<HangoutRoom[]> {
  try {
    const res = await fetch('/api/hangout/rooms');
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.rooms) && json.rooms.length > 0) {
        saveLocalRooms(json.rooms);
        return json.rooms as HangoutRoom[];
      }
      const seeded = makeDefaultRooms();
      await fetch('/api/hangout/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'seed', seedRooms: seeded }),
      }).catch(() => {});
      saveLocalRooms(seeded);
      return seeded;
    }
  } catch {
    // fallback to local cache
  }
  return readLocalRooms();
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 3; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `SEC-${suffix}`;
}

export async function createHangoutRoom(params: {
  name: string;
  hostAlias: string;
  hostDept: string;
  focusGame: string;
  visibility: 'public' | 'private';
  maxPlayers?: number;
}): Promise<{ room: HangoutRoom; rooms: HangoutRoom[] }> {
  const now = Date.now();
  const room: HangoutRoom = {
    code: generateRoomCode(),
    name: params.name.trim() || `@${params.hostAlias}'s Rooftop`,
    hostAlias: params.hostAlias,
    hostDept: params.hostDept,
    focusGame: params.focusGame || 'All Tables',
    visibility: params.visibility,
    maxPlayers: params.maxPlayers || 8,
    members: [params.hostAlias],
    createdAt: now,
    updatedAt: now,
  };

  try {
    const res = await fetch('/api/hangout/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'upsert', room }),
    });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.rooms)) {
        saveLocalRooms(json.rooms);
        return { room, rooms: json.rooms };
      }
    }
  } catch {
    // fallback to local storage
  }

  const local = readLocalRooms();
  const next = [room, ...local.filter((r) => r.code !== room.code)];
  saveLocalRooms(next);
  return { room, rooms: next };
}

export async function joinHangoutRoom(params: {
  code: string;
  memberAlias: string;
}): Promise<{ success: boolean; room?: HangoutRoom; rooms: HangoutRoom[]; error?: string }> {
  const cleanCode = params.code.trim().toUpperCase();
  if (!cleanCode) {
    return { success: false, rooms: readLocalRooms(), error: 'Enter a valid room code.' };
  }

  try {
    const res = await fetch('/api/hangout/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'join', code: cleanCode, memberAlias: params.memberAlias }),
    });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.rooms)) {
        saveLocalRooms(json.rooms);
        return { success: true, room: json.room, rooms: json.rooms };
      }
    } else if (res.status === 404) {
      const localMatch = readLocalRooms().find((r) => r.code === cleanCode);
      if (!localMatch) {
        return { success: false, rooms: readLocalRooms(), error: `Room "${cleanCode}" not found.` };
      }
    }
  } catch {
    // fallback to local cache
  }

  const current = readLocalRooms();
  const target = current.find((r) => r.code === cleanCode);
  if (!target) {
    return { success: false, rooms: current, error: `Room "${cleanCode}" not found.` };
  }
  const updatedRoom: HangoutRoom = {
    ...target,
    members: target.members.includes(params.memberAlias)
      ? target.members
      : [...target.members, params.memberAlias],
    updatedAt: Date.now(),
  };
  const next = current.map((r) => (r.code === cleanCode ? updatedRoom : r));
  saveLocalRooms(next);
  return { success: true, room: updatedRoom, rooms: next };
}

export async function leaveHangoutRoom(code: string, memberAlias: string): Promise<HangoutRoom[]> {
  try {
    const res = await fetch('/api/hangout/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'leave', code, memberAlias }),
    });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.rooms)) {
        saveLocalRooms(json.rooms);
        return json.rooms;
      }
    }
  } catch {
    // fallback
  }
  const next = readLocalRooms()
    .map((r) => (r.code === code ? { ...r, members: r.members.filter((m) => m !== memberAlias) } : r))
    .filter((r) => r.isDefault || r.members.length > 0);
  saveLocalRooms(next);
  return next;
}

/**
 * Connects live avatar & peer presence inside a Hangout Room over Supabase Realtime Presence
 * (and gracefully no-ops if Supabase is not configured).
 */
export function subscribeToRoomPresence(
  roomCode: string,
  self: RoomPeerPresence,
  onPeersChange: (peers: RoomPeerPresence[]) => void
): { updatePosition: (next: Partial<RoomPeerPresence>) => void; disconnect: () => void } {
  if (!isLiveSupabaseConfigured) {
    onPeersChange([]);
    return { updatePosition: () => {}, disconnect: () => {} };
  }

  let currentSelf = { ...self };
  const channel = supabase.channel(`unisec-rooftop-${roomCode}`, {
    config: { presence: { key: self.alias } },
  });

  channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<RoomPeerPresence>();
      const list: RoomPeerPresence[] = [];
      for (const key of Object.keys(state)) {
        const entries = state[key];
        if (entries && entries.length > 0) {
          const item = entries[0];
          if (item.alias && item.alias !== currentSelf.alias) {
            list.push(item);
          }
        }
      }
      onPeersChange(list);
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await channel.track(currentSelf).catch(() => {});
      }
    });

  return {
    updatePosition: (next) => {
      currentSelf = { ...currentSelf, ...next };
      channel.track(currentSelf).catch(() => {});
    },
    disconnect: () => {
      supabase.removeChannel(channel);
    },
  };
}
