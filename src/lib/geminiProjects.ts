import { MiniProject, ProjectNeuron, ProjectProofType } from '../types';
import { GitHubRepoSnapshot } from './githubApi';
import { parseDataUrlForGemini } from './projectProof';
import { createSampleProjects } from './sampleProjects';

const PROJECTS_KEY_STORAGE = 'unisec_projects_gemini_key';
const PROJECTS_LOCAL_CACHE = 'unisec_projects_shared_v2';
const PROJECTS_CLEARED_FLAG = 'unisec_projects_cleared_v1';

const FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
];

let cachedModelForProjects: string | null = null;

export function getProjectsGeminiKey(): string {
  const dedicatedEnv = (import.meta.env.VITE_GEMINI_PROJECTS_API_KEY as string | undefined)?.trim();
  if (dedicatedEnv) return dedicatedEnv;
  try {
    const saved = localStorage.getItem(PROJECTS_KEY_STORAGE)?.trim();
    if (saved) return saved;
  } catch {
    // ignore storage errors
  }
  return (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() || '';
}

export function hasCustomProjectsGeminiKey(): boolean {
  const dedicatedEnv = (import.meta.env.VITE_GEMINI_PROJECTS_API_KEY as string | undefined)?.trim();
  if (dedicatedEnv) return true;
  try {
    return Boolean(localStorage.getItem(PROJECTS_KEY_STORAGE)?.trim());
  } catch {
    return false;
  }
}

export function saveProjectsGeminiKey(key: string): void {
  try {
    const clean = key.trim();
    if (clean) localStorage.setItem(PROJECTS_KEY_STORAGE, clean);
    else localStorage.removeItem(PROJECTS_KEY_STORAGE);
    cachedModelForProjects = null;
  } catch {
    // ignore storage errors
  }
}

async function fetchWithTimeout(input: string, init: RequestInit | undefined, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function resolveFlashModel(apiKey: string): Promise<string[]> {
  if (cachedModelForProjects) {
    return [cachedModelForProjects, ...FALLBACK_MODELS.filter((m) => m !== cachedModelForProjects)];
  }
  try {
    const res = await fetchWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      undefined,
      4000
    );
    if (res.ok) {
      const json = await res.json();
      const available = new Set<string>(
        (json?.models || [])
          .filter(
            (m: any) =>
              Array.isArray(m.supportedGenerationMethods) &&
              m.supportedGenerationMethods.includes('generateContent') &&
              typeof m.name === 'string' &&
              m.name.includes('flash') &&
              !m.name.includes('tts') &&
              !m.name.includes('image') &&
              !m.name.includes('transcribe')
          )
          .map((m: any) => m.name.replace(/^models\//, ''))
      );
      const preferredAvailable = FALLBACK_MODELS.filter((m) => available.has(m));
      const extras = Array.from(available).filter(
        (m) => !preferredAvailable.includes(m) && !m.startsWith('gemini-2.5') && !m.includes('hydrogen')
      );
      const combined = [...preferredAvailable, ...extras];
      if (combined.length > 0) return combined.slice(0, 5);
    }
  } catch {
    // fallback to static prioritized list
  }
  return FALLBACK_MODELS;
}

function extractJsonText(raw: string): any {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

async function callProjectsGeminiJson(
  apiKey: string,
  prompt: string,
  imageDataUrl?: string
): Promise<any> {
  if (!apiKey.trim()) {
    throw new Error('No Gemini API key configured for Projects monitoring.');
  }
  const candidates = await resolveFlashModel(apiKey);
  let lastError = 'AI request failed. Please retry.';
  const imagePart = imageDataUrl ? parseDataUrlForGemini(imageDataUrl) : null;
  const requestParts: any[] = [{ text: prompt }];
  if (imagePart) {
    requestParts.push({ inlineData: { mimeType: imagePart.mimeType, data: imagePart.data } });
  }

  for (const model of candidates) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;
    try {
      const res = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: requestParts }],
            generationConfig: {
              temperature: 0.7,
              responseMimeType: 'application/json',
            },
          }),
        },
        18000
      );

      if (res.ok) {
        const data = await res.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const text =
          parts.filter((p: any) => !p.thought && typeof p.text === 'string').pop()?.text ||
          parts[0]?.text;
        if (!text) throw new Error('Empty AI response.');
        cachedModelForProjects = model;
        return extractJsonText(text);
      }

      const errJson = await res.json().catch(() => ({}));
      lastError = errJson?.error?.message || `HTTP ${res.status} (${model})`;
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        throw new Error(lastError);
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        lastError = `Request timed out (${model}).`;
        continue;
      }
      throw err;
    }
  }

  throw new Error(lastError);
}

