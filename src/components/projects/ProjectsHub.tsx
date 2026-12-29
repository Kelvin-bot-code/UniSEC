import React, { useEffect, useMemo, useState, useRef } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  Coins,
  Cpu,
  ExternalLink,
  GitBranch,
  GitCommit,
  Globe,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  Medal,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Star,
  Trash2,
  TrendingDown,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useUni } from '../../context/UniContext';
import { NeoWindowCard } from '../common/NeoWindowCard';
import { ProjectNeuronCanvas } from './ProjectNeuronCanvas';
import { NewProjectModal } from './NewProjectModal';
import { MiniProject, ProjectNeuron, UserProfile } from '../../types';
import {
  compressProofImage,
  detectProofType,
  getProofBadgeMeta,
} from '../../lib/projectProof';
import { searchRealStudents } from '../../lib/studentDirectory';
import {
  auditProjectHealthWithAI,
  computeOverallProgress,
  deleteSharedProject,
  fetchSharedProjects,
  generateProjectBlueprintFromGitHubWithAI,
  getProjectsGeminiKey,
  hasCustomProjectsGeminiKey,
  reviewProjectContributionWithAI,
  saveProjectsGeminiKey,
  syncGitHubRepoWithAI,
  upsertSharedProject,
} from '../../lib/geminiProjects';
import {
  connectGitHubWithToken,
  fetchGitHubRepoSnapshot,
  getGitHubAuth,
  GITHUB_CREATE_TOKEN_URL,
  GitHubAuthProfile,
  GitHubRepoListItem,
  listGitHubUserRepos,
  saveGitHubAuth,
} from '../../lib/githubApi';
import { sounds } from '../../lib/soundEffects';

const DROP_OUT_PENALTY_COINS = 40;
const COMPLETION_BONUS_COINS = 120;

const MiniNeuralRing: React.FC<{ neurons: ProjectNeuron[]; overallProgress: number }> = ({
  neurons,
  overallProgress,
}) => {
  const color =
    overallProgress >= 80
      ? '#9eff00'
      : overallProgress >= 50
      ? '#38bdf8'
      : overallProgress >= 20
      ? '#ffd400'
      : '#ff66a3';

  return (
    <svg viewBox="0 0 80 80" className="w-16 h-16 shrink-0 rounded-xl bg-[#0c0a1d] border-2 border-black p-1">
      {neurons.slice(0, 6).map((n, idx) => {
        const ang = (idx / Math.max(1, Math.min(6, neurons.length))) * Math.PI * 2 - Math.PI / 2;
        const x = 40 + Math.cos(ang) * 26;
        const y = 40 + Math.sin(ang) * 26;
        const nCol =
          n.progress >= 80 ? '#9eff00' : n.progress >= 40 ? '#38bdf8' : n.progress > 0 ? '#ffd400' : '#ff66a3';
        return (
          <g key={n.id}>
            <line
              x1="40"
              y1="40"
              x2={x}
              y2={y}
              stroke={n.progress > 0 ? nCol : '#475569'}
              strokeWidth={n.progress > 0 ? 1.8 : 1}
              strokeOpacity={n.progress > 0 ? 0.85 : 0.4}
            />
            <circle cx={x} cy={y} r={3 + (n.progress / 100) * 2.5} fill={nCol} />
          </g>
        );
      })}
      <circle cx="40" cy="40" r="12" fill={color} />
      <text
        x="40"
        y="43.5"
        textAnchor="middle"
        fontSize="9"
        fontWeight="900"
        fill="#0b0f17"
        fontFamily="monospace"
      >
        {overallProgress}%
      </text>
    </svg>
  );
};

