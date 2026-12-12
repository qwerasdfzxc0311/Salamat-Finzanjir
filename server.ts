import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSessionToken,
  getRedirectUri,
  getSessionToken,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSessionToken,
} from './server/oauthHelpers.ts';

const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';
const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_SCOPE = 'read:user user:email repo';

const app = express();
// Nginx terminates TLS upstream and forwards X-Forwarded-Proto: https.
app.set('trust proxy', 1);
app.use(express.json());
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

const SAFE_GITHUB_SEGMENT = /^[a-zA-Z0-9._-]+$/;

function githubHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'GitHub-Studio-App',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

// Public non-secret auth configuration status for the UI setup guide
app.get('/api/auth/config', (_req, res) => {
  const hasClientId = Boolean(process.env['GITHUB_CLIENT_ID']?.trim());
  const hasClientSecret = Boolean(process.env['GITHUB_CLIENT_SECRET']?.trim());
  res.json({
    configured: hasClientId && hasClientSecret,
    hasClientId,
    hasClientSecret,
    callbackUrl: getRedirectUri('/auth/callback'),
  });
});

// 1. Return GitHub authorization URL and bind CSRF state nonce cookie
app.get('/api/auth/url', (_req, res) => {
  const clientId = process.env['GITHUB_CLIENT_ID']?.trim();
  const clientSecret = process.env['GITHUB_CLIENT_SECRET']?.trim();
  if (!clientId || !clientSecret) {
    res.status(400).json({
      error:
        'GITHUB_CLIENT_ID yoki GITHUB_CLIENT_SECRET sozlanmagan. Sozlamalar > Secrets bo‘limiga kiriting.',
    });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    response_type: 'code',
    scope: GITHUB_SCOPE,
    state,
  });
  res.json({ url: `${GITHUB_AUTHORIZE_URL}?${params.toString()}` });
});

// 2. Callback handler - register BOTH with and without trailing slash
app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const errorDesc =
    typeof req.query['error_description'] === 'string'
      ? req.query['error_description']
      : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, errorDesc || error || 'Yaroqsiz OAuth state'));
    return;
  }

  try {
    const tokenResp = await fetch(GITHUB_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: process.env['GITHUB_CLIENT_ID']?.trim() || '',
        client_secret: process.env['GITHUB_CLIENT_SECRET']?.trim() || '',
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSessionToken(sessionId, tokenData.access_token);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('GitHub OAuth callback error:', err);
    // Avoid 502/503/504: Nginx proxy intercepts them with warmup.html.
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'GitHub tokenini olishda xatolik yuz berdi'));
  }
});

app.get('/api/auth/status', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  res.json({ connected: Boolean(getSessionToken(sid)) });
});

app.post('/api/auth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSessionToken(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

// 3. Authenticated GitHub workspace data proxy
app.get('/api/github/dashboard', async (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = getSessionToken(sid);
  if (!token) {
    res.status(401).json({ error: 'GitHub akkaunt ulanmagan' });
    return;
  }

  try {
    const headers = githubHeaders(token);
    const [userResp, reposResp, starredResp] = await Promise.all([
      fetch(`${GITHUB_API_BASE}/user`, { headers }),
      fetch(
        `${GITHUB_API_BASE}/user/repos?sort=updated&per_page=100&affiliation=owner,collaborator,organization_member`,
        { headers },
      ),
      fetch(`${GITHUB_API_BASE}/user/starred?per_page=50`, { headers }),
    ]);

    if (userResp.status === 401) {
      deleteSessionToken(sid);
      res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
      res.status(401).json({ error: 'Sessiya muddati tugagan. Qayta kiring.' });
      return;
    }

    if (!userResp.ok) {
      res.status(500).json({ error: 'GitHub profilini yuklashda xatolik' });
      return;
    }

    const user = (await userResp.json()) as {
      login: string;
      name: string | null;
      avatar_url: string;
      html_url: string;
      bio: string | null;
      company: string | null;
      location: string | null;
      blog: string | null;
      public_repos: number;
      total_private_repos?: number;
      owned_private_repos?: number;
      followers: number;
      following: number;
      created_at: string;
    };

    const repos = reposResp.ok ? ((await reposResp.json()) as unknown[]) : [];
    const starredRepos = starredResp.ok
      ? ((await starredResp.json()) as Array<{ id: number }>)
      : [];

    let events: unknown[] = [];
    if (user.login && SAFE_GITHUB_SEGMENT.test(user.login)) {
      const eventsResp = await fetch(
        `${GITHUB_API_BASE}/users/${encodeURIComponent(user.login)}/events?per_page=25`,
        { headers },
      );
      if (eventsResp.ok) {
        events = (await eventsResp.json()) as unknown[];
      }
    }

    res.json({
      user,
      repos,
      starredRepos,
      starredIds: starredRepos.map((r) => r.id),
      events,
    });
  } catch (err) {
    console.error('GitHub dashboard fetch error:', err);
    res.status(500).json({ error: 'GitHub ma’lumotlarini olishda xatolik yuz berdi' });
  }
});

// Interactive star / unstar mutation with Origin CSRF verification
app.post('/api/github/star', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }

  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = getSessionToken(sid);
  if (!token) {
    res.status(401).json({ error: 'GitHub akkaunt ulanmagan' });
    return;
  }

  const body = req.body as { owner?: unknown; repo?: unknown; starred?: unknown };
  const owner = typeof body.owner === 'string' ? body.owner.trim() : '';
  const repo = typeof body.repo === 'string' ? body.repo.trim() : '';
  const starred = typeof body.starred === 'boolean' ? body.starred : null;

  if (
    !owner ||
    !repo ||
    starred === null ||
    !SAFE_GITHUB_SEGMENT.test(owner) ||
    !SAFE_GITHUB_SEGMENT.test(repo)
  ) {
    res.status(400).json({ error: 'Yaroqsiz repozitoriy parametrlari' });
    return;
  }

  try {
    const targetUrl = `${GITHUB_API_BASE}/user/starred/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    const ghResp = await fetch(targetUrl, {
      method: starred ? 'PUT' : 'DELETE',
      headers: {
        ...githubHeaders(token),
        'Content-Length': '0',
      },
    });

    if (!ghResp.ok && ghResp.status !== 204 && ghResp.status !== 304) {
      res.status(ghResp.status === 401 ? 401 : 400).json({
        error: 'Yulduzcha holatini o‘zgartirib bo‘lmadi (repo scope kerak bo‘lishi mumkin)',
      });
      return;
    }

    res.json({ ok: true, starred });
  } catch (err) {
    console.error('GitHub star toggle error:', err);
    res.status(500).json({ error: 'Server xatoligi' });
  }
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
