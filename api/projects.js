import fs from 'node:fs';
import path from 'node:path';

const PROJECTS_FILE = path.join('/tmp', 'unisec-projects-cache.json');

function loadProjects() {
  try {
    if (fs.existsSync(PROJECTS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(PROJECTS_FILE, 'utf8'));
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {
    // ignore corrupt cache
  }
  return [];
}

function saveProjects(projects) {
  try {
    fs.writeFileSync(PROJECTS_FILE, JSON.stringify(projects), 'utf8');
  } catch {
    // ignore write errors
  }
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    return res.status(200).json({ projects: loadProjects() });
  }

  if (req.method === 'POST') {
    const payload = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    if (Array.isArray(payload?.seedProjects)) {
      const existing = loadProjects();
      if (!existing || existing.length === 0) {
        saveProjects(payload.seedProjects);
        return res.status(200).json({ projects: payload.seedProjects });
      }
      return res.status(200).json({ projects: existing });
    }
    const project = payload?.project;
    if (!project || !project.id) {
      return res.status(400).json({ error: 'Missing project payload' });
    }
    const current = loadProjects();
    const idx = current.findIndex((p) => p.id === project.id);
    if (idx >= 0) current[idx] = project;
    else current.unshift(project);
    saveProjects(current);
    return res.status(200).json({ project, projects: current });
  }

  if (req.method === 'DELETE') {
    const id = String(req.query?.id || '');
    const current = loadProjects();
    const next = current.filter((p) => p.id !== id);
    saveProjects(next);
    return res.status(200).json({ projects: next });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
