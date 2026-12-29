import fs from 'node:fs';
import path from 'node:path';

const CACHE_FILE = path.join('/tmp', 'unisec-arena-cache.json');

function loadStore() {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      return {
        rounds: parsed?.rounds && typeof parsed.rounds === 'object' ? parsed.rounds : {},
        scores: parsed?.scores && typeof parsed.scores === 'object' ? parsed.scores : {},
      };
    }
  } catch {
    // ignore corrupt cache
  }
  return { rounds: {}, scores: {} };
}

function saveStore(store) {
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify(store), 'utf8');
  } catch {
    // ignore write errors
  }
}

export default async function handler(req, res) {
  const category = String(req.query?.category || '');
  const store = loadStore();

  if (req.method === 'GET') {
    const round = category ? store.rounds[category] || null : null;
    return res.status(200).json({ round });
  }

  if (req.method === 'POST') {
    const payload = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const cat = String(payload?.category || category || '');
    const round = payload?.round;
    const force = Boolean(payload?.force);
    if (!cat || !round) return res.status(400).json({ error: 'Missing category or round' });

    const existing = store.rounds[cat];
    if (!force && existing && Date.now() - Number(existing.createdAt || 0) < 1000 * 60 * 60 * 6) {
      return res.status(200).json({ round: existing, reused: true });
    }

    store.rounds[cat] = round;
    saveStore(store);
    return res.status(200).json({ round, reused: false });
  }

  if (req.method === 'DELETE') {
    if (category && store.rounds[category]) {
      delete store.rounds[category];
      saveStore(store);
    }
    return res.status(200).json({ cleared: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
