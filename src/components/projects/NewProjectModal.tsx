import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  GitBranch,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { useUni } from '../../context/UniContext';
import { GitHubRepoBinding, MiniProject, ProjectVisibility, UserProfile } from '../../types';
import {
  computeOverallProgress,
  generateProjectBlueprintFromGitHubWithAI,
  generateProjectIdeaWithAI,
} from '../../lib/geminiProjects';
import {
  connectGitHubWithToken,
  createGitHubRepoForOwner,
  fetchGitHubRepoSnapshot,
  GITHUB_CREATE_TOKEN_URL,
  GitHubAuthProfile,
  GitHubRepoListItem,
  GitHubRepoSnapshot,
} from '../../lib/githubApi';
import { sounds } from '../../lib/soundEffects';
import { searchRealStudents } from '../../lib/studentDirectory';

interface NewProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiKey: string;
  ghAuth: GitHubAuthProfile | null;
  ghRepos: GitHubRepoListItem[];
  onConnectedGitHub: (auth: GitHubAuthProfile) => Promise<void>;
  onCreated: (project: MiniProject) => Promise<void>;
  onOpenApiKeyPrompt: () => void;
}

const DOMAIN_OPTIONS = ['All', 'AI & ML', 'Campus Utility', 'IoT & Systems', 'FinTech', 'Web & Security'];