export function computeOverallProgress(neurons: ProjectNeuron[]): number {
  if (neurons.length === 0) return 0;
  const totalWeight = neurons.reduce((sum, n) => sum + (n.weight || 1), 0);
  if (totalWeight <= 0) return 0;
  const weighted = neurons.reduce((sum, n) => sum + Math.min(100, Math.max(0, n.progress)) * (n.weight || 1), 0);
  return Math.round(weighted / totalWeight);
}

export interface GeneratedIdeaPayload {
  title: string;
  problemStatement: string;
  domain: string;
  techStack: string[];
  neurons: Array<{ label: string; roleHint: string; weight: number }>;
  aiReviewNote: string;
  aiNextPriority: string;
}

export async function generateProjectIdeaWithAI(
  apiKey: string,
  opts: { domain?: string; roughIdea?: string }
): Promise<GeneratedIdeaPayload> {
  const seed = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const modePrompt = opts.roughIdea?.trim()
    ? `Refine this student's rough project idea into a sharp engineering mini-project blueprint: "${opts.roughIdea.trim()}"`
    : `Invent 1 fresh, practical university mini-project idea ${
        opts.domain && opts.domain !== 'All' ? `in the "${opts.domain}" domain` : 'for engineering students'
      } buildable in 1–3 weeks.`;

  const prompt = `You are the technical AI mentor for a university engineering build hub.
Seed: ${seed}
Task: ${modePrompt}

Return STRICT JSON object ONLY matching this schema:
{
  "title": "Concise 3-6 word project title",
  "problemStatement": "Clear 1-2 sentence problem statement naming the pain point and measurable target outcome (max 42 words)",
  "domain": "One short label like AI & ML, Systems, IoT, Campus Utility, or FinTech",
  "techStack": ["Tech1", "Tech2", "Tech3", "Tech4"],
  "neurons": [
    { "label": "Short milestone name (2-3 words)", "roleHint": "Backend | Frontend | AI/ML | IoT | Testing", "weight": 20 }
  ],
  "aiReviewNote": "1 crisp sentence evaluating project feasibility",
  "aiNextPriority": "Exact concrete step #1 to build first"
}
Provide EXACTLY 5 neuron milestones whose weights sum to 100.`;

  const parsed = await callProjectsGeminiJson(apiKey, prompt);
  const rawNeurons = Array.isArray(parsed?.neurons) ? parsed.neurons.slice(0, 6) : [];
  const neurons =
    rawNeurons.length >= 3
      ? rawNeurons.map((n: any, idx: number) => ({
          label: String(n?.label || `Milestone ${idx + 1}`).slice(0, 32),
          roleHint: String(n?.roleHint || 'Fullstack').slice(0, 24),
          weight: Math.max(10, Math.min(40, Math.round(Number(n?.weight || 20)))),
        }))
      : [
          { label: 'Spec & Schema', roleHint: 'Architecture', weight: 15 },
          { label: 'Core Engine', roleHint: 'Backend', weight: 25 },
          { label: 'Live UI', roleHint: 'Frontend', weight: 25 },
          { label: 'AI / API Glue', roleHint: 'Integration', weight: 20 },
          { label: 'QA & Launch', roleHint: 'Testing', weight: 15 },
        ];

  return {
    title: String(parsed?.title || 'Campus Mini Build'),
    problemStatement: String(parsed?.problemStatement || 'Solve a verified campus workflow bottleneck cleanly.'),
    domain: String(parsed?.domain || opts.domain || 'Campus Tech'),
    techStack: Array.isArray(parsed?.techStack)
      ? parsed.techStack.slice(0, 5).map((t: any) => String(t))
      : ['React', 'TypeScript', 'PostgreSQL'],
    neurons,
    aiReviewNote: String(parsed?.aiReviewNote || 'Clear scope and modular neuron breakdown.'),
    aiNextPriority: String(parsed?.aiNextPriority || `Start with ${neurons[0].label}.`),
  };
}