export const ProjectsHub: React.FC = () => {
  const { currentUser, isAuthenticated, allUsers, addCoins, deductCoins } = useUni();

  const [projects, setProjects] = useState<MiniProject[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [selectedNeuronId, setSelectedNeuronId] = useState<string>('');

  const [viewMode, setViewMode] = useState<'workspace' | 'leaderboard'>('workspace');
  const [filterMode, setFilterMode] = useState<'all' | 'public' | 'team' | 'mine'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Keys Drawer (Dedicated Projects Gemini API Key + Per-User Direct GitHub Auth)
  const [apiKey, setApiKey] = useState<string>(() => getProjectsGeminiKey());
  const [keyInput, setKeyInput] = useState<string>(() => getProjectsGeminiKey());
  const [hasCustomKey, setHasCustomKey] = useState<boolean>(() => hasCustomProjectsGeminiKey());
  const [ghAuth, setGhAuth] = useState<GitHubAuthProfile | null>(null);
  const [ghTokenInput, setGhTokenInput] = useState('');
  const [ghUsernameInput, setGhUsernameInput] = useState('');
  const [ghRepos, setGhRepos] = useState<GitHubRepoListItem[]>([]);
  const [isConnectingGh, setIsConnectingGh] = useState(false);
  const [showSettingsDrawer, setShowSettingsDrawer] = useState(false);

  // Quick Connect GitHub State
  const [quickRepoUrl, setQuickRepoUrl] = useState('');
  const [isQuickConnecting, setIsQuickConnecting] = useState(false);
  const [attachRepoInput, setAttachRepoInput] = useState('');
  const [isSyncingGh, setIsSyncingGh] = useState(false);

  // Modals & Contribution Proof-of-Work Form State
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [contribSummary, setContribSummary] = useState('');
  const [contribLink, setContribLink] = useState('');
  const [proofImage, setProofImage] = useState<{ dataUrl: string; fileName: string } | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; caption: string } | null>(null);
  const [teamInviteQuery, setTeamInviteQuery] = useState('');
  const [teamInviteHits, setTeamInviteHits] = useState<UserProfile[]>([]);
  const proofInputRef = useRef<HTMLInputElement | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isAuditing, setIsAuditing] = useState(false);
  const [confirmDropoutId, setConfirmDropoutId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const q = teamInviteQuery.trim();
    if (q.length < 2) {
      setTeamInviteHits([]);
      return;
    }
    let active = true;
    searchRealStudents(q, 6).then((hits) => {
      if (active) setTeamInviteHits(hits);
    });
    return () => {
      active = false;
    };
  }, [teamInviteQuery]);

  useEffect(() => {
    if (!lightboxImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxImage]);

  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    fetchSharedProjects()
      .then((list) => {
        if (!mounted) return;
        setProjects(list);
        if (list.length > 0) {
          setSelectedProjectId(list[0].id);
          setSelectedNeuronId(list[0].neurons[0]?.id || '');
        }
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const myAlias = isAuthenticated ? currentUser.alias : 'guest_builder';

  useEffect(() => {
    const stored = getGitHubAuth(myAlias);
    setGhAuth(stored);
    if (stored) {
      listGitHubUserRepos({ token: stored.token, username: stored.login })
        .then(setGhRepos)
        .catch(() => setGhRepos([]));
    } else {
      setGhRepos([]);
    }
  }, [myAlias]);

  const visibleProjects = useMemo(() => {
    return projects.filter((p) => {
      if (p.visibility === 'private') {
        const isAllowed = p.ownerAlias === myAlias || p.selectedMembers.includes(myAlias);
        if (!isAllowed) return false;
      }
      if (filterMode === 'public' && p.visibility !== 'public') return false;
      if (filterMode === 'team' && p.visibility === 'public') return false;
      if (
        filterMode === 'mine' &&
        p.ownerAlias !== myAlias &&
        !p.selectedMembers.includes(myAlias) &&
        !p.contributions.some((c) => c.authorAlias === myAlias)
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hit =
          p.title.toLowerCase().includes(q) ||
          p.problemStatement.toLowerCase().includes(q) ||
          p.domain.toLowerCase().includes(q) ||
          (p.github?.repoFullName || '').toLowerCase().includes(q) ||
          p.techStack.some((t) => t.toLowerCase().includes(q)) ||
          p.ownerAlias.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [projects, filterMode, searchQuery, myAlias]);

  const activeProject = useMemo(() => {
    return visibleProjects.find((p) => p.id === selectedProjectId) || visibleProjects[0] || null;
  }, [visibleProjects, selectedProjectId]);

  const activeNeuron = useMemo(() => {
    if (!activeProject) return null;
    return activeProject.neurons.find((n) => n.id === selectedNeuronId) || activeProject.neurons[0] || null;
  }, [activeProject, selectedNeuronId]);

  useEffect(() => {
    if (activeProject && (!activeNeuron || !activeProject.neurons.some((n) => n.id === activeNeuron.id))) {
      setSelectedNeuronId(activeProject.neurons[0]?.id || '');
    }
  }, [activeProject, activeNeuron]);

  const canContribute = Boolean(
    activeProject &&
      (activeProject.visibility === 'public' ||
        activeProject.ownerAlias === myAlias ||
        activeProject.selectedMembers.includes(myAlias))
  );

  const isMemberOrContributor = Boolean(
    activeProject &&
      (activeProject.selectedMembers.includes(myAlias) ||
        activeProject.contributions.some((c) => c.authorAlias === myAlias))
  );

  const contributorImpact = useMemo(() => {
    if (!activeProject) return [];
    const totals: Record<string, number> = {};
    for (const c of activeProject.contributions) {
      totals[c.authorAlias] = (totals[c.authorAlias] || 0) + Math.max(5, c.progressDelta || 5);
    }
    const grand = Object.values(totals).reduce((a, b) => a + b, 0);
    if (grand <= 0) return [];
    return Object.entries(totals)
      .map(([alias, val]) => ({ alias, pct: Math.round((val / grand) * 100) }))
      .sort((a, b) => b.pct - a.pct);
  }, [activeProject]);

  const suggestedBuilder = useMemo(() => {
    if (!activeProject || !activeNeuron || activeProject.ownerAlias !== myAlias) return null;
    const roleWords = activeNeuron.roleHint.toLowerCase().split(/[\s/|]+/).filter((w) => w.length > 2);
    return (
      allUsers.find(
        (u) =>
          u.alias !== myAlias &&
          !activeProject.selectedMembers.includes(u.alias) &&
          u.skills.some((s) => roleWords.some((rw) => s.toLowerCase().includes(rw)))
      ) ||
      allUsers.find((u) => u.alias !== myAlias && !activeProject.selectedMembers.includes(u.alias)) ||
      null
    );
  }, [activeProject, activeNeuron, allUsers, myAlias]);

  const builderLeaderboard = useMemo(() => {
    const map: Record<
      string,
      {
        alias: string;
        dept: string;
        netCoins: number;
        earnedCoins: number;
        penalties: number;
        merges: number;
        dropouts: number;
        scoreSum: number;
      }
    > = {};

    const ensure = (alias: string, dept = 'SEC') => {
      if (!map[alias]) {
        map[alias] = {
          alias,
          dept,
          netCoins: 0,
          earnedCoins: 0,
          penalties: 0,
          merges: 0,
          dropouts: 0,
          scoreSum: 0,
        };
      }
    };

    for (const p of projects) {
      for (const c of p.contributions) {
        ensure(c.authorAlias, c.authorDept);
        map[c.authorAlias].earnedCoins += c.coinsAwarded;
        map[c.authorAlias].netCoins += c.coinsAwarded;
        map[c.authorAlias].merges += 1;
        map[c.authorAlias].scoreSum += c.aiScore;
      }
      for (const d of p.dropouts || []) {
        ensure(d.authorAlias, d.authorDept);
        map[d.authorAlias].penalties += d.penaltyCoins;
        map[d.authorAlias].netCoins -= d.penaltyCoins;
        map[d.authorAlias].dropouts += 1;
      }
    }

    return Object.values(map).sort((a, b) => b.netCoins - a.netCoins || b.merges - a.merges);
  }, [projects]);

  const handleConnectedGitHub = async (auth: GitHubAuthProfile) => {
    saveGitHubAuth(myAlias, auth);
    setGhAuth(auth);
    const repos = await listGitHubUserRepos({ token: auth.token, username: auth.login }).catch(() => []);
    setGhRepos(repos);
    setNotice({
      type: 'ok',
      text: `Connected GitHub @${auth.login} under @${myAlias} (${repos.length} repos loaded).`,
    });
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    sounds.playClick();
    saveProjectsGeminiKey(keyInput);
    setApiKey(getProjectsGeminiKey());
    setHasCustomKey(hasCustomProjectsGeminiKey());

    if (ghTokenInput.trim()) {
      setIsConnectingGh(true);
      try {
        const auth = await connectGitHubWithToken(ghTokenInput);
        await handleConnectedGitHub(auth);
        setGhTokenInput('');
        setShowSettingsDrawer(false);
      } catch (err: any) {
        setNotice({ type: 'err', text: err?.message || 'GitHub auth failed.' });
      } finally {
        setIsConnectingGh(false);
      }
      return;
    }

    if (ghUsernameInput.trim()) {
      setIsConnectingGh(true);
      try {
        const uname = ghUsernameInput.trim().replace(/^@/, '');
        const repos = await listGitHubUserRepos({ username: uname });
        const profile: GitHubAuthProfile = {
          login: uname,
          avatarUrl: '',
          htmlUrl: `https://github.com/${uname}`,
        };
        saveGitHubAuth(myAlias, profile);
        setGhAuth(profile);
        setGhRepos(repos);
        setGhUsernameInput('');
        setShowSettingsDrawer(false);
        setNotice({ type: 'ok', text: `Loaded ${repos.length} public repos from @${uname}.` });
      } catch (err: any) {
        setNotice({ type: 'err', text: err?.message || 'Could not find GitHub username.' });
      } finally {
        setIsConnectingGh(false);
      }
      return;
    }

    setShowSettingsDrawer(false);
    setNotice({ type: 'ok', text: 'Updated Projects AI key.' });
  };

  const handleDisconnectGitHub = () => {
    sounds.playClick();
    saveGitHubAuth(myAlias, null);
    setGhAuth(null);
    setGhRepos([]);
    setNotice({ type: 'ok', text: `Disconnected GitHub from @${myAlias}.` });
  };

  const handleQuickGitHubImport = async (eOrRepo: React.FormEvent | string) => {
    let targetRepo = quickRepoUrl;
    if (typeof eOrRepo === 'string') {
      targetRepo = eOrRepo;
    } else {
      eOrRepo.preventDefault();
    }
    if (!targetRepo.trim()) return;
    sounds.playClick();
    setIsQuickConnecting(true);
    setNotice(null);

    try {
      const snapshot = await fetchGitHubRepoSnapshot(targetRepo, ghAuth?.token);
      const now = Date.now();
      const ownerAlias = myAlias;

      let title = snapshot.name;
      let problemStatement = snapshot.description || `Live engineering tracker for ${snapshot.repoFullName}.`;
      let domain = snapshot.languages[0] || 'Engineering';
      let aiHealthScore = 80;
      let aiReviewNote = `Connected ${snapshot.repoFullName} (${snapshot.recentCommits.length} commits synced).`;
      let aiNextPriority = 'Inspect lagging neurons and push new commits to GitHub.';
      let rawNeurons = [
        { label: 'Core Setup', roleHint: 'Architecture', progress: 70, weight: 20, lastSummary: 'Repository initialized.' },
        { label: 'Primary Modules', roleHint: 'Backend', progress: 35, weight: 25, lastSummary: 'Commits imported.' },
        { label: 'Interface Layer', roleHint: 'Frontend', progress: 25, weight: 20, lastSummary: 'Pending sync.' },
        { label: 'Integration', roleHint: 'API', progress: 15, weight: 20, lastSummary: 'Pending commits.' },
        { label: 'Testing & Release', roleHint: 'QA', progress: 10, weight: 15, lastSummary: 'Pending QA.' },
      ];

      if (apiKey.trim()) {
        const bp = await generateProjectBlueprintFromGitHubWithAI(apiKey, snapshot);
        title = bp.title;
        problemStatement = bp.problemStatement;
        domain = bp.domain;
        rawNeurons = bp.neurons;
        aiHealthScore = bp.aiHealthScore;
        aiReviewNote = bp.aiReviewNote;
        aiNextPriority = bp.aiNextPriority;
      }

      const neurons: ProjectNeuron[] = rawNeurons.map((n, idx) => ({
        id: `n_${now}_${idx}`,
        label: n.label,
        roleHint: n.roleHint,
        progress: n.progress,
        weight: n.weight,
        lastSummary: n.lastSummary,
        contributors: n.progress > 0 ? [ownerAlias] : [],
      }));

      const newProject: MiniProject = {
        id: `proj_${now}_${Math.random().toString(36).slice(2, 6)}`,
        title,
        problemStatement,
        domain,
        techStack: snapshot.languages.length > 0 ? snapshot.languages : ['TypeScript'],
        visibility: snapshot.isPrivate ? 'private' : 'public',
        ownerId: isAuthenticated ? currentUser.id : 'guest',
        ownerAlias,
        ownerCohort: isAuthenticated ? `${currentUser.dept} '${String(currentUser.batch_year).slice(-2)}` : "SEC '28",
        selectedMembers: [ownerAlias],
        neurons,
        contributions: [],
        dropouts: [],
        github: {
          repoFullName: snapshot.repoFullName,
          htmlUrl: snapshot.htmlUrl,
          defaultBranch: snapshot.defaultBranch,
          stars: snapshot.stars,
          openIssues: snapshot.openIssues,
          isPrivate: snapshot.isPrivate,
          lastSyncedAt: now,
          lastSyncedSha: snapshot.recentCommits[0]?.sha,
          rootPaths: snapshot.rootPaths,
          recentCommits: snapshot.recentCommits,
        },
        overallProgress: computeOverallProgress(neurons),
        aiHealthScore,
        aiReviewNote,
        aiNextPriority,
        createdAt: now,
        updatedAt: now,
      };

      const nextList = await upsertSharedProject(newProject);
      setProjects(nextList);
      setSelectedProjectId(newProject.id);
      setSelectedNeuronId(neurons[0]?.id || '');
      setQuickRepoUrl('');

      if (isAuthenticated) {
        addCoins(20, `Connected GitHub Repo: ${snapshot.repoFullName}`);
      }
      sounds.playCoin();
      confetti({ particleCount: 55, spread: 70, origin: { y: 0.6 } });
      setNotice({ type: 'ok', text: `Connected ${snapshot.repoFullName} & built 3D Neural Sphere (+20 🪙)!` });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Failed to connect GitHub repository.' });
    } finally {
      setIsQuickConnecting(false);
    }
  };

  const handleAttachOrSyncGitHub = async (project: MiniProject, explicitRepo?: string) => {
    const targetRepo = explicitRepo?.trim() || project.github?.repoFullName || '';
    if (!targetRepo) return;

    sounds.playClick();
    setIsSyncingGh(true);
    setNotice(null);

    try {
      const snapshot = await fetchGitHubRepoSnapshot(targetRepo, ghAuth?.token);
      const now = Date.now();

      let updatedNeurons = project.neurons;
      let aiHealthScore = project.aiHealthScore;
      let aiReviewNote = `Synced ${snapshot.repoFullName} (${snapshot.recentCommits.length} latest commits).`;
      let aiNextPriority = project.aiNextPriority;
      let earnedCoins = 0;
      let commitsAnalyzed = 0;

      if (apiKey.trim()) {
        const aiSync = await syncGitHubRepoWithAI(apiKey, project, snapshot);
        aiHealthScore = aiSync.aiHealthScore;
        aiReviewNote = aiSync.aiReviewNote;
        aiNextPriority = aiSync.aiNextPriority;
        earnedCoins = aiSync.earnedCoins;
        commitsAnalyzed = aiSync.commitsAnalyzed;

        updatedNeurons = project.neurons.map((n) => {
          const upd = aiSync.neuronUpdates.find((u) => u.neuronId === n.id);
          if (!upd) return n;
          const grew = upd.newProgress > n.progress;
          return {
            ...n,
            progress: upd.newProgress,
            lastSummary: upd.summaryNote,
            contributors: grew ? Array.from(new Set([...n.contributors, myAlias])) : n.contributors,
          };
        });
      }

      const nextOverall = computeOverallProgress(updatedNeurons);
      const justCompleted = nextOverall === 100 && !project.completedBonusAwarded;
      const totalAward = earnedCoins + (justCompleted ? COMPLETION_BONUS_COINS : 0);

      const newContrib =
        commitsAnalyzed > 0 && earnedCoins > 0
          ? [
              {
                id: `gh_sync_${now}`,
                neuronId: updatedNeurons[0]?.id || 'gh',
                neuronLabel: 'GitHub Commit Sync',
                authorAlias: myAlias,
                authorDept: isAuthenticated ? currentUser.dept : 'SEC',
                summary: `Synced ${commitsAnalyzed} commit(s) from ${snapshot.repoFullName}: "${snapshot.recentCommits[0]?.message || 'Updates'}"`,
                artifactLink: snapshot.recentCommits[0]?.url || snapshot.htmlUrl,
                aiScore: aiHealthScore,
                progressDelta: Math.max(5, nextOverall - project.overallProgress),
                aiFeedback: aiReviewNote,
                aiNextStep: aiNextPriority,
                coinsAwarded: totalAward,
                createdAt: now,
              },
              ...project.contributions,
            ]
          : project.contributions;

      const updated: MiniProject = {
        ...project,
        techStack: snapshot.languages.length > 0 ? snapshot.languages : project.techStack,
        neurons: updatedNeurons,
        contributions: newContrib,
        github: {
          repoFullName: snapshot.repoFullName,
          htmlUrl: snapshot.htmlUrl,
          defaultBranch: snapshot.defaultBranch,
          stars: snapshot.stars,
          openIssues: snapshot.openIssues,
          isPrivate: snapshot.isPrivate,
          lastSyncedAt: now,
          lastSyncedSha: snapshot.recentCommits[0]?.sha,
          rootPaths: snapshot.rootPaths,
          recentCommits: snapshot.recentCommits,
        },
        overallProgress: nextOverall,
        aiHealthScore,
        aiReviewNote,
        aiNextPriority,
        completedBonusAwarded: project.completedBonusAwarded || nextOverall === 100,
        updatedAt: now,
      };

      const nextList = await upsertSharedProject(updated);
      setProjects(nextList);
      setAttachRepoInput('');

      if (totalAward > 0 && isAuthenticated) {
        addCoins(totalAward, `GitHub Sync on ${snapshot.repoFullName}`);
        sounds.playCoin();
      }

      setNotice({
        type: 'ok',
        text:
          totalAward > 0
            ? `Synced ${snapshot.repoFullName} (${commitsAnalyzed} new commits) → +${totalAward} 🪙!`
            : `Synced ${snapshot.repoFullName} (${snapshot.recentCommits[0]?.sha || 'latest'}).`,
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'GitHub sync failed.' });
    } finally {
      setIsSyncingGh(false);
    }
  };

  const handleProjectCreated = async (project: MiniProject) => {
    const nextList = await upsertSharedProject(project);
    setProjects(nextList);
    setSelectedProjectId(project.id);
    setSelectedNeuronId(project.neurons[0]?.id || '');
    if (isAuthenticated) {
      addCoins(15, `Launched Project: ${project.title}`);
    }
    sounds.playCoin();
    confetti({ particleCount: 45, spread: 60, origin: { y: 0.6 } });
    setNotice({ type: 'ok', text: `Launched "${project.title}" (+15 🪙)!` });
  };

  const handleInviteBuilder = async (alias: string) => {
    if (!activeProject || activeProject.selectedMembers.includes(alias)) return;
    sounds.playClick();
    const updated: MiniProject = {
      ...activeProject,
      selectedMembers: [...activeProject.selectedMembers, alias],
      updatedAt: Date.now(),
    };
    const nextList = await upsertSharedProject(updated);
    setProjects(nextList);
    setNotice({ type: 'ok', text: `Added @${alias} to "${activeProject.title}".` });
  };

  const handleProofFileSelected = async (file: File) => {
    try {
      const compressed = await compressProofImage(file);
      setProofImage(compressed);
      sounds.playClick();
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Could not process proof image.' });
    }
  };

  const handleSubmitContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !activeNeuron || !contribSummary.trim()) return;
    if (!apiKey.trim()) {
      setShowSettingsDrawer(true);
      setNotice({ type: 'err', text: 'Set your Projects Gemini API key first to verify updates.' });
      return;
    }

    sounds.playClick();
    setIsEvaluating(true);
    setNotice(null);

    const detectedProofType =
      contribLink.trim() || proofImage
        ? detectProofType(contribLink, Boolean(proofImage))
        : undefined;

    try {
      const review = await reviewProjectContributionWithAI({
        apiKey,
        project: activeProject,
        neuron: activeNeuron,
        summary: contribSummary,
        artifactLink: contribLink,
        proofType: detectedProofType,
        proofImageDataUrl: proofImage?.dataUrl,
        authorAlias: myAlias,
      });

      if (!review.approved) {
        setNotice({
          type: 'err',
          text: `AI Review (${review.aiScore}/100): ${review.aiFeedback} Next: ${review.aiNextStep}`,
        });
        setIsEvaluating(false);
        return;
      }

      const coinReward = Math.max(20, Math.round(review.aiScore * 0.65));
      const updatedNeurons = activeProject.neurons.map((n) => {
        if (n.id !== activeNeuron.id) return n;
        return {
          ...n,
          progress: Math.min(100, n.progress + review.progressDelta),
          lastSummary: contribSummary.trim().slice(0, 140),
          contributors: Array.from(new Set([...n.contributors, myAlias])),
        };
      });

      const nextOverall = computeOverallProgress(updatedNeurons);
      const justCompleted = nextOverall === 100 && !activeProject.completedBonusAwarded;
      const totalEarned = coinReward + (justCompleted ? COMPLETION_BONUS_COINS : 0);

      const newContrib = {
        id: `c_${Date.now()}`,
        neuronId: activeNeuron.id,
        neuronLabel: activeNeuron.label,
        authorAlias: myAlias,
        authorDept: isAuthenticated ? currentUser.dept : 'SEC',
        summary: contribSummary.trim(),
        artifactLink: contribLink.trim() || undefined,
        proofType: detectedProofType,
        proofImageDataUrl: proofImage?.dataUrl,
        proofFileName: proofImage?.fileName,
        aiScore: review.aiScore,
        progressDelta: review.progressDelta,
        aiFeedback: review.aiFeedback,
        aiNextStep: review.aiNextStep,
        coinsAwarded: totalEarned,
        createdAt: Date.now(),
      };

      const updatedProject: MiniProject = {
        ...activeProject,
        selectedMembers: Array.from(new Set([...activeProject.selectedMembers, myAlias])),
        neurons: updatedNeurons,
        contributions: [newContrib, ...activeProject.contributions],
        overallProgress: nextOverall,
        aiHealthScore: review.aiHealthScore,
        aiReviewNote: review.aiFeedback,
        aiNextPriority: review.aiNextStep,
        completedBonusAwarded: activeProject.completedBonusAwarded || nextOverall === 100,
        updatedAt: Date.now(),
      };

      const nextList = await upsertSharedProject(updatedProject);
      setProjects(nextList);
      setContribSummary('');
      setContribLink('');
      setProofImage(null);
      if (proofInputRef.current) proofInputRef.current.value = '';

      if (isAuthenticated) {
        addCoins(
          totalEarned,
          justCompleted
            ? `Completed Project "${activeProject.title}" (+${totalEarned} 🪙)`
            : `Verified Contribution on ${activeProject.title} (${activeNeuron.label})`
        );
      }

      sounds.playCoin();
      confetti({
        particleCount: justCompleted ? 90 : 40,
        spread: justCompleted ? 90 : 60,
        origin: { y: 0.55 },
      });

      setNotice({
        type: 'ok',
        text: justCompleted
          ? `100% PROJECT COMPLETE! +${totalEarned} 🪙 awarded!`
          : `+${review.progressDelta}% on "${activeNeuron.label}" • +${coinReward} 🪙`,
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'AI review failed. Check your Gemini key.' });
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleAuditProject = async () => {
    if (!activeProject || isAuditing) return;
    if (!apiKey.trim()) {
      setShowSettingsDrawer(true);
      setNotice({ type: 'err', text: 'Set your Projects Gemini API key first.' });
      return;
    }

    sounds.playClick();
    setIsAuditing(true);
    try {
      const audit = await auditProjectHealthWithAI(apiKey, activeProject);
      const updated: MiniProject = {
        ...activeProject,
        aiHealthScore: audit.aiHealthScore,
        aiReviewNote: audit.aiReviewNote,
        aiNextPriority: audit.aiNextPriority,
        updatedAt: Date.now(),
      };
      const nextList = await upsertSharedProject(updated);
      setProjects(nextList);
      setNotice({ type: 'ok', text: `AI Health Audit updated (${audit.aiHealthScore}/100).` });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Audit request failed.' });
    } finally {
      setIsAuditing(false);
    }
  };

  const handleDropOut = async (project: MiniProject) => {
    if (confirmDropoutId !== project.id) {
      sounds.playClick();
      setConfirmDropoutId(project.id);
      return;
    }

    sounds.playClick();
    setConfirmDropoutId(null);

    if (isAuthenticated && currentUser.coin_balance > 0) {
      const actualDeduct = Math.min(currentUser.coin_balance, DROP_OUT_PENALTY_COINS);
      deductCoins(actualDeduct, `Dropped out of project: ${project.title} (-${DROP_OUT_PENALTY_COINS} 🪙 penalty)`);
    }

    const updated: MiniProject = {
      ...project,
      selectedMembers: project.selectedMembers.filter((m) => m !== myAlias),
      dropouts: [
        ...(project.dropouts || []),
        {
          id: `drop_${Date.now()}`,
          authorAlias: myAlias,
          authorDept: isAuthenticated ? currentUser.dept : 'SEC',
          penaltyCoins: DROP_OUT_PENALTY_COINS,
          createdAt: Date.now(),
        },
      ],
      aiHealthScore: Math.max(30, project.aiHealthScore - 8),
      updatedAt: Date.now(),
    };

    const nextList = await upsertSharedProject(updated);
    setProjects(nextList);
    setNotice({
      type: 'err',
      text: `Dropped out of "${project.title}" (-${DROP_OUT_PENALTY_COINS} 🪙 logged on Leaderboard).`,
    });
  };

  const handleDeleteProject = async (id: string) => {
    sounds.playClick();
    const nextList = await deleteSharedProject(id);
    setProjects(nextList);
    setSelectedProjectId(nextList[0]?.id || '');
    setSelectedNeuronId(nextList[0]?.neurons[0]?.id || '');
  };

  return (
    <div className="space-y-6 pb-4 max-w-5xl mx-auto">
      {/* Header Window */}
      <NeoWindowCard windowTitle="PROJECTS // GITHUB + 3D NEURAL SPHERE" windowTag="LIVE BUILD" accent="cream">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#9eff00] border-2 border-black text-black text-[11px] font-mono-code font-black mb-2">
              <Cpu className="w-3.5 h-3.5" />
              GITHUB + AI NEURONS
            </div>
            <h1 className="font-display font-black text-4xl sm:text-5xl text-black uppercase tracking-wide">
              Real Repos. Live Neural Progress.
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowSettingsDrawer((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl border-2 border-black shadow-[2px_2px_0_#000] text-[11px] font-mono-code font-black flex items-center gap-1.5 cursor-pointer ${
                ghAuth ? 'bg-[#1ac2ff] text-black' : hasCustomKey ? 'bg-[#e0f2fe] text-black' : 'bg-[#f4f4f0] text-black hover:bg-[#ffd400]'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>{ghAuth ? `@${ghAuth.login}` : 'Connect GitHub / AI'}</span>
            </button>

            <button
              onClick={() => {
                sounds.playClick();
                setIsNewModalOpen(true);
              }}
              className="px-3.5 py-1.5 rounded-xl bg-[#ffd400] hover:bg-[#9eff00] border-2 border-black shadow-[3px_3px_0_#000] text-black font-anime font-black text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>+ Give Me an Idea</span>
            </button>

            <div className="flex items-center bg-[#f4f4f0] border-2 border-black rounded-xl p-1">
              <button
                onClick={() => {
                  sounds.playClick();
                  setViewMode('workspace');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-mono-code font-black cursor-pointer ${
                  viewMode === 'workspace' ? 'bg-black text-white' : 'text-slate-700 hover:text-black'
                }`}
              >
                Projects
              </button>
              <button
                onClick={() => {
                  sounds.playClick();
                  setViewMode('leaderboard');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-mono-code font-black cursor-pointer flex items-center gap-1 ${
                  viewMode === 'leaderboard' ? 'bg-black text-white' : 'text-slate-700 hover:text-black'
                }`}
              >
                <Medal className="w-3.5 h-3.5" />
                Leaderboard
              </button>
            </div>
          </div>
        </div>

        {showSettingsDrawer && (
          <form onSubmit={handleSaveCredentials} className="mt-4 pt-3 border-t-2 border-black/15 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-code font-bold">
              <span>
                {ghAuth ? (
                  <span className="text-emerald-800 font-black">
                    Connected GitHub: @{ghAuth.login} ({ghAuth.token ? 'Full Repo Access' : 'Public Read'})
                  </span>
                ) : (
                  <span>Connect your own GitHub account (@{myAlias}) to list repos &amp; create new ones under your name</span>
                )}
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={GITHUB_CREATE_TOKEN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-[#e0f2fe] hover:bg-[#ffd400] border border-black text-black font-black inline-flex items-center gap-1"
                >
                  <KeyRound className="w-3 h-3" /> Get 1-Click GitHub Token <ExternalLink className="w-3 h-3" />
                </a>
                {ghAuth && (
                  <button
                    type="button"
                    onClick={handleDisconnectGitHub}
                    className="px-2 py-1 rounded-lg bg-[#ffe4e6] border border-black text-rose-800 font-black cursor-pointer"
                  >
                    Disconnect
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="password"
                value={ghTokenInput}
                onChange={(e) => setGhTokenInput(e.target.value)}
                placeholder="GitHub Token (ghp_... — creates repos under your account)"
                className="sm:col-span-4 px-3 py-2 rounded-xl bg-white border-2 border-black text-xs font-mono-code text-black focus:outline-none"
              />
              <input
                type="text"
                value={ghUsernameInput}
                onChange={(e) => setGhUsernameInput(e.target.value)}
                placeholder="Or GitHub @username (public repos)"
                className="sm:col-span-3 px-3 py-2 rounded-xl bg-white border-2 border-black text-xs font-mono-code text-black focus:outline-none"
              />
              <input
                type="password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="Projects Gemini API key..."
                className="sm:col-span-3 px-3 py-2 rounded-xl bg-white border-2 border-black text-xs font-mono-code text-black focus:outline-none"
              />
              <button
                type="submit"
                disabled={isConnectingGh}
                className="sm:col-span-2 px-4 py-2 rounded-xl bg-[#4ade80] hover:bg-[#1ac2ff] border-2 border-black shadow-[2px_2px_0_#000] text-black font-anime font-black text-xs cursor-pointer disabled:opacity-60"
              >
                {isConnectingGh ? 'Saving...' : 'Save / Auth'}
              </button>
            </div>
          </form>
        )}
      </NeoWindowCard>

      {notice && (
        <div
          className={`p-3 rounded-xl border-2 border-black shadow-[3px_3px_0_#000] text-xs font-mono-code font-bold text-black flex items-center justify-between ${
            notice.type === 'ok' ? 'bg-[#dcfce7]' : 'bg-[#ffe4e6]'
          }`}
        >
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} className="underline ml-2 cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {viewMode === 'leaderboard' ? (
        <div className="space-y-6">
          <div className="specular-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-black" />
                <h2 className="font-display font-black text-3xl text-black uppercase">
                  Project Builder Leaderboard
                </h2>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono-code font-black">
                <span className="px-2 py-0.5 rounded bg-[#dcfce7] border border-black">+🪙 Verified Work / Sync</span>
                <span className="px-2 py-0.5 rounded bg-[#ffe4e6] border border-black">-{DROP_OUT_PENALTY_COINS} 🪙 Drop Out</span>
              </div>
            </div>

            {builderLeaderboard.length === 0 ? (
              <div className="p-6 text-center text-xs font-mono-code font-bold text-slate-700">
                Connect a GitHub repository or log project milestones to rank builders.
              </div>
            ) : (
              <div className="space-y-2">
                {builderLeaderboard.map((row, idx) => {
                  const isMe = row.alias === myAlias;
                  const avgAi = row.merges > 0 ? Math.round(row.scoreSum / row.merges) : 0;
                  return (
                    <div
                      key={row.alias}
                      className={`p-3 rounded-xl border-2 border-black flex flex-wrap items-center justify-between gap-2 ${
                        isMe
                          ? row.netCoins < 0
                            ? 'bg-[#ffe4e6] shadow-[3px_3px_0_#000]'
                            : 'bg-[#9eff00] shadow-[3px_3px_0_#000]'
                          : 'bg-[#f4f4f0]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-7 h-7 rounded-lg border-2 border-black flex items-center justify-center font-anime font-black text-xs ${
                            idx === 0
                              ? 'bg-[#ffd400]'
                              : idx === 1
                              ? 'bg-white'
                              : idx === 2
                              ? 'bg-[#ff66a3]'
                              : 'bg-slate-200'
                          }`}
                        >
                          #{idx + 1}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-anime font-black text-sm text-black">@{row.alias}</span>
                            <span className="text-[10px] font-mono-code font-bold px-1.5 py-0.5 rounded bg-white border border-black">
                              {row.dept}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono-code font-bold text-slate-700 flex items-center gap-2 mt-0.5">
                            <span>{row.merges} verified merges</span>
                            {avgAi > 0 && <span>• AI Avg {avgAi}/100</span>}
                            {row.dropouts > 0 && (
                              <span className="text-rose-700 font-black">• {row.dropouts} drop-outs</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right font-mono-code">
                        <div
                          className={`font-anime font-black text-sm flex items-center justify-end gap-1 ${
                            row.netCoins < 0 ? 'text-rose-700' : 'text-black'
                          }`}
                        >
                          <Coins className="w-3.5 h-3.5" />
                          {row.netCoins >= 0 ? `+${row.netCoins}` : row.netCoins} 🪙
                        </div>
                        {row.penalties > 0 && (
                          <div className="text-[10px] text-rose-700 font-bold">
                            +{row.earnedCoins} / -{row.penalties} penalty
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {visibleProjects.length > 0 && (
            <div className="specular-card rounded-2xl p-5 space-y-3">
              <h3 className="font-display font-black text-2xl text-black uppercase">Top Projects</h3>
              <div className="space-y-2">
                {[...visibleProjects]
                  .sort((a, b) => b.overallProgress - a.overallProgress || b.aiHealthScore - a.aiHealthScore)
                  .map((p, idx) => (
                    <div
                      key={p.id}
                      onClick={() => {
                        setSelectedProjectId(p.id);
                        setViewMode('workspace');
                      }}
                      className="p-3 rounded-xl bg-white hover:bg-[#ffd400] border-2 border-black flex items-center justify-between gap-3 cursor-pointer transition-all"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-anime font-black text-xs px-2 py-1 rounded bg-black text-white">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-anime font-black text-xs text-black truncate">{p.title}</div>
                          <div className="text-[10px] font-mono-code font-bold text-slate-700">
                            @{p.ownerAlias} {p.github ? `• ${p.github.repoFullName}` : ''} • AI Health {p.aiHealthScore}%
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-code font-black text-xs px-2.5 py-1 rounded-full bg-[#9eff00] border-2 border-black shrink-0">
                        {p.overallProgress}%
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          {isLoading ? (
            <div className="specular-card rounded-2xl p-12 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-black animate-spin mx-auto" />
              <div className="font-display font-black text-2xl uppercase">Loading Projects...</div>
            </div>
          ) : !activeProject ? (
            /* Clean Empty State — Connect Real GitHub Repo or Generate Idea */
            <NeoWindowCard windowTitle="GET STARTED" windowTag="REAL PROJECTS ONLY" accent="cream">
              <div className="py-6 text-center max-w-xl mx-auto space-y-5">
                <div className="w-14 h-14 rounded-2xl bg-[#9eff00] border-2 border-black shadow-[4px_4px_0_#000] flex items-center justify-center mx-auto">
                  <GitBranch className="w-7 h-7 text-black" />
                </div>
                <div>
                  <h2 className="font-display font-black text-3xl sm:text-4xl text-black uppercase">
                    Connect Your GitHub Repo to Start
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-700 font-semibold mt-1">
                    Paste any GitHub repository URL to map real commits into an interactive 3D Particle Neural Sphere, or generate a new project blueprint.
                  </p>
                </div>

                <form onSubmit={handleQuickGitHubImport} className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={quickRepoUrl}
                    onChange={(e) => setQuickRepoUrl(e.target.value)}
                    placeholder="e.g. https://github.com/facebook/react or owner/repo"
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border-2 border-black text-xs sm:text-sm font-mono-code font-bold focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isQuickConnecting || !quickRepoUrl.trim()}
                    className="px-4 py-2.5 rounded-xl bg-black hover:bg-slate-800 disabled:opacity-50 text-[#9eff00] border-2 border-black shadow-[3px_3px_0_#000] font-anime font-black text-xs flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                  >
                    {isQuickConnecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitBranch className="w-4 h-4" />}
                    <span>{isQuickConnecting ? 'Importing & Mapping...' : 'Connect GitHub →'}</span>
                  </button>
                </form>

                <div className="pt-2 border-t-2 border-black/10 space-y-3">
                  {ghRepos.length > 0 && (
                    <div className="text-left space-y-1.5">
                      <div className="text-[11px] font-mono-code font-black text-black">
                        Your GitHub Repositories (@{ghAuth?.login}):
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                        {ghRepos.slice(0, 8).map((r) => (
                          <button
                            key={r.fullName}
                            type="button"
                            disabled={isQuickConnecting}
                            onClick={() => handleQuickGitHubImport(r.fullName)}
                            className="p-2.5 rounded-xl bg-white hover:bg-[#ffd400] border-2 border-black text-left transition-all cursor-pointer flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="font-anime font-black text-xs text-black truncate">
                                {r.isPrivate ? '🔒 ' : ''}{r.name}
                              </div>
                              <div className="text-[10px] font-mono-code text-slate-600 truncate">
                                {r.language} • ★ {r.stars}
                              </div>
                            </div>
                            <span className="text-[10px] font-mono-code font-black shrink-0">Import →</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    {!ghAuth && (
                      <button
                        type="button"
                        onClick={() => setShowSettingsDrawer(true)}
                        className="px-4 py-2 rounded-[10px] bg-white hover:bg-[#1ac2ff] border-[3px] border-black shadow-[3px_3px_0_#000] text-xs font-anime font-black cursor-pointer flex items-center gap-1.5"
                      >
                        <KeyRound className="w-4 h-4" />
                        <span>Direct GitHub Auth</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsNewModalOpen(true)}
                      className="unisec-neo-window-btn !mt-0"
                    >
                      <Wand2 className="w-4 h-4" />
                      <span>+ Give Me an Idea / Create Under @{myAlias}</span>
                    </button>
                  </div>
                </div>
              </div>
            </NeoWindowCard>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Column: 3D Particle Sphere + Neuron Selector + Live GitHub Commits */}
              <div className="lg:col-span-7 space-y-4">
                <ProjectNeuronCanvas
                  project={activeProject}
                  selectedNeuronId={activeNeuron?.id || ''}
                  onSelectNeuron={(id) => {
                    sounds.playClick();
                    setSelectedNeuronId(id);
                  }}
                />

                {/* Clickable Neuron Pills */}
                <div className="specular-card rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono-code font-black text-black">
                    <span>Project Neurons ({activeProject.neurons.length})</span>
                    <span>Click any node to contribute</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeProject.neurons.map((n) => {
                      const active = n.id === activeNeuron?.id;
                      return (
                        <button
                          key={n.id}
                          onClick={() => {
                            sounds.playClick();
                            setSelectedNeuronId(n.id);
                          }}
                          className={`px-2.5 py-1.5 rounded-xl border-2 border-black text-[11px] font-mono-code font-black transition-all cursor-pointer ${
                            active
                              ? 'bg-[#9eff00] shadow-[3px_3px_0_#000] -translate-y-0.5'
                              : n.progress >= 80
                              ? 'bg-[#dcfce7] hover:bg-[#9eff00]'
                              : 'bg-white hover:bg-[#ffd400]'
                          }`}
                        >
                          {n.label} • {n.progress}%
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Real GitHub Repository Commits Panel */}
                {activeProject.github ? (
                  <div className="specular-card rounded-2xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <GitBranch className="w-4 h-4 text-black" />
                        <a
                          href={activeProject.github.htmlUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-anime font-black text-sm text-black hover:underline inline-flex items-center gap-1"
                        >
                          {activeProject.github.repoFullName}
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono-code font-black px-2 py-0.5 rounded bg-[#ffd400] border border-black">
                          <Star className="w-3 h-3" /> {activeProject.github.stars}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={isSyncingGh}
                        onClick={() => handleAttachOrSyncGitHub(activeProject)}
                        className="px-3 py-1 rounded-xl bg-black hover:bg-slate-800 disabled:opacity-60 text-[#9eff00] border-2 border-black text-[11px] font-anime font-black flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isSyncingGh ? 'animate-spin' : ''}`} />
                        <span>{isSyncingGh ? 'Syncing...' : 'Sync Commits & AI Update'}</span>
                      </button>
                    </div>

                    {activeProject.github.recentCommits.length > 0 ? (
                      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                        {activeProject.github.recentCommits.map((c) => (
                          <a
                            key={c.sha + c.url}
                            href={c.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 rounded-xl bg-white hover:bg-[#f4f4f0] border-2 border-black flex items-center justify-between gap-2 text-xs transition-colors"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <GitCommit className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                              <span className="font-mono-code font-black text-[10px] px-1.5 py-0.5 rounded bg-[#e0f2fe] border border-black shrink-0">
                                {c.sha}
                              </span>
                              <span className="font-bold text-black truncate">{c.message}</span>
                            </div>
                            <span className="text-[10px] font-mono-code font-bold text-slate-600 shrink-0">
                              {c.author}
                            </span>
                          </a>
                        ))}
                      </div>
                    ) : (
                      <div className="text-xs font-mono-code text-slate-700 font-bold">No commits yet on default branch.</div>
                    )}
                  </div>
                ) : (
                  <div className="specular-card rounded-2xl p-3.5 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={attachRepoInput}
                      onChange={(e) => setAttachRepoInput(e.target.value)}
                      placeholder="Link a GitHub repo to this project (e.g. owner/repo)..."
                      className="flex-1 px-3 py-1.5 rounded-xl bg-white border-2 border-black text-xs font-mono-code font-bold focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isSyncingGh || !attachRepoInput.trim()}
                      onClick={() => handleAttachOrSyncGitHub(activeProject, attachRepoInput)}
                      className="px-3.5 py-1.5 rounded-xl bg-black hover:bg-slate-800 disabled:opacity-50 text-[#1ac2ff] border-2 border-black text-xs font-anime font-black flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <GitBranch className="w-3.5 h-3.5" />
                      <span>{isSyncingGh ? 'Linking...' : 'Link GitHub'}</span>
                    </button>
                  </div>
                )}

                {contributorImpact.length > 0 && (
                  <div className="specular-card rounded-2xl p-3.5 space-y-2">
                    <div className="text-[11px] font-mono-code font-black text-black flex items-center justify-between">
                      <span>Verified Equity Split</span>
                      <span>{activeProject.contributions.length} Verified Updates</span>
                    </div>
                    <div className="w-full h-3 rounded-full overflow-hidden border-2 border-black flex bg-[#f4f4f0]">
                      {contributorImpact.map((item, idx) => {
                        const colors = ['#9eff00', '#1ac2ff', '#ff66a3', '#ffd400', '#c084fc'];
                        return (
                          <div
                            key={item.alias}
                            style={{ width: `${item.pct}%`, backgroundColor: colors[idx % colors.length] }}
                            title={`@${item.alias}: ${item.pct}%`}
                          />
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap gap-2 text-[10px] font-mono-code font-bold text-black">
                      {contributorImpact.map((c) => (
                        <span key={c.alias} className="px-2 py-0.5 rounded bg-white border border-black">
                          @{c.alias} {c.pct}%
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Project Overview, AI Audit, & Neuron Contribute */}
              <div className="lg:col-span-5 space-y-4">
                <NeoWindowCard
                  windowTitle={activeProject.domain.toUpperCase()}
                  windowTag={
                    activeProject.visibility === 'public'
                      ? 'PUBLIC'
                      : activeProject.visibility === 'selected'
                      ? 'SELECTED TEAM'
                      : 'PRIVATE'
                  }
                  accent="cream"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="font-display font-black text-3xl text-black uppercase leading-none">
                          {activeProject.title}
                        </h2>
                        <div className="text-[11px] font-mono-code font-bold text-slate-700 mt-1">
                          Owner @{activeProject.ownerAlias} ({activeProject.ownerCohort})
                        </div>
                      </div>
                      <span className="shrink-0 px-2.5 py-1 rounded-xl bg-[#9eff00] border-2 border-black font-mono-code font-black text-xs">
                        {activeProject.overallProgress}%
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {activeProject.techStack.map((tech) => (
                        <span
                          key={tech}
                          className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded bg-[#f4f4f0] border border-black"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>

                    {/* Team Roster + Owner Quick Student Invite */}
                    <div className="p-2.5 rounded-xl bg-[#f4f4f0] border-2 border-black space-y-2">
                      <div className="flex items-center justify-between text-[10px] font-mono-code font-black text-black">
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          TEAM ({activeProject.selectedMembers.length})
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full border border-black ${
                            activeProject.overallProgress >= 100 ? 'bg-[#9eff00]' : 'bg-[#ffd400]'
                          }`}
                        >
                          {activeProject.overallProgress >= 100
                            ? 'COMPLETED'
                            : `IN PROGRESS • ${activeProject.overallProgress}%`}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {activeProject.selectedMembers.map((alias) => (
                          <span
                            key={alias}
                            className={`text-[10px] font-mono-code font-black px-2 py-0.5 rounded-full border border-black ${
                              alias === activeProject.ownerAlias ? 'bg-[#ffd400]' : 'bg-white'
                            }`}
                          >
                            @{alias}
                            {alias === activeProject.ownerAlias ? ' (Lead)' : ''}
                          </span>
                        ))}
                      </div>
                      {activeProject.ownerAlias === myAlias && (
                        <div className="space-y-1.5 pt-1 border-t border-black/15">
                          <div className="relative">
                            <Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-2" />
                            <input
                              type="text"
                              value={teamInviteQuery}
                              onChange={(e) => setTeamInviteQuery(e.target.value)}
                              placeholder="+ Add SEC student to team by name or reg no..."
                              className="w-full pl-7 pr-2.5 py-1 rounded-lg bg-white border border-black text-[11px] font-mono-code focus:outline-none"
                            />
                          </div>
                          {teamInviteHits.length > 0 && (
                            <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                              {teamInviteHits
                                .filter((u) => !activeProject.selectedMembers.includes(u.alias))
                                .map((u) => (
                                  <button
                                    key={u.reg_no}
                                    type="button"
                                    onClick={() => {
                                      handleInviteBuilder(u.alias);
                                      setTeamInviteQuery('');
                                      setTeamInviteHits([]);
                                    }}
                                    className="px-2 py-0.5 rounded bg-[#9eff00] hover:bg-[#1ac2ff] border border-black text-[10px] font-mono-code font-black cursor-pointer"
                                  >
                                    + {u.legal_name} ({u.dept})
                                  </button>
                                ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Problem Statement */}
                    <div className="p-3 rounded-xl bg-[#fffbeb] border-2 border-black space-y-1">
                      <div className="text-[10px] font-mono-code font-black text-amber-900 uppercase">
                        Problem Statement
                      </div>
                      <p className="text-xs font-semibold text-black leading-relaxed">
                        {activeProject.problemStatement}
                      </p>
                    </div>

                    {/* AI Health Box */}
                    <div className="p-3 rounded-xl bg-[#e0f2fe] border-2 border-black space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono-code font-black text-black flex items-center gap-1">
                          <Activity className="w-3.5 h-3.5 text-cyan-800" />
                          AI Monitor • Health {activeProject.aiHealthScore}/100
                        </span>
                        <button
                          onClick={handleAuditProject}
                          disabled={isAuditing}
                          className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded bg-white hover:bg-[#ffd400] border border-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3 h-3 ${isAuditing ? 'animate-spin' : ''}`} />
                          <span>Re-Audit</span>
                        </button>
                      </div>
                      <p className="text-[11px] font-semibold text-slate-900 leading-snug">
                        {activeProject.aiReviewNote}
                      </p>
                      <div className="text-[10px] font-mono-code font-black text-indigo-900">
                        Priority: {activeProject.aiNextPriority}
                      </div>
                    </div>

                    {/* Active Neuron Card & Contribution Input */}
                    {activeNeuron && (
                      <div className="p-3.5 rounded-xl bg-white border-2 border-black space-y-2.5">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-xs font-anime font-black text-black">
                              {activeNeuron.label}
                            </div>
                            <div className="text-[10px] font-mono-code font-bold text-slate-600">
                              {activeNeuron.roleHint} • Weight {activeNeuron.weight}%
                            </div>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#ffd400] border border-black text-xs font-mono-code font-black">
                            {activeNeuron.progress}%
                          </span>
                        </div>

                        <div className="w-full h-2 rounded-full bg-[#f4f4f0] border border-black overflow-hidden">
                          <div
                            className="h-full bg-[#4ade80] transition-all duration-300"
                            style={{ width: `${activeNeuron.progress}%` }}
                          />
                        </div>

                        <div className="text-[11px] font-semibold text-slate-700 bg-[#f4f4f0] p-2 rounded-lg border border-black/20">
                          {activeNeuron.lastSummary}
                        </div>

                        {suggestedBuilder && activeNeuron.progress < 60 && (
                          <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#fef3c7] border border-black text-[10px] font-mono-code font-bold">
                            <span className="truncate">
                              Match for {activeNeuron.roleHint}: <strong>@{suggestedBuilder.alias}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleInviteBuilder(suggestedBuilder.alias)}
                              className="px-2 py-0.5 rounded bg-[#9eff00] border border-black font-black shrink-0 cursor-pointer"
                            >
                              + Invite
                            </button>
                          </div>
                        )}

                        {canContribute ? (
                          activeNeuron.progress >= 100 ? (
                            <div className="p-2.5 rounded-lg bg-[#dcfce7] border border-black text-xs font-mono-code font-black text-emerald-900 flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4" />
                              Milestone complete. Select another neuron orb.
                            </div>
                          ) : (
                            <form
                              onSubmit={handleSubmitContribution}
                              onPaste={(e) => {
                                const items = e.clipboardData?.items;
                                if (!items) return;
                                for (let i = 0; i < items.length; i++) {
                                  if (items[i].type.startsWith('image/')) {
                                    const file = items[i].getAsFile();
                                    if (file) {
                                      e.preventDefault();
                                      handleProofFileSelected(file);
                                      return;
                                    }
                                  }
                                }
                              }}
                              className="space-y-2 pt-1"
                            >
                              <textarea
                                rows={2}
                                required
                                value={contribSummary}
                                onChange={(e) => setContribSummary(e.target.value)}
                                placeholder={`Describe technical progress + proof for "${activeNeuron.label}"...`}
                                className="w-full p-2.5 rounded-lg bg-[#fcfbf6] border-2 border-black text-xs font-semibold focus:outline-none"
                              />
                              <div className="flex flex-wrap items-center gap-2">
                                <div className="relative flex-1 min-w-[160px]">
                                  <Link2 className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
                                  <input
                                    type="text"
                                    value={contribLink}
                                    onChange={(e) => setContribLink(e.target.value)}
                                    placeholder="Proof URL (Figma, Colab, Wokwi, Live Demo, GitHub...)"
                                    className="w-full pl-8 pr-2 py-1.5 rounded-lg bg-[#fcfbf6] border-2 border-black text-[11px] font-mono-code focus:outline-none"
                                  />
                                </div>
                                <input
                                  ref={proofInputRef}
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) handleProofFileSelected(file);
                                  }}
                                  className="hidden"
                                />
                                <button
                                  type="button"
                                  onClick={() => proofInputRef.current?.click()}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#fef3c7] hover:bg-[#ffd400] border-2 border-black text-[11px] font-mono-code font-black flex items-center gap-1 cursor-pointer shrink-0"
                                  title="Attach Screenshot, Circuit Photo, or UI Proof (also supports Ctrl+V)"
                                >
                                  <ImageIcon className="w-3.5 h-3.5" />
                                  <span>{proofImage ? 'Change Photo' : 'Attach Proof'}</span>
                                </button>
                              </div>

                              {(proofImage || contribLink.trim()) && (
                                <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#f4f4f0] border border-black text-[10px] font-mono-code">
                                  <div className="flex items-center gap-2 min-w-0">
                                    {proofImage && (
                                      <img
                                        src={proofImage.dataUrl}
                                        alt="Attached proof preview"
                                        className="w-10 h-8 object-cover rounded border border-black shrink-0 bg-white"
                                      />
                                    )}
                                    <div className="min-w-0">
                                      {(() => {
                                        const badge = getProofBadgeMeta(
                                          detectProofType(contribLink, Boolean(proofImage))
                                        );
                                        return (
                                          <span
                                            className={`inline-block px-1.5 py-0.5 rounded border border-black font-black ${badge.bg}`}
                                          >
                                            {badge.label}
                                          </span>
                                        );
                                      })()}
                                      {proofImage && (
                                        <span className="ml-1.5 font-bold text-slate-700 truncate">
                                          {proofImage.fileName}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  {proofImage && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setProofImage(null);
                                        if (proofInputRef.current) proofInputRef.current.value = '';
                                      }}
                                      className="p-0.5 rounded hover:bg-[#ff66a3] border border-black bg-white shrink-0 cursor-pointer"
                                      title="Remove attached photo"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              )}

                              <button
                                type="submit"
                                disabled={isEvaluating}
                                className="w-full px-3 py-2 rounded-lg bg-[#9eff00] hover:bg-[#1ac2ff] disabled:opacity-60 border-2 border-black shadow-[2px_2px_0_#000] text-xs font-anime font-black flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                {isEvaluating ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Send className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {isEvaluating ? 'Gemini Auditing Proof...' : 'Submit Proof & Earn +🪙'}
                                </span>
                              </button>
                            </form>
                          )
                        ) : (
                          <div className="p-2.5 rounded-lg bg-[#f4f4f0] border border-black text-[11px] font-mono-code font-bold text-slate-700 flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5" />
                            Selected Members Only — Ask @{activeProject.ownerAlias} to add @{myAlias}.
                          </div>
                        )}
                      </div>
                    )}

                    {/* Drop Out / Owner Delete */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {isMemberOrContributor && activeProject.ownerAlias !== myAlias && (
                        <button
                          type="button"
                          onClick={() => handleDropOut(activeProject)}
                          className="px-3 py-1.5 rounded-lg bg-[#ffe4e6] hover:bg-[#ff66a3] border-2 border-black text-[11px] font-mono-code font-black text-black flex items-center gap-1 cursor-pointer"
                        >
                          <TrendingDown className="w-3.5 h-3.5" />
                          <span>
                            {confirmDropoutId === activeProject.id
                              ? `Confirm Drop Out (-${DROP_OUT_PENALTY_COINS} 🪙)?`
                              : `Drop Out (-${DROP_OUT_PENALTY_COINS} 🪙)`}
                          </span>
                        </button>
                      )}

                      {activeProject.ownerAlias === myAlias && (
                        <div className="flex items-center gap-2 ml-auto">
                          {activeProject.contributions.length > 0 && (
                            <button
                              type="button"
                              onClick={() => handleDropOut(activeProject)}
                              className="px-2.5 py-1 rounded-lg bg-[#ffe4e6] hover:bg-[#ff66a3] border-2 border-black text-[10px] font-mono-code font-black cursor-pointer"
                            >
                              {confirmDropoutId === activeProject.id
                                ? `Confirm Abandon (-${DROP_OUT_PENALTY_COINS} 🪙)`
                                : `Abandon (-${DROP_OUT_PENALTY_COINS} 🪙)`}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteProject(activeProject.id)}
                            className="p-1.5 rounded-lg bg-white hover:bg-[#ffe4e6] border-2 border-black text-rose-700 cursor-pointer"
                            title="Delete project"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </NeoWindowCard>

                {activeProject.contributions.length > 0 && (
                  <div className="specular-card rounded-2xl p-4 space-y-2.5">
                    <div className="text-xs font-mono-code font-black text-black uppercase flex items-center justify-between">
                      <span>AI-Verified Proof &amp; Contribution Log</span>
                      <span className="text-[10px] text-slate-600">{activeProject.contributions.length} logs</span>
                    </div>
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {activeProject.contributions.map((c) => {
                        const proofMeta = c.proofType || c.artifactLink || c.proofImageDataUrl
                          ? getProofBadgeMeta(
                              c.proofType || detectProofType(c.artifactLink || '', Boolean(c.proofImageDataUrl))
                            )
                          : null;
                        return (
                          <div key={c.id} className="p-2.5 rounded-xl bg-white border-2 border-black text-xs space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-anime font-black text-black">
                                @{c.authorAlias} → {c.neuronLabel}
                              </span>
                              <span className="font-mono-code font-black text-[10px] px-2 py-0.5 rounded-full bg-[#9eff00] border border-black shrink-0">
                                +{c.progressDelta}% • +{c.coinsAwarded} 🪙
                              </span>
                            </div>
                            <p className="text-[11px] font-semibold text-slate-800">{c.summary}</p>
                            {(proofMeta || c.artifactLink || c.proofImageDataUrl) && (
                              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                {c.proofImageDataUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setLightboxImage({
                                        url: c.proofImageDataUrl!,
                                        caption: `@${c.authorAlias} • ${c.neuronLabel} (${c.proofFileName || 'Proof'})`,
                                      })
                                    }
                                    className="group relative rounded-lg overflow-hidden border-2 border-black shadow-[2px_2px_0_#000] cursor-pointer shrink-0"
                                    title="Click to inspect full proof screenshot"
                                  >
                                    <img
                                      src={c.proofImageDataUrl}
                                      alt={c.proofFileName || 'Proof screenshot'}
                                      className="w-20 h-12 object-cover bg-[#0c0a1d]"
                                    />
                                  </button>
                                )}
                                {proofMeta && (
                                  c.artifactLink ? (
                                    <a
                                      href={c.artifactLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-black text-[10px] font-mono-code font-black ${proofMeta.bg} hover:bg-[#1ac2ff] transition-colors`}
                                    >
                                      <span>{proofMeta.label}</span>
                                      <ExternalLink className="w-2.5 h-2.5" />
                                    </a>
                                  ) : (
                                    <span
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-black text-[10px] font-mono-code font-black ${proofMeta.bg}`}
                                    >
                                      {proofMeta.label}
                                    </span>
                                  )
                                )}
                              </div>
                            )}
                            <div className="text-[10px] font-mono-code text-indigo-800 font-bold">
                              AI ({c.aiScore}/100): {c.aiFeedback}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ONGOING PROJECTS GRID + QUICK GITHUB IMPORT BAR */}
          {projects.length > 0 && (
            <div className="space-y-3">
              <div className="specular-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: `Projects (${visibleProjects.length})` },
                      { id: 'public', label: 'Public' },
                      { id: 'team', label: 'Team / Private' },
                      { id: 'mine', label: 'My Builds' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => {
                        sounds.playClick();
                        setFilterMode(tab.id);
                      }}
                      className={`px-3 py-1 rounded-xl border-2 border-black text-xs font-anime font-black cursor-pointer ${
                        filterMode === tab.id ? 'bg-[#ffd400] shadow-[2px_2px_0_#000]' : 'bg-[#f4f4f0] hover:bg-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-52">
                    <Search className="w-3.5 h-3.5 text-slate-600 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search builds, repos..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white border-2 border-black text-xs font-semibold focus:outline-none"
                    />
                  </div>
                  <button
                    onClick={() => setIsNewModalOpen(true)}
                    className="px-3 py-1.5 rounded-xl bg-[#9eff00] hover:bg-[#1ac2ff] border-2 border-black shadow-[2px_2px_0_#000] text-xs font-anime font-black flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add / Connect</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {visibleProjects.map((proj) => {
                  const isSelected = activeProject?.id === proj.id;
                  const VisIcon = proj.visibility === 'public' ? Globe : proj.visibility === 'selected' ? Users : Lock;
                  return (
                    <div
                      key={proj.id}
                      onClick={() => {
                        sounds.playClick();
                        setSelectedProjectId(proj.id);
                        setSelectedNeuronId(proj.neurons[0]?.id || '');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`p-4 rounded-2xl border-[3px] border-black cursor-pointer transition-all space-y-3 ${
                        isSelected
                          ? 'bg-[#ffd400] shadow-[6px_6px_0_#000] -translate-y-0.5'
                          : 'bg-[#fcfbf6] hover:bg-white shadow-[4px_4px_0_#000] hover:-translate-y-0.5'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <MiniNeuralRing neurons={proj.neurons} overallProgress={proj.overallProgress} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1 flex-wrap">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black text-white text-[9px] font-mono-code font-black uppercase">
                              <VisIcon className="w-2.5 h-2.5" />
                              {proj.visibility}
                            </span>
                            <span
                              className={`text-[9px] font-mono-code font-black px-1.5 py-0.5 rounded border border-black ${
                                proj.overallProgress >= 100 ? 'bg-[#9eff00] text-black' : 'bg-[#fffbeb] text-black'
                              }`}
                            >
                              {proj.overallProgress >= 100 ? '✓ COMPLETED' : `PARTIAL ${proj.overallProgress}%`}
                            </span>
                          </div>
                          <h3 className="font-anime font-black text-sm text-black mt-1.5 line-clamp-1">
                            {proj.title}
                          </h3>
                          <div className="text-[10px] font-mono-code font-bold text-slate-700">
                            @{proj.ownerAlias} • {proj.selectedMembers.length} team • {proj.contributions.length} proofs
                          </div>
                        </div>
                      </div>

                      <p className="text-xs font-semibold text-slate-800 line-clamp-2 leading-snug">
                        {proj.problemStatement}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-black/15">
                        <div className="flex flex-wrap gap-1">
                          {proj.techStack.slice(0, 3).map((t) => (
                            <span
                              key={t}
                              className="text-[9px] font-mono-code font-black px-1.5 py-0.5 rounded bg-white border border-black"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                        <span className="text-[10px] font-mono-code font-black text-black">
                          Open Sphere →
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Launch New Project / Connect GitHub Modal */}
      <NewProjectModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        apiKey={apiKey}
        ghAuth={ghAuth}
        ghRepos={ghRepos}
        onConnectedGitHub={handleConnectedGitHub}
        onCreated={handleProjectCreated}
        onOpenApiKeyPrompt={() => setShowSettingsDrawer(true)}
      />

      {/* Fullscreen Proof Screenshot Lightbox */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border-[3px] border-black rounded-2xl shadow-[8px_8px_0_#000] max-w-2xl w-full overflow-hidden"
          >
            <div className="px-4 py-2.5 bg-[#ffd400] border-b-[3px] border-black flex items-center justify-between gap-2">
              <span className="font-mono-code font-black text-xs text-black truncate">
                {lightboxImage.caption}
              </span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                aria-label="Close proof preview"
                className="p-1 rounded bg-white hover:bg-[#ff66a3] border-2 border-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-[#0c0a1d] flex items-center justify-center">
              <img
                src={lightboxImage.url}
                alt={lightboxImage.caption}
                className="max-h-[72vh] w-auto rounded-lg border-2 border-black"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
