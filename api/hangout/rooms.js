import fs from 'node:fs';
import path from 'node:path';

const ROOMS_FILE = path.join('/tmp', 'unisec-hangout-rooms.json');
const ROOM_TTL_MS = 1000 * 60 * 90;

function loadRooms() {
  try {
    if (fs.existsSync(ROOMS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
      if (Array.isArray(parsed)) {
        const cutoff = Date.now() - ROOM_TTL_MS;
        return parsed.filter((r) => (r.updatedAt || r.createdAt || 0) >= cutoff);
      }
    }
  } catch {
    // ignore corrupt cache
  }
  return [];
}

function saveRooms(rooms) {
  try {
    fs.writeFileSync(ROOMS_FILE, JSON.stringify(rooms), 'utf8');
  } catch {
    // ignore write failures
  }
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const rooms = loadRooms();
    return res.status(200).json({ rooms });
  }

  if (req.method === 'POST') {
    const payload = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const action = payload?.action || 'upsert';
    let rooms = loadRooms();

    if (action === 'seed' && Array.isArray(payload?.seedRooms)) {
      if (rooms.length === 0) {
        saveRooms(payload.seedRooms);
        return res.status(200).json({ rooms: payload.seedRooms });
      }
      return res.status(200).json({ rooms });
    }

    if (action === 'join' && payload?.code && payload?.memberAlias) {
      const code = String(payload.code).trim().toUpperCase();
      const idx = rooms.findIndex((r) => r.code === code);
      if (idx < 0) {
        return res.status(404).json({ error: `Room "${code}" not found.` });
      }
      const room = rooms[idx];
      const members = Array.isArray(room.members) ? room.members : [];
      if (!members.includes(payload.memberAlias)) {
        members.push(payload.memberAlias);
      }
      rooms[idx] = { ...room, members, updatedAt: Date.now() };
      saveRooms(rooms);
      return res.status(200).json({ room: rooms[idx], rooms });
    }

    if (action === 'leave' && payload?.code && payload?.memberAlias) {
      const code = String(payload.code).trim().toUpperCase();
      rooms = rooms
        .map((r) =>
          r.code === code
            ? {
                ...r,
                members: (r.members || []).filter((m) => m !== payload.memberAlias),
                updatedAt: Date.now(),
              }
            : r
        )
        .filter((r) => r.isDefault || (r.members && r.members.length > 0));
      saveRooms(rooms);
      return res.status(200).json({ rooms });
    }

    const room = payload?.room;
    if (!room || !room.code) {
      return res.status(400).json({ error: 'Missing room payload' });
    }
    const idx = rooms.findIndex((r) => r.code === room.code);
    if (idx >= 0) rooms[idx] = { ...rooms[idx], ...room, updatedAt: Date.now() };
    else rooms.unshift({ ...room, updatedAt: Date.now() });
    saveRooms(rooms);
    return res.status(200).json({ room, rooms });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