export interface ContributionReviewResult {
  approved: boolean;
  aiScore: number;
  progressDelta: number;
  aiFeedback: string;
  aiNextStep: string;
  aiHealthScore: number;
}

export async function reviewProjectContributionWithAI(params: {
  apiKey: string;
  project: MiniProject;
  neuron: ProjectNeuron;
  summary: string;
  artifactLink?: string;
  proofType?: ProjectProofType;
  proofImageDataUrl?: string;
  authorAlias: string;
}): Promise<ContributionReviewResult> {
  const { apiKey, project, neuron, summary, artifactLink, proofType, proofImageDataUrl, authorAlias } = params;
  const trimmed = summary.trim();
  if (trimmed.length < 8) {
    return {
      approved: false,
      aiScore: 15,
      progressDelta: 0,
      aiFeedback: 'Describe concrete implementation steps, files, tests, or measurements.',
      aiNextStep: `Add specific technical details for "${neuron.label}".`,
      aiHealthScore: project.aiHealthScore,
    };
  }

  const prompt = `You are the strict AI engineering monitor reviewing a mini-project contribution.
Project: ${project.title}
Problem Statement: ${project.problemStatement}
Overall Current Progress: ${project.overallProgress}%
Target Neuron Milestone: ${neuron.label} (Role: ${neuron.roleHint}, Current: ${neuron.progress}%)
Contributor: @${authorAlias}
Proof Type: ${proofType || 'text_log'}
Artifact / Deliverable Link: ${artifactLink?.trim() || 'None provided'}
Visual Screenshot Attached: ${proofImageDataUrl ? 'YES (inspect attached proof image directly for technical substance)' : 'No'}
Submitted Contribution Summary:
"""
${trimmed.slice(0, 1800)}
"""

Rules:
- Approve ONLY if this describes genuine work (and inspect any attached screenshot or artifact URL/context) advancing the problem statement and target neuron. Reject gibberish, spam, unrelated images, or empty claims ("did stuff", "done").
- If approved: aiScore 60..100, progressDelta 8..35 (award higher confidence when solid artifact URL or screenshot proof matches the milestone; remaining room on neuron is ${100 - neuron.progress}%).
- If rejected: approved false, aiScore 0..45, progressDelta 0.
- Keep aiFeedback to 1-2 crisp technical sentences and aiNextStep to 1 concrete action.

Return STRICT JSON ONLY:
{
  "approved": boolean,
  "aiScore": number,
  "progressDelta": number,
  "aiFeedback": string,
  "aiNextStep": string,
  "aiHealthScore": number
}`;

  const parsed = await callProjectsGeminiJson(apiKey, prompt, proofImageDataUrl);
  const approved = Boolean(parsed?.approved);
  const aiScore = Math.max(0, Math.min(100, Math.round(Number(parsed?.aiScore ?? (approved ? 78 : 25)))));
  const rawDelta = approved ? Math.max(5, Math.min(40, Math.round(Number(parsed?.progressDelta ?? 18)))) : 0;
  const cappedDelta = Math.min(100 - neuron.progress, rawDelta);

  return {
    approved,
    aiScore,
    progressDelta: cappedDelta,
    aiFeedback: String(parsed?.aiFeedback || (approved ? 'Contribution verified against problem scope.' : 'Needs concrete technical evidence.')),
    aiNextStep: String(parsed?.aiNextStep || `Continue building ${neuron.label}.`),
    aiHealthScore: Math.max(20, Math.min(100, Math.round(Number(parsed?.aiHealthScore ?? Math.max(project.aiHealthScore, aiScore))))),
  };
}

