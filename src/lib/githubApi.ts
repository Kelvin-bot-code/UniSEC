import { GitHubCommitRef } from '../types';

const GITHUB_PAT_STORAGE = 'unisec_github_pat';

export interface GitHubRepoSnapshot {
  repoFullName: string;
  name: string;
  description: string;
  htmlUrl: string;
  defaultBranch: string;
  stars: number;
  openIssues: number;
  isPrivate: boolean;
  languages: string[];
  rootPaths: string[];
  recentCommits: GitHubCommitRef[];
}

export function getSavedGitHubToken(): string {
  const envTok = (import.meta.env.VITE_GITHUB_TOKEN as string | undefined)?.trim();
  if (envTok) return envTok;
  try {
    return localStorage.getItem(GITHUB_PAT_STORAGE)?.trim() || '';
  } catch {
    return '';
  }
}

export function saveGitHubToken(token: string): void {
  try {
    const clean = token.trim();
    if (clean) localStorage.setItem(GITHUB_PAT_STORAGE, clean);
    else localStorage.removeItem(GITHUB_PAT_STORAGE);
  } catch {
    // ignore storage errors
  }
}

export function parseGitHubRepo(raw: string): { owner: string; repo: string } | null {
  const trimmed = raw.trim().replace(/\.git$/i, '').replace(/\/+$/, '');
  if (!trimmed) return null;

  // Match full URL e.g. https://github.com/owner/repo or github.com/owner/repo
  const urlMatch = trimmed.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/i);
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2] };
  }

  // Match shorthand owner/repo
  const shortMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (shortMatch) {
    return { owner: shortMatch[1], repo: shortMatch[2] };
  }

  return null;
}

async function ghFetch(url: string, token?: string): Promise<Response> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (token?.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    return await fetch(url, { headers, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchGitHubRepoSnapshot(
  repoInput: string,
  token?: string
): Promise<GitHubRepoSnapshot> {
  const parsed = parseGitHubRepo(repoInput);
  if (!parsed) {
    throw new Error('Enter a valid GitHub repo (e.g. "owner/repo" or "https://github.com/owner/repo").');
  }

  const base = `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`;

  const repoRes = await ghFetch(base, token);
  if (!repoRes.ok) {
    const err = await repoRes.json().catch(() => ({}));
    if (repoRes.status === 404) {
      throw new Error('GitHub repository not found (if private, add your GitHub token).');
    }
    if (repoRes.status === 403 || repoRes.status === 429) {
      throw new Error(err?.message || 'GitHub API rate limit reached. Add a GitHub token to continue.');
    }
    throw new Error(err?.message || `GitHub error (${repoRes.status}).`);
  }

  const repoData = await repoRes.json();

  const [langsRes, commitsRes, contentsRes] = await Promise.allSettled([
    ghFetch(`${base}/languages`, token),
    ghFetch(`${base}/commits?per_page=12`, token),
    ghFetch(`${base}/contents`, token),
  ]);

  let languages: string[] = [];
  if (langsRes.status === 'fulfilled' && langsRes.value.ok) {
    const langObj = await langsRes.value.json().catch(() => ({}));
    languages = Object.keys(langObj || {}).slice(0, 6);
  }
  if (languages.length === 0 && repoData.language) {
    languages = [repoData.language];
  }

  let recentCommits: GitHubCommitRef[] = [];
  if (commitsRes.status === 'fulfilled' && commitsRes.value.ok) {
    const commitArr = await commitsRes.value.json().catch(() => []);
    if (Array.isArray(commitArr)) {
      recentCommits = commitArr.slice(0, 12).map((c: any) => ({
        sha: String(c?.sha || '').slice(0, 7),
        message: String(c?.commit?.message || 'Commit').split('\n')[0].slice(0, 120),
        author: String(c?.author?.login || c?.commit?.author?.name || parsed.owner),
        date: String(c?.commit?.author?.date || ''),
        url: String(c?.html_url || `${repoData.html_url}/commit/${c?.sha || ''}`),
      }));
    }
  }

  let rootPaths: string[] = [];
  if (contentsRes.status === 'fulfilled' && contentsRes.value.ok) {
    const items = await contentsRes.value.json().catch(() => []);
    if (Array.isArray(items)) {
      rootPaths = items
        .slice(0, 20)
        .map((item: any) => `${item.type === 'dir' ? '📁 ' : ''}${item.name}`);
    }
  }

  return {
    repoFullName: String(repoData.full_name || `${parsed.owner}/${parsed.repo}`),
    name: String(repoData.name || parsed.repo),
    description: String(repoData.description || ''),
    htmlUrl: String(repoData.html_url || `https://github.com/${parsed.owner}/${parsed.repo}`),
    defaultBranch: String(repoData.default_branch || 'main'),
    stars: Number(repoData.stargazers_count || 0),
    openIssues: Number(repoData.open_issues_count || 0),
    isPrivate: Boolean(repoData.private),
    languages,
    rootPaths,
    recentCommits,
  };
}
