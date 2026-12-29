import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

interface CacheStore {
  rounds: Record<string, any>;
  scores: Record<string, any[]>;
}

const CACHE_FILE = path.resolve(process.cwd(), '.vite', 'arena-cache.json');

function loadArenaCache(): CacheStore {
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

function saveArenaCache(store: CacheStore): void {
  try {
    fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
    fs.writeFileSync(CACHE_FILE, JSON.stringify(store), 'utf8');
  } catch {
    // ignore write failures
  }
}

function readJsonBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, data: any): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

function arenaSharedPlugin(): Plugin {
  return {
    name: 'unisec-arena-shared-cache',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/arena/')) return next();

        const url = new URL(req.url, 'http://localhost');
        const store = loadArenaCache();

        if (url.pathname === '/api/arena/round') {
          const category = url.searchParams.get('category') || '';

          if (req.method === 'GET') {
            const round = category ? store.rounds[category] || null : null;
            return sendJson(res, 200, { round });
          }

          if (req.method === 'POST') {
            try {
              const payload = await readJsonBody(req);
              const cat = String(payload?.category || category || '');
              const round = payload?.round;
              const force = Boolean(payload?.force);
              if (!cat || !round) return sendJson(res, 400, { error: 'Missing category or round' });

              // Keep existing round if another user finished generating seconds earlier unless forced
              const existing = store.rounds[cat];
              if (!force && existing && Date.now() - Number(existing.createdAt || 0) < 1000 * 60 * 60 * 6) {
                return sendJson(res, 200, { round: existing, reused: true });
              }

              store.rounds[cat] = round;
              saveArenaCache(store);
              return sendJson(res, 200, { round, reused: false });
            } catch {
              return sendJson(res, 400, { error: 'Invalid JSON payload' });
            }
          }

          if (req.method === 'DELETE') {
            if (category && store.rounds[category]) {
              delete store.rounds[category];
              saveArenaCache(store);
            }
            return sendJson(res, 200, { cleared: true });
          }
        }

        if (url.pathname === '/api/arena/scores') {
          const roundId = url.searchParams.get('roundId') || '';

          if (req.method === 'GET') {
            const list = (roundId && store.scores[roundId]) || [];
            return sendJson(res, 200, { scores: list });
          }

          if (req.method === 'POST') {
            try {
              const payload = await readJsonBody(req);
              const rId = String(payload?.roundId || roundId || '');
              const entry = payload?.entry;
              if (!rId || !entry || !entry.alias) {
                return sendJson(res, 400, { error: 'Missing roundId or entry' });
              }
              const list = Array.isArray(store.scores[rId]) ? store.scores[rId] : [];
              const existingIdx = list.findIndex((x: any) => x.alias === entry.alias);
              if (existingIdx >= 0) {
                // Keep best attempt (highest score, then fastest time)
                const prev = list[existingIdx];
                if (
                  entry.score > prev.score ||
                  (entry.score === prev.score && entry.timeTakenMs < prev.timeTakenMs)
                ) {
                  list[existingIdx] = entry;
                }
              } else {
                list.push(entry);
              }
              list.sort((a: any, b: any) => b.score - a.score || a.timeTakenMs - b.timeTakenMs);
              store.scores[rId] = list.slice(0, 50);
              saveArenaCache(store);
              return sendJson(res, 200, { scores: store.scores[rId] });
            } catch {
              return sendJson(res, 400, { error: 'Invalid JSON payload' });
            }
          }
        }

        return next();
      });
    },
  };
}

const PROJECTS_FILE = path.resolve(process.cwd(), '.vite', 'projects-cache.json');

function loadProjectsCache(): any[] | null {
  try {
    if (fs.existsSync(PROJECTS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(PROJECTS_FILE, 'utf8'));
      return Array.isArray(parsed) ? parsed : null;
    }
  } catch {
    // ignore corrupt cache
  }
  return null;
}

function saveProjectsCache(projects: any[]): void {
  try {
    fs.mkdirSync(path.dirname(PROJECTS_FILE), { recursive: true });
    fs.writeFileSync(PROJECTS_FILE, JSON.stringify(projects), 'utf8');
  } catch {
    // ignore write failures
  }
}

function projectsSharedPlugin(): Plugin {
  return {
    name: 'unisec-projects-shared-cache',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/projects')) return next();

        const url = new URL(req.url, 'http://localhost');

        if (req.method === 'GET') {
          const projects = loadProjectsCache();
          return sendJson(res, 200, { projects });
        }

        if (req.method === 'POST') {
          try {
            const payload = await readJsonBody(req);
            if (Array.isArray(payload?.seedProjects)) {
              const existing = loadProjectsCache();
              if (!existing || existing.length === 0) {
                saveProjectsCache(payload.seedProjects);
                return sendJson(res, 200, { projects: payload.seedProjects });
              }
              return sendJson(res, 200, { projects: existing });
            }

            const project = payload?.project;
            if (!project || !project.id) {
              return sendJson(res, 400, { error: 'Missing project payload' });
            }
            const current = loadProjectsCache() || [];
            const idx = current.findIndex((p: any) => p.id === project.id);
            if (idx >= 0) {
              current[idx] = project;
            } else {
              current.unshift(project);
            }
            saveProjectsCache(current);
            return sendJson(res, 200, { project, projects: current });
          } catch {
            return sendJson(res, 400, { error: 'Invalid JSON payload' });
          }
        }

        if (req.method === 'DELETE') {
          const id = url.searchParams.get('id') || '';
          const current = loadProjectsCache() || [];
          const next = current.filter((p: any) => p.id !== id);
          saveProjectsCache(next);
          return sendJson(res, 200, { projects: next });
        }

        return next();
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), arenaSharedPlugin(), projectsSharedPlugin()],
  resolve: {
    alias: {
      '@': '/src',
    },
  },
  server: {
    port: 3000,
    host: true,
  },
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('three-stdlib') || id.includes('@react-three')) {
            return 'vendor-r3f';
          }
          if (id.includes('node_modules/three/')) {
            return 'vendor-three';
          }
          if (id.includes('html5-qrcode')) {
            return 'vendor-qrcode-scanner';
          }
          if (id.includes('@supabase')) {
            return 'vendor-supabase';
          }
          if (id.includes('lucide-react')) {
            return 'vendor-icons';
          }
          if (id.includes('react-dom') || id.includes('node_modules/react/')) {
            return 'vendor-react';
          }
        },
      },
    },
  },
});