export async function auditProjectHealthWithAI(
  apiKey: string,
  project: MiniProject
): Promise<{ aiHealthScore: number; aiReviewNote: string; aiNextPriority: string }> {
  const neuronReport = project.neurons
    .map((n) => `- ${n.label} (${n.roleHint}): ${n.progress}%`)
    .join('\n');
  const recentLogs = project.contributions
    .slice(0, 5)
    .map((c) => `- @${c.authorAlias} on ${c.neuronLabel}: ${c.summary.slice(0, 120)} (+${c.progressDelta}%)`)
    .join('\n');

  const prompt = `Audit this student mini-project for engineering health and bottleneck focus.
Title: ${project.title}
Problem Statement: ${project.problemStatement}
Overall Progress: ${project.overallProgress}%
Neuron Milestones:
${neuronReport}
Recent Contributions:
${recentLogs || 'None yet'}

Return STRICT JSON ONLY:
{
  "aiHealthScore": number (0..100),
  "aiReviewNote": "1-2 concise sentences assessing alignment with problem statement & execution balance",
  "aiNextPriority": "1 exact high-impact action naming which lagging neuron needs work next"
}`;

  const parsed = await callProjectsGeminiJson(apiKey, prompt);
  return {
    aiHealthScore: Math.max(25, Math.min(100, Math.round(Number(parsed?.aiHealthScore ?? 75)))),
    aiReviewNote: String(parsed?.aiReviewNote || 'Project scope aligned with milestone neurons.'),
    aiNextPriority: String(parsed?.aiNextPriority || 'Advance the lowest-percentage neuron milestone.'),
  };
}

export async function generateProjectBlueprintFromGitHubWithAI(
  apiKey: string,
  snapshot: GitHubRepoSnapshot
): Promise<{
  title: string;
  problemStatement: string;
  domain: string;
  neurons: Array<{ label: string; roleHint: string; progress: number; weight: number; lastSummary: string }>;
  aiHealthScore: number;
  aiReviewNote: string;
  aiNextPriority: string;
}> {
  const commitLines = snapshot.recentCommits
    .slice(0, 10)
    .map((c) => `- [${c.sha}] ${c.message} (by ${c.author})`)
    .join('\n');

  const prompt = `Analyze this REAL GitHub repository and structure it into a 5-Neuron Progression Tracker.
Repository: ${snapshot.repoFullName}
Description: ${snapshot.description || 'None provided'}
Languages: ${snapshot.languages.join(', ') || 'Unknown'}
Root Files/Folders: ${snapshot.rootPaths.join(', ') || 'Empty'}
Open Issues: ${snapshot.openIssues}
Recent Commits:
${commitLines || 'No commits yet'}

Return STRICT JSON ONLY:
{
  "title": "Clean project title (3-6 words)",
  "problemStatement": "Clear 1-2 sentence problem statement summarizing what this repository builds/solves",
  "domain": "Short domain label e.g. Web, AI & ML, Systems, IoT, or Tooling",
  "neurons": [
    {
      "label": "Module / milestone name (2-3 words)",
      "roleHint": "Backend | Frontend | AI/ML | Database | Testing",
      "progress": 0..100 (estimate realistic % already completed from files and recent commits),
      "weight": 20,
      "lastSummary": "1 concise line stating what commits/files exist for this neuron so far"
    }
  ],
  "aiHealthScore": number (40..100),
  "aiReviewNote": "1-2 crisp sentences evaluating current repo architecture and commit momentum",
  "aiNextPriority": "Concrete next code milestone or fix recommended next"
}
Provide EXACTLY 5 neuron milestones whose weights sum to 100.`;

  const parsed = await callProjectsGeminiJson(apiKey, prompt);
  const rawNeurons = Array.isArray(parsed?.neurons) ? parsed.neurons.slice(0, 6) : [];
  const neurons =
    rawNeurons.length >= 3
      ? rawNeurons.map((n: any, idx: number) => ({
          label: String(n?.label || `Module ${idx + 1}`).slice(0, 32),
          roleHint: String(n?.roleHint || 'Fullstack').slice(0, 24),
          progress: Math.max(0, Math.min(100, Math.round(Number(n?.progress ?? 0)))),
          weight: Math.max(10, Math.min(40, Math.round(Number(n?.weight ?? 20)))),
          lastSummary: String(n?.lastSummary || 'Synced from repository structure.'),
        }))
      : [
          { label: 'Repo Setup', roleHint: 'Architecture', progress: 80, weight: 15, lastSummary: 'Initialized repository.' },
          { label: 'Core Modules', roleHint: 'Backend', progress: 35, weight: 25, lastSummary: 'Active commits detected.' },
          { label: 'Interface Layer', roleHint: 'Frontend', progress: 25, weight: 25, lastSummary: 'Synced tree.' },
          { label: 'Integration', roleHint: 'API', progress: 15, weight: 20, lastSummary: 'In progress.' },
          { label: 'Tests & Docs', roleHint: 'Testing', progress: 10, weight: 15, lastSummary: 'Pending test coverage.' },
        ];

  return {
    title: String(parsed?.title || snapshot.name),
    problemStatement: String(parsed?.problemStatement || snapshot.description || `Build & ship ${snapshot.repoFullName}.`),
    domain: String(parsed?.domain || snapshot.languages[0] || 'Engineering'),
    neurons,
    aiHealthScore: Math.max(35, Math.min(100, Math.round(Number(parsed?.aiHealthScore ?? 75)))),
    aiReviewNote: String(parsed?.aiReviewNote || 'Analyzed live GitHub commits & repository tree.'),
    aiNextPriority: String(parsed?.aiNextPriority || `Advance "${neurons[0].label}".`),
  };
}