interface DraftNeuron {
  label: string;
  roleHint: string;
  weight: number;
  progress?: number;
  lastSummary?: string;
}

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  isOpen,
  onClose,
  apiKey,
  ghAuth,
  ghRepos,
  onConnectedGitHub,
  onCreated,
  onOpenApiKeyPrompt,
}) => {
  const { currentUser, isAuthenticated, allUsers } = useUni();

  const [githubUrlInput, setGithubUrlInput] = useState('');
  const [importedSnapshot, setImportedSnapshot] = useState<GitHubRepoSnapshot | null>(null);
  const [isImportingGh, setIsImportingGh] = useState(false);

  // Direct GitHub auth & repo creation under idea creator's ownership
  const [createOnGitHub, setCreateOnGitHub] = useState(true);
  const [repoPrivacy, setRepoPrivacy] = useState<'public' | 'private'>('public');
  const [inlineGhToken, setInlineGhToken] = useState('');
  const [isConnectingGh, setIsConnectingGh] = useState(false);

  const [domain, setDomain] = useState('All');
  const [roughIdea, setRoughIdea] = useState('');
  const [title, setTitle] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [techStackInput, setTechStackInput] = useState('React, TypeScript');
  const [visibility, setVisibility] = useState<ProjectVisibility>('public');
  const [selectedMembers, setSelectedMembers] = useState<string[]>(() =>
    isAuthenticated ? [currentUser.alias] : []
  );
  const [memberSearch, setMemberSearch] = useState('');
  const [neurons, setNeurons] = useState<DraftNeuron[]>([
    { label: 'Architecture & Schema', roleHint: 'Backend', weight: 20 },
    { label: 'Core Logic Engine', roleHint: 'Fullstack', weight: 25 },
    { label: 'Interactive UI', roleHint: 'Frontend', weight: 20 },
    { label: 'API & Data Sync', roleHint: 'Integration', weight: 20 },
    { label: 'Testing & Polish', roleHint: 'QA', weight: 15 },
  ]);

  const [aiHealthScore, setAiHealthScore] = useState(80);
  const [aiReviewNote, setAiReviewNote] = useState('');
  const [aiNextPriority, setAiNextPriority] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [directoryHits, setDirectoryHits] = useState<UserProfile[]>([]);

  useEffect(() => {
    const q = memberSearch.trim();
    if (q.length < 2) {
      setDirectoryHits([]);
      return;
    }
    let active = true;
    searchRealStudents(q, 8).then((res) => {
      if (active) setDirectoryHits(res);
    });
    return () => {
      active = false;
    };
  }, [memberSearch]);

  const filteredCandidates = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    const live = allUsers
      .filter((u: UserProfile) => u.alias !== currentUser.alias)
      .filter((u: UserProfile) => {
        if (!q) return true;
        return (
          u.alias.toLowerCase().includes(q) ||
          u.legal_name.toLowerCase().includes(q) ||
          u.dept.toLowerCase().includes(q) ||
          u.skills.some((s) => s.toLowerCase().includes(q))
        );
      });
    const seen = new Set<string>();
    const combined: UserProfile[] = [];
    for (const u of [...live, ...directoryHits]) {
      if (u.alias !== currentUser.alias && !seen.has(u.alias)) {
        seen.add(u.alias);
        combined.push(u);
      }
    }
    return combined.slice(0, 10);
  }, [allUsers, directoryHits, memberSearch, currentUser.alias]);

  if (!isOpen) return null;

  const ownerAlias = isAuthenticated ? currentUser.alias : 'guest_builder';

  const handleQuickAuthToken = async () => {
    if (!inlineGhToken.trim()) return;
    sounds.playClick();
    setIsConnectingGh(true);
    setErrorMsg(null);
    try {
      const auth = await connectGitHubWithToken(inlineGhToken);
      await onConnectedGitHub(auth);
      setInlineGhToken('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not verify GitHub token.');
    } finally {
      setIsConnectingGh(false);
    }
  };

  const handleImportFromGitHub = async (explicitRepo?: string) => {
    const target = explicitRepo?.trim() || githubUrlInput.trim();
    if (!target) {
      setErrorMsg('Enter a GitHub repository URL or select one above.');
      return;
    }

    sounds.playClick();
    setErrorMsg(null);
    setIsImportingGh(true);

    try {
      const snapshot = await fetchGitHubRepoSnapshot(target, ghAuth?.token);
      setImportedSnapshot(snapshot);
      setCreateOnGitHub(false);
      setGithubUrlInput(snapshot.repoFullName);
      setTechStackInput(snapshot.languages.join(', ') || 'TypeScript');

      if (apiKey.trim()) {
        const bp = await generateProjectBlueprintFromGitHubWithAI(apiKey, snapshot);
        setTitle(bp.title);
        setProblemStatement(bp.problemStatement);
        setDomain(bp.domain);
        setNeurons(bp.neurons);
        setAiHealthScore(bp.aiHealthScore);
        setAiReviewNote(bp.aiReviewNote);
        setAiNextPriority(bp.aiNextPriority);
      } else {
        setTitle(snapshot.name);
        setProblemStatement(snapshot.description || `Track commits & milestones for ${snapshot.repoFullName}.`);
        setAiReviewNote(`Connected ${snapshot.repoFullName} (${snapshot.recentCommits.length} commits loaded).`);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not import GitHub repository.');
    } finally {
      setIsImportingGh(false);
    }
  };

  const handleGenerateIdea = async (useRoughPrompt: boolean) => {
    if (!apiKey.trim()) {
      onOpenApiKeyPrompt();
      setErrorMsg('Add your Gemini API key first to generate project ideas.');
      return;
    }

    sounds.playClick();
    setErrorMsg(null);
    setIsGenerating(true);

    try {
      const idea = await generateProjectIdeaWithAI(apiKey, {
        domain,
        roughIdea: useRoughPrompt ? roughIdea : undefined,
      });
      setTitle(idea.title);
      setProblemStatement(idea.problemStatement);
      setTechStackInput(idea.techStack.join(', '));
      setNeurons(idea.neurons);
      setAiReviewNote(idea.aiReviewNote);
      setAiNextPriority(idea.aiNextPriority);
      if (idea.domain) setDomain(idea.domain);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not generate project idea.');
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleMember = (alias: string) => {
    sounds.playClick();
    setSelectedMembers((prev) =>
      prev.includes(alias) ? prev.filter((a) => a !== alias) : [...prev, alias]
    );
  };

  const updateNeuron = (idx: number, field: 'label' | 'roleHint' | 'weight', value: string | number) => {
    setNeurons((prev) => prev.map((n, i) => (i === idx ? { ...n, [field]: value } : n)));
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !problemStatement.trim()) {
      setErrorMsg('Enter a title and problem statement, pick a GitHub repo, or click Give Me an Idea.');
      return;
    }

    sounds.playClick();
    setIsSaving(true);
    setErrorMsg(null);

    try {
      const membersSet = Array.from(new Set([ownerAlias, ...selectedMembers]));
      const now = Date.now();
      const validNeurons = neurons
        .filter((n) => n.label.trim())
        .map((n, i) => ({
          id: `n_${now}_${i}`,
          label: n.label.trim(),
          roleHint: n.roleHint.trim() || 'Build',
          progress: Math.max(0, Math.min(100, Number(n.progress ?? 0))),
          weight: Math.max(5, Number(n.weight) || 20),
          lastSummary: n.lastSummary || 'Awaiting contribution or GitHub commit sync.',
          contributors: n.progress && n.progress > 0 ? [ownerAlias] : [],
        }));

      let finalSnapshot = importedSnapshot;

      // Direct GitHub Repo Creation under the idea creator's own GitHub account!
      if (!finalSnapshot && createOnGitHub && ghAuth?.token) {
        const readmeMd = `# ${title.trim()}

> Created by **@${ownerAlias}** (GitHub: **@${ghAuth.login}**) on UniSEC Build Lab

## Problem Statement
${problemStatement.trim()}

## Tech Stack
${techStackInput}

## 3D Neural Milestones
${validNeurons.map((n) => `- [ ] **${n.label}** (${n.roleHint} • ${n.weight}% weight)`).join('\n')}
`;
        finalSnapshot = await createGitHubRepoForOwner({
          token: ghAuth.token,
          repoName: title.trim(),
          description: problemStatement.trim(),
          isPrivate: repoPrivacy === 'private' || visibility === 'private',
          readmeMarkdown: readmeMd,
        });
      }

      const githubBinding: GitHubRepoBinding | undefined = finalSnapshot
        ? {
            repoFullName: finalSnapshot.repoFullName,
            htmlUrl: finalSnapshot.htmlUrl,
            defaultBranch: finalSnapshot.defaultBranch,
            stars: finalSnapshot.stars,
            openIssues: finalSnapshot.openIssues,
            isPrivate: finalSnapshot.isPrivate,
            lastSyncedAt: now,
            lastSyncedSha: finalSnapshot.recentCommits[0]?.sha,
            rootPaths: finalSnapshot.rootPaths,
            recentCommits: finalSnapshot.recentCommits,
          }
        : undefined;

      const project: MiniProject = {
        id: `proj_${now}_${Math.random().toString(36).slice(2, 6)}`,
        title: title.trim(),
        problemStatement: problemStatement.trim(),
        domain: domain === 'All' ? 'Engineering' : domain,
        techStack: techStackInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 6),
        visibility,
        ownerId: isAuthenticated ? currentUser.id : 'guest',
        ownerAlias,
        ownerCohort: isAuthenticated
          ? `${currentUser.dept} '${String(currentUser.batch_year).slice(-2)}`
          : "SEC '28",
        selectedMembers: membersSet,
        neurons: validNeurons,
        contributions: [],
        dropouts: [],
        github: githubBinding,
        overallProgress: computeOverallProgress(validNeurons),
        aiHealthScore,
        aiReviewNote:
          aiReviewNote || 'Project created. Push commits to GitHub or submit milestone work for AI review.',
        aiNextPriority:
          aiNextPriority || `Kick off with "${validNeurons[0]?.label || 'Milestone 1'}".`,
        createdAt: now,
        updatedAt: now,
      };

      await onCreated(project);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to launch project.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border-[3px] border-black rounded-2xl w-full max-w-2xl overflow-hidden shadow-[10px_10px_0_#000] flex flex-col max-h-[90vh] text-black">
        {/* Header */}
        <div className="p-4 border-b-[3px] border-black flex items-center justify-between bg-[#9eff00]">
          <div>
            <div className="font-display font-black text-2xl sm:text-3xl text-black uppercase flex items-center gap-2">
              <GitBranch className="w-5 h-5" />
              <span>New Project / Connect GitHub</span>
            </div>
            <div className="text-[11px] font-mono-code font-black text-black/80">
              Creator &amp; Owner: @{ownerAlias}
              {ghAuth ? ` • GitHub @${ghAuth.login}` : ''}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-black bg-white hover:bg-[#ff66a3] border-2 border-black shadow-[2px_2px_0_#000] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleCreateProject} className="p-5 overflow-y-auto space-y-4 bg-[#fcfbf6] flex-1">
          {/* Option 1: AI Idea Generator (Creates under creator's ownership!) */}
          <div className="p-3.5 rounded-xl bg-[#ffd400] border-2 border-black shadow-[3px_3px_0_#000] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-anime font-black text-black flex items-center gap-1.5">
                <Wand2 className="w-4 h-4" />
                Give Me an Idea (Under @{ownerAlias})
              </span>
              <div className="flex items-center gap-1.5">
                <select
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  className="bg-white border-2 border-black rounded-lg px-2 py-1 text-[11px] font-mono-code font-black"
                >
                  {DOMAIN_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => handleGenerateIdea(false)}
                  className="px-3 py-1.5 rounded-lg bg-black hover:bg-slate-800 text-[#9eff00] border-2 border-black text-[11px] font-anime font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>Generate Idea</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={roughIdea}
                onChange={(e) => setRoughIdea(e.target.value)}
                placeholder="Or enter a rough idea & sharpen with AI..."
                className="flex-1 px-3 py-1.5 rounded-lg bg-white border-2 border-black text-xs font-bold placeholder-slate-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={isGenerating || !roughIdea.trim()}
                onClick={() => handleGenerateIdea(true)}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#1ac2ff] disabled:opacity-50 border-2 border-black text-[11px] font-mono-code font-black shrink-0 cursor-pointer"
              >
                Sharpen →
              </button>
            </div>
          </div>

          {/* Option 2: Direct GitHub Repo Connection OR Direct Create */}
          <div className="p-3.5 rounded-xl bg-white border-2 border-black shadow-[3px_3px_0_#000] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-anime font-black text-black">
              <span className="flex items-center gap-1.5">
                <GitBranch className="w-4 h-4" />
                GitHub Ownership &amp; Sync
              </span>
              {ghAuth ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#9eff00] border border-black text-[10px] font-mono-code">
                  <Check className="w-3 h-3" /> Connected: @{ghAuth.login}
                </span>
              ) : (
                <a
                  href={GITHUB_CREATE_TOKEN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#e0f2fe] hover:bg-[#ffd400] border border-black text-[10px] font-mono-code font-black"
                >
                  <KeyRound className="w-3 h-3" /> Get 1-Click GitHub Auth Key <ExternalLink className="w-2.5 h-2.5" />
                </a>
              )}
            </div>

            {!ghAuth && (
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="password"
                  value={inlineGhToken}
                  onChange={(e) => setInlineGhToken(e.target.value)}
                  placeholder="Paste GitHub token (ghp_...) to auto-create repos under your account..."
                  className="flex-1 px-3 py-1.5 rounded-lg bg-[#f4f4f0] border-2 border-black text-xs font-mono-code focus:outline-none"
                />
                <button
                  type="button"
                  disabled={isConnectingGh || !inlineGhToken.trim()}
                  onClick={handleQuickAuthToken}
                  className="px-3 py-1.5 rounded-lg bg-black text-[#1ac2ff] border-2 border-black text-[11px] font-anime font-black cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {isConnectingGh ? 'Checking...' : 'Connect GitHub'}
                </button>
              </div>
            )}

            {/* If user connected GitHub, let them auto-create a brand new repo under their ownership */}
            {ghAuth?.token && !importedSnapshot && (
              <div className="p-2.5 rounded-lg bg-[#dcfce7] border border-black flex flex-wrap items-center justify-between gap-2 text-xs">
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createOnGitHub}
                    onChange={(e) => setCreateOnGitHub(e.target.checked)}
                    className="w-4 h-4 accent-black"
                  />
                  <span>Auto-create repo directly under <strong>@{ghAuth.login}</strong> (+ README.md)</span>
                </label>
                {createOnGitHub && (
                  <select
                    value={repoPrivacy}
                    onChange={(e) => setRepoPrivacy(e.target.value as 'public' | 'private')}
                    className="bg-white border border-black rounded px-2 py-0.5 text-[11px] font-mono-code font-black"
                  >
                    <option value="public">Public Repo</option>
                    <option value="private">Private Repo</option>
                  </select>
                )}
              </div>
            )}

            {/* Quick pick existing GitHub repo OR paste URL */}
            {ghRepos.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] font-mono-code font-black text-slate-600 uppercase">
                  Or Import Existing Repository:
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {ghRepos.slice(0, 12).map((repo) => (
                    <button
                      key={repo.fullName}
                      type="button"
                      disabled={isImportingGh}
                      onClick={() => handleImportFromGitHub(repo.fullName)}
                      className={`px-2.5 py-1 rounded-lg border border-black text-[11px] font-mono-code font-bold cursor-pointer ${
                        importedSnapshot?.repoFullName === repo.fullName
                          ? 'bg-[#9eff00]'
                          : 'bg-[#f4f4f0] hover:bg-[#ffd400]'
                      }`}
                    >
                      {repo.isPrivate ? '🔒 ' : ''}{repo.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={githubUrlInput}
                onChange={(e) => setGithubUrlInput(e.target.value)}
                placeholder="Or paste existing repo: https://github.com/owner/repo"
                className="flex-1 px-3 py-1.5 rounded-lg bg-[#f4f4f0] border-2 border-black text-xs font-mono-code font-bold focus:outline-none"
              />
              <button
                type="button"
                disabled={isImportingGh || !githubUrlInput.trim()}
                onClick={() => handleImportFromGitHub()}
                className="px-3 py-1.5 rounded-lg bg-black hover:bg-slate-800 disabled:opacity-50 text-white border-2 border-black text-[11px] font-anime font-black flex items-center justify-center gap-1 shrink-0 cursor-pointer"
              >
                {isImportingGh ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <GitBranch className="w-3.5 h-3.5" />}
                <span>{isImportingGh ? 'Fetching...' : 'Import Existing'}</span>
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-[#ffe4e6] border-2 border-black text-xs font-mono-code font-bold text-black">
              {errorMsg}
            </div>
          )}

          {/* Title + Stack */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono-code font-black mb-1">Project Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Project name"
                className="w-full px-3 py-2 rounded-xl bg-white border-2 border-black text-xs font-bold focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono-code font-black mb-1">Tech Stack</label>
              <input
                type="text"
                value={techStackInput}
                onChange={(e) => setTechStackInput(e.target.value)}
                placeholder="React, Python, TypeScript..."
                className="w-full px-3 py-2 rounded-xl bg-white border-2 border-black text-xs font-bold focus:outline-none"
              />
            </div>
          </div>

          {/* Problem Statement */}
          <div>
            <label className="block text-[11px] font-mono-code font-black mb-1">Problem Statement</label>
            <textarea
              rows={2}
              required
              value={problemStatement}
              onChange={(e) => setProblemStatement(e.target.value)}
              placeholder="What problem does this project solve?"
              className="w-full px-3 py-2 rounded-xl bg-white border-2 border-black text-xs font-bold focus:outline-none"
            />
          </div>

          {/* Visibility: Public / Selected / Private */}
          <div className="space-y-2">
            <label className="block text-[11px] font-mono-code font-black">Contributors &amp; Access</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'public', label: 'Public', sub: 'Anyone contributes', icon: Globe, activeBg: 'bg-[#9eff00]' },
                  { id: 'selected', label: 'Selected Members', sub: 'Picked peers only', icon: Users, activeBg: 'bg-[#1ac2ff]' },
                  { id: 'private', label: 'Private', sub: 'Hidden workspace', icon: Lock, activeBg: 'bg-[#ff66a3]' },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = visibility === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setVisibility(opt.id);
                    }}
                    className={`p-2.5 rounded-xl border-2 border-black text-left transition-all cursor-pointer ${
                      active ? `${opt.activeBg} shadow-[3px_3px_0_#000]` : 'bg-white hover:bg-[#f4f4f0]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-anime font-black text-xs">
                      <Icon className="w-3.5 h-3.5" />
                      <span>{opt.label}</span>
                    </div>
                    <div className="text-[10px] font-mono-code font-bold text-slate-800 mt-0.5">{opt.sub}</div>
                  </button>
                );
              })}
            </div>

            {(visibility === 'selected' || visibility === 'private') && (
              <div className="p-3 rounded-xl bg-white border-2 border-black space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono-code font-black">
                  <span>Allowed Team (@aliases):</span>
                  <span className="text-indigo-700">{selectedMembers.length} active</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedMembers.map((alias) => (
                    <span
                      key={alias}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ffd400] border border-black text-[11px] font-mono-code font-black"
                    >
                      @{alias}
                      {alias !== ownerAlias && (
                        <button type="button" onClick={() => toggleMember(alias)} className="hover:text-rose-700 cursor-pointer">
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Search verified classmates..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#f4f4f0] border border-black text-xs font-semibold focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {filteredCandidates.map((u) => {
                    const picked = selectedMembers.includes(u.alias);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => toggleMember(u.alias)}
                        className={`px-2 py-1 rounded-lg border border-black text-[10px] font-mono-code font-bold cursor-pointer ${
                          picked ? 'bg-[#9eff00]' : 'bg-[#f4f4f0] hover:bg-[#ffd400]'
                        }`}
                      >
                        {picked ? '✓ ' : '+ '}@{u.alias} ({u.dept})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 3D Neuron Milestones */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-mono-code font-black">Neuron Milestones ({neurons.length})</label>
              {neurons.length < 6 && (
                <button
                  type="button"
                  onClick={() => setNeurons((prev) => [...prev, { label: '', roleHint: 'Module', weight: 15 }])}
                  className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded bg-[#f4f4f0] border border-black hover:bg-[#ffd400] flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Neuron
                </button>
              )}
            </div>
            <div className="space-y-1.5">
              {neurons.map((n, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    type="text"
                    value={n.label}
                    onChange={(e) => updateNeuron(idx, 'label', e.target.value)}
                    placeholder={`Neuron ${idx + 1}`}
                    className="col-span-6 px-2.5 py-1.5 rounded-lg bg-white border border-black text-xs font-bold"
                  />
                  <input
                    type="text"
                    value={n.roleHint}
                    onChange={(e) => updateNeuron(idx, 'roleHint', e.target.value)}
                    placeholder="Role"
                    className="col-span-4 px-2.5 py-1.5 rounded-lg bg-white border border-black text-xs font-semibold"
                  />
                  <div className="col-span-2 flex items-center gap-1">
                    <input
                      type="number"
                      min={5}
                      max={60}
                      value={n.weight}
                      onChange={(e) => updateNeuron(idx, 'weight', Number(e.target.value))}
                      className="w-full px-1.5 py-1.5 rounded-lg bg-white border border-black text-xs font-mono-code font-bold text-center"
                    />
                    {neurons.length > 3 && (
                      <button
                        type="button"
                        onClick={() => setNeurons((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 text-rose-700 hover:bg-rose-100 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="unisec-neo-window-btn w-full justify-center !mt-2 disabled:opacity-60"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>
              {importedSnapshot
                ? `Create Project Under @${ownerAlias}`
                : createOnGitHub && ghAuth?.token
                ? `Create Repo Under @${ghAuth.login} & Launch`
                : `Create Project Under @${ownerAlias}`}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};
