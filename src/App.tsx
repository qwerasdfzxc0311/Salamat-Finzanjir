/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { SignedOutLanding } from './components/SignedOutLanding';
import { WorkspaceDashboard } from './components/WorkspaceDashboard';
import type { AuthConfig, DashboardData, GitHubRepo } from './types/github';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('gh_studio_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'light';
  });

  const [authChecked, setAuthChecked] = useState(false);
  const [connected, setConnected] = useState(false);
  const [config, setConfig] = useState<AuthConfig | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('gh_studio_theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoadingData(true);
    setError(null);
    try {
      const resp = await fetch('/api/github/dashboard', { credentials: 'include' });
      if (resp.status === 401) {
        setConnected(false);
        setDashboard(null);
        return;
      }
      if (!resp.ok) {
        const body = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'GitHub ma’lumotlarini yuklab bo‘lmadi');
      }
      const payload = (await resp.json()) as DashboardData;
      setDashboard(payload);
      setConnected(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tarmoq xatoligi');
    } finally {
      setLoadingData(false);
    }
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      const [statusRes, configRes] = await Promise.all([
        fetch('/api/auth/status', { credentials: 'include' }),
        fetch('/api/auth/config', { credentials: 'include' }),
      ]);

      if (configRes.ok) {
        setConfig((await configRes.json()) as AuthConfig);
      }

      if (statusRes.ok) {
        const { connected: isConnected } = (await statusRes.json()) as {
          connected: boolean;
        };
        setConnected(isConnected);
        if (isConnected) {
          await loadDashboard();
        }
      }
    } catch {
      // Fall back to signed-out screen if backend check fails transiently
    } finally {
      setAuthChecked(true);
    }
  }, [loadDashboard]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const handleConnected = useCallback(() => {
    setConnected(true);
    loadDashboard();
  }, [loadDashboard]);

  const handleLogout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } finally {
      setConnected(false);
      setDashboard(null);
    }
  }, []);

  const handleToggleStar = useCallback(
    async (repo: GitHubRepo, nextStarred: boolean) => {
      const resp = await fetch('/api/github/star', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          owner: repo.owner.login,
          repo: repo.name,
          starred: nextStarred,
        }),
      });

      if (!resp.ok) {
        const errBody = (await resp.json().catch(() => ({}))) as { error?: string };
        setError(errBody.error || 'Yulduzcha holatini saqlab bo‘lmadi');
        return;
      }

      setDashboard((prev) => {
        if (!prev) return prev;
        const nextIds = nextStarred
          ? Array.from(new Set([...prev.starredIds, repo.id]))
          : prev.starredIds.filter((id) => id !== repo.id);

        const nextStarredRepos = nextStarred
          ? prev.starredRepos.some((r) => r.id === repo.id)
            ? prev.starredRepos
            : [{ ...repo, stargazers_count: repo.stargazers_count + 1 }, ...prev.starredRepos]
          : prev.starredRepos.filter((r) => r.id !== repo.id);

        const nextRepos = prev.repos.map((r) =>
          r.id === repo.id
            ? {
                ...r,
                stargazers_count: Math.max(
                  0,
                  r.stargazers_count + (nextStarred ? 1 : -1),
                ),
              }
            : r,
        );

        return {
          ...prev,
          repos: nextRepos,
          starredIds: nextIds,
          starredRepos: nextStarredRepos,
        };
      });
    },
    [],
  );

  if (!authChecked || (connected && !dashboard && loadingData)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6 dark:bg-slate-950">
        <div className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="h-5 w-36 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-4 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
        </div>
      </div>
    );
  }

  if (connected && dashboard) {
    return (
      <>
        {error && (
          <div
            role="alert"
            className="border-b border-red-200 bg-red-50 px-6 py-2.5 text-center text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
          >
            {error}
          </div>
        )}
        <WorkspaceDashboard
          data={dashboard}
          refreshing={loadingData}
          onRefresh={loadDashboard}
          onLogout={handleLogout}
          onToggleStar={handleToggleStar}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </>
    );
  }

  return (
    <SignedOutLanding
      config={config}
      onConnected={handleConnected}
      theme={theme}
      onToggleTheme={toggleTheme}
    />
  );
}