export async function syncGitHubRepoWithAI(
  apiKey: string,
  project: MiniProject,
  snapshot: GitHubRepoSnapshot
): Promise<{
  neuronUpdates: Array<{ neuronId: string; newProgress: number; summaryNote: string }>;
  aiHealthScore: number;
  aiReviewNote: string;
  aiNextPriority: string;
  commitsAnalyzed: number;
  earnedCoins: number;
}> {
  const prevSha = project.github?.lastSyncedSha;
  const newCommits = prevSha
    ? snapshot.recentCommits.slice(
        0,
        Math.max(
          0,
          snapshot.recentCommits.findIndex((c) => c.sha === prevSha) === -1
            ? snapshot.recentCommits.length
            : snapshot.recentCommits.findIndex((c) => c.sha === prevSha)
        )
      )
    : snapshot.recentCommits.slice(0, 5);

  const commitsText = (newCommits.length > 0 ? newCommits : snapshot.recentCommits.slice(0, 6))
    .map((c) => `- [${c.sha}] ${c.message} (by ${c.author})`)
    .join('\n');

  const neuronsText = project.neurons
    .map((n) => `- id="${n.id}" | "${n.label}" (${n.roleHint}): current ${n.progress}%`)
    .join('\n');

  const prompt = `Sync real GitHub repository commits to update this project's 5 Neuron Milestones.
Project: ${project.title}
Repo: ${snapshot.repoFullName} | Stars: ${snapshot.stars} | Open Issues: ${snapshot.openIssues}
Problem Statement: ${project.problemStatement}
Current Neurons:
${neuronsText}

Latest GitHub Commits (${newCommits.length} new since last sync):
${commitsText || 'No commits found'}

Rules:
- Map genuine progress from these real commits onto the appropriate neuron(s) by returning "newProgress" >= current progress (capped 100). If no new commits happened, keep progress unchanged.
- Provide "aiHealthScore" (0..100), crisp "aiReviewNote", and concrete "aiNextPriority".

Return STRICT JSON ONLY:
{
  "neuronUpdates": [
    { "neuronId": "exact id", "newProgress": number, "summaryNote": "short commit-backed status" }
  ],
  "aiHealthScore": number,
  "aiReviewNote": string,
  "aiNextPriority": string
}`;

  const parsed = await callProjectsGeminiJson(apiKey, prompt);
  const rawUpdates = Array.isArray(parsed?.neuronUpdates) ? parsed.neuronUpdates : [];
  const updateMap = new Map<string, { newProgress: number; summaryNote: string }>();

  for (const u of rawUpdates) {
    if (u?.neuronId) {
      updateMap.set(String(u.neuronId), {
        newProgress: Math.max(0, Math.min(100, Math.round(Number(u.newProgress ?? 0)))),
        summaryNote: String(u.summaryNote || 'Synced from GitHub.'),
      });
    }
  }

  let totalGain = 0;
  const neuronUpdates = project.neurons.map((n) => {
    const match = updateMap.get(n.id);
    if (!match) {
      return { neuronId: n.id, newProgress: n.progress, summaryNote: n.lastSummary };
    }
    const clamped = Math.max(n.progress, Math.min(100, match.newProgress));
    totalGain += clamped - n.progress;
    return {
      neuronId: n.id,
      newProgress: clamped,
      summaryNote: match.summaryNote,
    };
  });

  const earnedCoins = newCommits.length > 0 && totalGain > 0 ? Math.min(90, 20 + totalGain * 2) : 0;

  return {
    neuronUpdates,
    aiHealthScore: Math.max(30, Math.min(100, Math.round(Number(parsed?.aiHealthScore ?? project.aiHealthScore)))),
    aiReviewNote: String(parsed?.aiReviewNote || 'Synced live repository commits.'),
    aiNextPriority: String(parsed?.aiNextPriority || project.aiNextPriority),
    commitsAnalyzed: newCommits.length,
    earnedCoins,
  };
}

