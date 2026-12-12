import { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  ExternalLink,
  FolderGit2,
  GitBranch,
  GitCommitHorizontal,
  GitPullRequest,
  LayoutDashboard,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  Search,
  Star,
  Sun,
  X,
} from 'lucide-react';
import { isSafeHttpUrl } from '../lib/oauthOrigin';
import type { DashboardData, GitHubEvent, GitHubRepo } from '../types/github';

type WorkspaceSection = 'overview' | 'repos' | 'starred' | 'activity';
type RepoFilter = 'all' | 'public' | 'private' | 'forks';
type RepoSort = 'updated' | 'stars' | 'name';

interface WorkspaceDashboardProps {
  data: DashboardData;
  refreshing: boolean;
  onRefresh: () => void;
  onLogout: () => Promise<void>;
  onToggleStar: (repo: GitHubRepo, nextStarred: boolean) => Promise<void>;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

function formatUzDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Hozirgina';
  if (mins < 60) return `${mins} daqiqa oldin`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} soat oldin`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} kun oldin`;
  return date.toLocaleDateString('uz-UZ', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function describeEvent(ev: GitHubEvent): string {
  switch (ev.type) {
    case 'PushEvent': {
      const count = ev.payload?.size ?? ev.payload?.commits?.length ?? 1;
      const branch = ev.payload?.ref?.replace('refs/heads/', '') || 'main';
      return `${branch} tarmog‘iga ${count} ta commit yuborildi`;
    }
    case 'CreateEvent':
      return `${ev.payload?.ref_type || 'resurs'} (${ev.payload?.ref || ev.repo.name}) yaratildi`;
    case 'PullRequestEvent':
      return `Pull Request ${ev.payload?.action || 'yangilandi'}`;
    case 'IssuesEvent':
      return `Issue ${ev.payload?.action || 'yangilandi'}`;
    case 'WatchEvent':
      return 'Repozitoriyga yulduzcha qo‘yildi';
    case 'ForkEvent':
      return 'Repozitoriy fork qilindi';
    case 'DeleteEvent':
      return `${ev.payload?.ref_type || 'branch'} (${ev.payload?.ref || ''}) o‘chirildi`;
    default:
      return ev.type.replace('Event', '') + ' faoliyati';
  }
}

export function WorkspaceDashboard({
  data,
  refreshing,
  onRefresh,
  onLogout,
  onToggleStar,
  theme,
  onToggleTheme,
}: WorkspaceDashboardProps) {
  const [section, setSection] = useState<WorkspaceSection>('repos');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<RepoFilter>('all');
  const [languageFilter, setLanguageFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<RepoSort>('updated');
  const [selectedRepo, setSelectedRepo] = useState<GitHubRepo | null>(null);
  const [copiedClone, setCopiedClone] = useState(false);
  const [starringIds, setStarringIds] = useState<Set<number>>(new Set());
  const [loggingOut, setLoggingOut] = useState(false);

  const starredSet = useMemo(() => new Set(data.starredIds), [data.starredIds]);

  const activeSourceRepos = useMemo(
    () => (section === 'starred' ? data.starredRepos : data.repos),
    [section, data.starredRepos, data.repos],
  );

  const languages = useMemo(() => {
    const set = new Set<string>();
    for (const r of activeSourceRepos) {
      if (r.language) set.add(r.language);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeSourceRepos]);

  const filteredRepos = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = activeSourceRepos.filter((repo) => {
      if (filter === 'public' && repo.private) return false;
      if (filter === 'private' && !repo.private) return false;
      if (filter === 'forks' && !repo.fork) return false;
      if (languageFilter !== 'all' && repo.language !== languageFilter) return false;
      if (q) {
        const hay = `${repo.full_name} ${repo.description || ''} ${repo.language || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'stars') return b.stargazers_count - a.stargazers_count;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });
  }, [activeSourceRepos, filter, languageFilter, search, sortBy]);

  const stats = useMemo(() => {
    const privateCount = data.repos.filter((r) => r.private).length;
    const publicCount = data.repos.length - privateCount;
    const totalStars = data.repos.reduce((acc, r) => acc + r.stargazers_count, 0);
    return {
      totalRepos: data.repos.length,
      publicCount,
      privateCount,
      totalStars,
      followers: data.user.followers,
    };
  }, [data]);

  const sectionLabel: Record<WorkspaceSection, string> = {
    overview: 'Umumiy ko‘rinish',
    repos: 'Repozitoriyalar',
    starred: 'Yulduzlanganlar',
    activity: 'So‘nggi faoliyat',
  };

  const handleStarClick = async (repo: GitHubRepo) => {
    if (starringIds.has(repo.id)) return;
    const currentlyStarred = starredSet.has(repo.id);
    setStarringIds((prev) => new Set(prev).add(repo.id));
    try {
      await onToggleStar(repo, !currentlyStarred);
    } finally {
      setStarringIds((prev) => {
        const next = new Set(prev);
        next.delete(repo.id);
        return next;
      });
    }
  };

  const handleCopyClone = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedClone(true);
      window.setTimeout(() => setCopiedClone(false), 2000);
    } catch {
      // Ignore clipboard refusal
    }
  };

  const handleSignOut = async () => {
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
    }
  };

  const safeProfileUrl = isSafeHttpUrl(data.user.html_url);

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Sidebar (256px) */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 md:flex">
        <div>
          <div className="flex h-16 items-center border-b border-slate-200 px-6 dark:border-slate-800">
            <span className="text-base font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap">
              GitHub Studio
            </span>
          </div>

          {/* Authenticated Account Block */}
          <div className="border-b border-slate-200 p-5 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <img
                src={data.user.avatar_url}
                alt={data.user.login}
                referrerPolicy="no-referrer"
                className="h-10 w-10 rounded-full border border-slate-200 object-cover dark:border-slate-700"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {data.user.name || data.user.login}
                </p>
                <p className="truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                  @{data.user.login}
                </p>
              </div>
            </div>
            {data.user.bio && (
              <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {data.user.bio}
              </p>
            )}
          </div>

          {/* Navigation */}
          <nav aria-label="Ishchi oyna bo‘limlari" className="space-y-1 p-3">
            {(
              [
                { id: 'overview', label: 'Umumiy ko‘rinish', icon: LayoutDashboard },
                { id: 'repos', label: 'Repozitoriyalar', icon: FolderGit2 },
                { id: 'starred', label: 'Yulduzlanganlar', icon: Star },
                { id: 'activity', label: 'So‘nggi faoliyat', icon: Activity },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer Controls */}
        <div className="space-y-1 border-t border-slate-200 p-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-white cursor-pointer whitespace-nowrap"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{theme === 'dark' ? 'Yorug‘ rejim' : 'Qorong‘i rejim'}</span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={loggingOut}
            className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40 cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{loggingOut ? 'Chiqilmoqda...' : 'Akkauntdan chiqish'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Breadcrumb Header */}
        <header className="flex h-16 items-center justify-between gap-6 border-b border-slate-200 bg-white px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="font-semibold text-slate-500 dark:text-slate-400 md:hidden">
              GitHub Studio
            </span>
            <span className="text-slate-400 md:hidden" aria-hidden="true">
              /
            </span>
            <span className="hidden font-medium text-slate-500 dark:text-slate-400 md:inline">
              @{data.user.login}
            </span>
            <span className="hidden text-slate-400 md:inline" aria-hidden="true">
              /
            </span>
            <h1 className="truncate font-semibold text-slate-900 dark:text-white">
              {sectionLabel[section]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Yangilash</span>
            </button>

            {safeProfileUrl && (
              <a
                href={safeProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 whitespace-nowrap shrink-0"
              >
                <span>GitHub profil</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </header>

        {/* Mobile Section Switcher */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900 md:hidden">
          {(
            [
              { id: 'overview', label: 'Umumiy' },
              { id: 'repos', label: 'Repozitoriyalar' },
              { id: 'starred', label: 'Yulduzlangan' },
              { id: 'activity', label: 'Faoliyat' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                section === item.id
                  ? 'bg-slate-900 text-white dark:bg-slate-700'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={handleSignOut}
            className="ml-auto rounded-md px-3 py-1.5 text-xs font-medium text-red-600 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Chiqish
          </button>
        </div>

        {/* Main Viewport */}
        <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 p-6">
          {/* KPI Summary Row (Flat 1px surface, tabular numerals, no nested cards) */}
          <section
            aria-label="Asosiy ko‘rsatkichlar"
            className="grid grid-cols-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Jami repozitoriyalar
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
                {stats.totalRepos}
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Ochiq / Yopiq
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
                {stats.publicCount} / {stats.privateCount}
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Yig‘ilgan yulduzlar
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
                {stats.totalStars}
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Obunachilar
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
                {stats.followers}
              </p>
            </div>
          </section>

          {/* Overview View */}
          {section === 'overview' && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Oxirgi yangilangan repozitoriyalar
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSection('repos')}
                    className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                  >
                    Barchasini ko‘rish
                  </button>
                </div>

                {data.repos.length === 0 ? (
                  <p className="py-8 text-sm text-slate-500 dark:text-slate-400">
                    Hozircha repozitoriyalar topilmadi.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {data.repos.slice(0, 6).map((repo) => (
                      <button
                        key={repo.id}
                        type="button"
                        onClick={() => setSelectedRepo(repo)}
                        className="flex w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {repo.full_name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {repo.language || 'Til ko‘rsatilmagan'} ·{' '}
                            {repo.private ? 'Yopiq' : 'Ochiq'} · {formatUzDate(repo.updated_at)}
                          </p>
                        </div>
                        <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                          {repo.stargazers_count} ★
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    So‘nggi faoliyat
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSection('activity')}
                    className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                  >
                    To‘liq tarix
                  </button>
                </div>

                {data.events.length === 0 ? (
                  <p className="py-8 text-sm text-slate-500 dark:text-slate-400">
                    Oxirgi 90 kun ichida ochiq faoliyat qayd etilmagan.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {data.events.slice(0, 6).map((ev) => (
                      <div key={ev.id} className="py-3">
                        <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {ev.repo.name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                          {describeEvent(ev)}
                        </p>
                        <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
                          {formatUzDate(ev.created_at)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* Repositories & Starred Data Grid */}
          {(section === 'repos' || section === 'starred') && (
            <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              {/* Filter Toolbar */}
              <div className="flex flex-col gap-4 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
                <div className="relative flex-1 max-w-md">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Repozitoriy nomi yoki tavsifi bo‘yicha qidirish..."
                    aria-label="Repozitoriy qidirish"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:bg-slate-900"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Segmented Filter Control */}
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                    {(
                      [
                        { id: 'all', label: 'Barchasi' },
                        { id: 'public', label: 'Ochiq' },
                        { id: 'private', label: 'Yopiq' },
                        { id: 'forks', label: 'Forklar' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilter(tab.id)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          filter === tab.id
                            ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-950 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <select
                    value={languageFilter}
                    onChange={(e) => setLanguageFilter(e.target.value)}
                    aria-label="Til bo‘yicha saralash"
                    className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <option value="all">Barcha tillar</option>
                    {languages.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as RepoSort)}
                    aria-label="Tartiblash"
                    className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <option value="updated">Oxirgi yangilangan</option>
                    <option value="stars">Eng ko‘p yulduz</option>
                    <option value="name">Alifbo tartibida</option>
                  </select>
                </div>
              </div>

              {/* High-Density Table */}
              {filteredRepos.length === 0 ? (
                <div className="p-12 text-center">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    Mos repozitoriy topilmadi
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Qidiruv so‘zini yoki filtrlarni o‘zgartirib ko‘ring.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setFilter('all');
                      setLanguageFilter('all');
                    }}
                    className="mt-4 inline-flex h-10 items-center rounded-lg border border-slate-200 px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Filtrlarni tozalash
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <th className="py-3 pl-5 pr-4 font-medium">Repozitoriy</th>
                        <th className="hidden py-3 px-4 font-medium md:table-cell">Til</th>
                        <th className="hidden py-3 px-4 font-medium sm:table-cell">Yangilangan</th>
                        <th className="py-3 px-4 text-right font-medium">Yulduz</th>
                        <th className="hidden py-3 px-4 text-right font-medium sm:table-cell">
                          Fork
                        </th>
                        <th className="py-3 pl-4 pr-5 text-right font-medium">Amal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {filteredRepos.map((repo) => {
                        const isStarred = starredSet.has(repo.id);
                        const isBusy = starringIds.has(repo.id);
                        const safeRepoUrl = isSafeHttpUrl(repo.html_url);

                        return (
                          <tr
                            key={repo.id}
                            className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                          >
                            <td className="py-3 pl-5 pr-4">
                              <button
                                type="button"
                                onClick={() => setSelectedRepo(repo)}
                                className="group block max-w-md text-left cursor-pointer"
                              >
                                <div className="flex items-center gap-2">
                                  {repo.private ? (
                                    <Lock
                                      className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <FolderGit2
                                      className="h-3.5 w-3.5 shrink-0 text-slate-400"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span className="truncate text-sm font-semibold text-slate-900 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
                                    {repo.full_name}
                                  </span>
                                </div>
                                <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                                  {repo.description ||
                                    `${repo.private ? 'Yopiq' : 'Ochiq'} repozitoriy · ${repo.default_branch}`}
                                </p>
                              </button>
                            </td>

                            <td className="hidden py-3 px-4 text-xs text-slate-600 dark:text-slate-300 md:table-cell whitespace-nowrap">
                              {repo.language || '—'}
                            </td>

                            <td className="hidden py-3 px-4 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 sm:table-cell whitespace-nowrap">
                              {formatUzDate(repo.updated_at)}
                            </td>

                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                              {repo.stargazers_count}
                            </td>

                            <td className="hidden py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 sm:table-cell whitespace-nowrap">
                              {repo.forks_count}
                            </td>

                            <td className="py-3 pl-4 pr-5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleStarClick(repo)}
                                  disabled={isBusy}
                                  aria-label={
                                    isStarred
                                      ? `${repo.name} yulduzchasini olish`
                                      : `${repo.name} repozitoriyiga yulduz qo‘yish`
                                  }
                                  className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                                    isStarred
                                      ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <Star
                                    className={`h-3.5 w-3.5 ${isStarred ? 'fill-current' : ''}`}
                                    aria-hidden="true"
                                  />
                                  <span>{isStarred ? 'Yulduzlangan' : 'Yulduz'}</span>
                                </button>

                                {safeRepoUrl && (
                                  <a
                                    href={safeRepoUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`${repo.full_name} ni GitHub’da ochish`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                  </a>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* Activity Feed */}
          {section === 'activity' && (
            <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-5 flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    So‘nggi GitHub hodisalari
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    @{data.user.login} akkauntining oxirgi 25 ta faoliyati
                  </p>
                </div>
              </div>

              {data.events.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  Faoliyat tarixi bo‘sh.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {data.events.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-start justify-between gap-4 py-3.5"
                    >
                      <div className="flex items-start gap-3">
                        {ev.type === 'PullRequestEvent' ? (
                          <GitPullRequest
                            className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        ) : (
                          <GitCommitHorizontal
                            className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        )}
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {ev.repo.name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                            {describeEvent(ev)}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-slate-400 shrink-0">
                        {formatUzDate(ev.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      {/* Repository Detail Drawer */}
      {selectedRepo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="repo-drawer-title"
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
          onClick={() => setSelectedRepo(null)}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col justify-between border-l border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-6 overflow-y-auto">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedRepo.private ? 'Yopiq repozitoriy' : 'Ochiq repozitoriy'} ·{' '}
                    {selectedRepo.default_branch}
                  </p>
                  <h2
                    id="repo-drawer-title"
                    className="mt-1 truncate text-lg font-bold text-slate-950 dark:text-white"
                  >
                    {selectedRepo.full_name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRepo(null)}
                  aria-label="Oynani yopish"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {selectedRepo.description || 'Tavsif kiritilmagan.'}
              </p>

              <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-lg border border-slate-200 py-3 dark:divide-slate-800 dark:border-slate-800">
                <div className="px-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Yulduzlar</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                    {selectedRepo.stargazers_count}
                  </p>
                </div>
                <div className="px-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Forklar</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                    {selectedRepo.forks_count}
                  </p>
                </div>
                <div className="px-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Ochiq issue</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                    {selectedRepo.open_issues_count}
                  </p>
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex justify-between border-b border-slate-100 py-2 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">Asosiy til</span>
                  <span className="font-medium">{selectedRepo.language || '—'}</span>
                </div>
                <div className="flex justify-between border-b border-slate-100 py-2 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">Litsenziya</span>
                  <span className="font-medium">{selectedRepo.license?.spdx_id || '—'}</span>
                </div>
                <div className="flex justify-between border-b border-slate-100 py-2 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">Oxirgi yangilanish</span>
                  <span className="font-mono tabular-nums">
                    {formatUzDate(selectedRepo.updated_at)}
                  </span>
                </div>
                {selectedRepo.topics && selectedRepo.topics.length > 0 && (
                  <div className="pt-2">
                    <p className="text-slate-500 dark:text-slate-400">Mavzular</p>
                    <p className="mt-1 text-xs font-medium text-slate-800 dark:text-slate-200">
                      {selectedRepo.topics.join(' · ')}
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Git Clone (HTTPS)
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 truncate rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
                    {selectedRepo.clone_url}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopyClone(selectedRepo.clone_url)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  >
                    {copiedClone ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        <span>Olindi</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Nusxa</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => handleStarClick(selectedRepo)}
                disabled={starringIds.has(selectedRepo.id)}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Star
                  className={`h-4 w-4 ${starredSet.has(selectedRepo.id) ? 'fill-amber-500 text-amber-500' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  {starredSet.has(selectedRepo.id)
                    ? 'Yulduzchani olib tashlash'
                    : 'Yulduzcha qo‘yish'}
                </span>
              </button>

              {isSafeHttpUrl(selectedRepo.html_url) && (
                <a
                  href={isSafeHttpUrl(selectedRepo.html_url)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
                >
                  <GitBranch className="h-4 w-4" aria-hidden="true" />
                  <span>GitHub’da ochish</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
