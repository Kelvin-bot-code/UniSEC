import { GitHubCommitRef } from '../types';

const GH_AUTH_PREFIX = 'unisec_gh_auth_v2_';

export interface GitHubAuthProfile {
  login: string;
  avatarUrl: string;
  htmlUrl: string;
  token?: string;
}

export interface GitHubRepoListItem {
  fullName: string;
  name: string;
  description: string;
  htmlUrl: string;
  isPrivate: boolean;
  stars: number;
  language: string;
  updatedAt: string;
}

export interface GitHubRepoSnapshot {
  repoFullName: string;
  name: string;
  description: string;
  htmlUrl: string;
  defaultBranch: string;
  stars: number;
  openIssues: number;
  isPrivate: boolean;
  ownerLogin: string;
  languages: string[];
  rootPaths: string[];
  recentCommits: GitHubCommitRef[];
}

export const GITHUB_CREATE_TOKEN_URL =
  'https://github.com/settings/tokens/new?description=UniSEC+Projects&scopes=repo,read:user';

export function getGitHubAuth(userAlias: string): GitHubAuthProfile | null {
  try {
    const raw = localStorage.getItem(GH_AUTH_PREFIX + (userAlias || 'guest'));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.login) return parsed as GitHubAuthProfile;
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveGitHubAuth(userAlias: string, auth: GitHubAuthProfile | null): void {
  try {
    const key = GH_AUTH_PREFIX + (userAlias || 'guest');
    if (auth) localStorage.setItem(key, JSON.stringify(auth));
    else localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function parseGitHubRepo(raw: string): { owner: string; repo: string } | null {
  const trimmed = raw.trim().replace(/\.git$/i, '').replace(/\/+$/, '');
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/i);
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2] };
  }

  const shortMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (shortMatch) {
    return { owner: shortMatch[1], repo: shortMatch[2] };
  }

  return null;
}

export function slugifyRepoName(title: string): string {
  const clean = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return clean || `unisec-project-${Date.now().toString().slice(-4)}`;
}

async function ghFetch(url: string, options: { token?: string; method?: string; body?: any } = {}): Promise<Response> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (options.token?.trim()) {
    headers.Authorization = `Bearer ${options.token.trim()}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    return await fetch(url, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Direct GitHub Auth via Personal Access Token -> verifies exact GitHub @owner profile.
 */
export async function connectGitHubWithToken(token: string): Promise<GitHubAuthProfile> {
  const clean = token.trim();
  if (!clean) throw new Error('Paste your GitHub Access Token first.');

  const res = await ghFetch('https://api.github.com/user', { token: clean });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || 'Invalid or expired GitHub token.');
  }
  const user = await res.json();
  return {
    login: String(user.login),
    avatarUrl: String(user.avatar_url || ''),
    htmlUrl: String(user.html_url || `https://github.com/${user.login}`),
    token: clean,
  };
}

/**
 * Lists public (or public + private with token) repositories owned by the user.
 */
export async function listGitHubUserRepos(params: {
  token?: string;
  username?: string;
}): Promise<GitHubRepoListItem[]> {
  const cleanTok = params.token?.trim();
  const cleanUser = params.username?.trim().replace(/^@/, '');

  const url = cleanTok
    ? 'https://api.github.com/user/repos?sort=updated&per_page=24&affiliation=owner,collaborator'
    : cleanUser
    ? `https://api.github.com/users/${encodeURIComponent(cleanUser)}/repos?sort=updated&per_page=24`
    : '';

  if (!url) throw new Error('Enter a GitHub username or connect with a GitHub token.');

  const res = await ghFetch(url, { token: cleanTok });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || `Could not fetch repositories (${res.status}).`);
  }

  const list = await res.json();
  if (!Array.isArray(list)) return [];
  return list.map((r: any) => ({
    fullName: String(r.full_name),
    name: String(r.name),
    description: String(r.description || ''),
    htmlUrl: String(r.html_url),
    isPrivate: Boolean(r.private),
    stars: Number(r.stargazers_count || 0),
    language: String(r.language || 'Code'),
    updatedAt: String(r.updated_at || ''),
  }));
}

/**
 * Creates a brand-new GitHub repository directly under the authenticated creator's GitHub account
 * and commits an initial README.md containing their Problem Statement & Neurons.
 */
export async function createGitHubRepoForOwner(params: {
  token: string;
  repoName: string;
  description: string;
  isPrivate: boolean;
  readmeMarkdown: string;
}): Promise<GitHubRepoSnapshot> {
  const cleanTok = params.token.trim();
  if (!cleanTok) {
    throw new Error('Connect your GitHub account with a token to create repositories directly.');
  }

  const slug = slugifyRepoName(params.repoName);
  const createRes = await ghFetch('https://api.github.com/user/repos', {
    token: cleanTok,
    method: 'POST',
    body: {
      name: slug,
      description: params.description.slice(0, 240),
      private: params.isPrivate,
      auto_init: false,
    },
  });

  if (!createRes.ok) {
    const err = await createRes.json().catch(() => ({}));
    const detail = err?.errors?.[0]?.message || err?.message;
    throw new Error(detail || `Failed to create GitHub repo (${createRes.status}). Make sure token has "repo" scope.`);
  }

  const createdRepo = await createRes.json();
  const fullName = String(createdRepo.full_name);

  // Push initial README.md commit under creator ownership
  const utf8Bytes = new TextEncoder().encode(params.readmeMarkdown);
  let bin = '';
  utf8Bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  const contentB64 = btoa(bin);

  await ghFetch(`https://api.github.com/repos/${fullName}/contents/README.md`, {
    token: cleanTok,
    method: 'PUT',
    body: {
      message: `Initialize ${slug} via UniSEC Build Lab`,
      content: contentB64,
    },
  });

  return fetchGitHubRepoSnapshot(fullName, cleanTok);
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

  const repoRes = await ghFetch(base, { token });
  if (!repoRes.ok) {
    const err = await repoRes.json().catch(() => ({}));
    if (repoRes.status === 404) {
      throw new Error('GitHub repository not found (if private, connect your GitHub token).');
    }
    if (repoRes.status === 403 || repoRes.status === 429) {
      throw new Error(err?.message || 'GitHub rate limit reached. Connect your GitHub token.');
    }
    throw new Error(err?.message || `GitHub error (${repoRes.status}).`);
  }

  const repoData = await repoRes.json();

  const [langsRes, commitsRes, contentsRes] = await Promise.allSettled([
    ghFetch(`${base}/languages`, { token }),
    ghFetch(`${base}/commits?per_page=12`, { token }),
    ghFetch(`${base}/contents`, { token }),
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
    ownerLogin: String(repoData.owner?.login || parsed.owner),
    languages,
    rootPaths,
    recentCommits,
  };
}
