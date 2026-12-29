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
  const roundId = String(req.query?.roundId || '');
  const store = loadStore();

  if (req.method === 'GET') {
    const scores = (roundId && store.scores[roundId]) || [];
    return res.status(200).json({ scores });
  }

  if (req.method === 'POST') {
    const payload = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const rId = String(payload?.roundId || roundId || '');
    const entry = payload?.entry;
    if (!rId || !entry || !entry.alias) {
      return res.status(400).json({ error: 'Missing roundId or entry' });
    }

    const list = Array.isArray(store.scores[rId]) ? store.scores[rId] : [];
    const existingIdx = list.findIndex((x) => x.alias === entry.alias);
    if (existingIdx >= 0) {
      const prev = list[existingIdx];
      if (entry.score > prev.score || (entry.score === prev.score && entry.timeTakenMs < prev.timeTakenMs)) {
        list[existingIdx] = entry;
      }
    } else {
      list.push(entry);
    }
    list.sort((a, b) => b.score - a.score || a.timeTakenMs - b.timeTakenMs);
    store.scores[rId] = list.slice(0, 50);
    saveStore(store);
    return res.status(200).json({ scores: store.scores[rId] });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