async function seedSamplesIfNeeded(): Promise<MiniProject[]> {
  try {
    if (localStorage.getItem(PROJECTS_CLEARED_FLAG) === '1') {
      return [];
    }
  } catch {
    // ignore storage errors
  }

  const samples = createSampleProjects();
  try {
    localStorage.setItem(PROJECTS_LOCAL_CACHE, JSON.stringify(samples));
  } catch {
    // ignore
  }

  try {
    const res = await fetchWithTimeout(
      '/api/projects',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seedProjects: samples }),
      },
      2500
    );
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.projects) && json.projects.length > 0) {
        try {
          localStorage.setItem(PROJECTS_LOCAL_CACHE, JSON.stringify(json.projects));
        } catch {
          // ignore
        }
        return json.projects as MiniProject[];
      }
    }
  } catch {
    // fallback to local samples cleanly
  }

  return samples;
}

export async function fetchSharedProjects(): Promise<MiniProject[]> {
  let cachedList: MiniProject[] = [];
  try {
    const raw = localStorage.getItem(PROJECTS_LOCAL_CACHE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) cachedList = parsed;
    }
  } catch {
    // ignore
  }

  try {
    const res = await fetchWithTimeout('/api/projects', undefined, 2500);
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.projects) && json.projects.length > 0) {
        try {
          localStorage.setItem(PROJECTS_LOCAL_CACHE, JSON.stringify(json.projects));
        } catch {
          // ignore
        }
        return json.projects as MiniProject[];
      }
      if (cachedList.length > 0) return cachedList;
      return await seedSamplesIfNeeded();
    }
  } catch {
    // static / offline fallback
  }

  if (cachedList.length > 0) return cachedList;
  return await seedSamplesIfNeeded();
}

export async function upsertSharedProject(project: MiniProject): Promise<MiniProject[]> {
  try {
    localStorage.removeItem(PROJECTS_CLEARED_FLAG);
  } catch {
    // ignore
  }
  try {
    const res = await fetchWithTimeout(
      '/api/projects',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project }),
      },
      2500
    );
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.projects)) {
        try {
          localStorage.setItem(PROJECTS_LOCAL_CACHE, JSON.stringify(json.projects));
        } catch {
          // ignore
        }
        return json.projects as MiniProject[];
      }
    }
  } catch {
    // fallback
  }

  const current = await fetchSharedProjects();
  const idx = current.findIndex((p) => p.id === project.id);
  const next = idx >= 0 ? current.map((p) => (p.id === project.id ? project : p)) : [project, ...current];
  try {
    localStorage.setItem(PROJECTS_LOCAL_CACHE, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export async function deleteSharedProject(id: string): Promise<MiniProject[]> {
  try {
    const res = await fetchWithTimeout(`/api/projects?id=${encodeURIComponent(id)}`, { method: 'DELETE' }, 2500);
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.projects)) {
        try {
          localStorage.setItem(PROJECTS_LOCAL_CACHE, JSON.stringify(json.projects));
          if (json.projects.length === 0) localStorage.setItem(PROJECTS_CLEARED_FLAG, '1');
        } catch {
          // ignore
        }
        return json.projects as MiniProject[];
      }
    }
  } catch {
    // fallback
  }

  const current = await fetchSharedProjects();
  const next = current.filter((p) => p.id !== id);
  try {
    localStorage.setItem(PROJECTS_LOCAL_CACHE, JSON.stringify(next));
    if (next.length === 0) localStorage.setItem(PROJECTS_CLEARED_FLAG, '1');
  } catch {
    // ignore
  }
  return next;
}
