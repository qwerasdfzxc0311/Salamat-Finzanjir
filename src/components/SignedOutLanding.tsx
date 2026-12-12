import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FolderGit2,
  GitBranch,
  KeyRound,
  Lock,
  Moon,
  ShieldCheck,
  Star,
  Sun,
} from 'lucide-react';
import type { AuthConfig } from '../types/github';
import { ConnectButton } from './ConnectButton';

interface SignedOutLandingProps {
  config: AuthConfig | null;
  onConnected: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

const PREVIEW_ROWS = [
  {
    name: 'uzbek-nlp-toolkit',
    lang: 'TypeScript',
    visibility: 'Ochiq',
    stars: 142,
    forks: 19,
    updated: '2 soat oldin',
  },
  {
    name: 'payment-gateway-sdk',
    lang: 'Go',
    visibility: 'Yopiq',
    stars: 38,
    forks: 6,
    updated: 'Kecha',
  },
  {
    name: 'studio-design-tokens',
    lang: 'CSS',
    visibility: 'Ochiq',
    stars: 84,
    forks: 11,
    updated: '3 kun oldin',
  },
  {
    name: 'analytics-worker-cron',
    lang: 'Rust',
    visibility: 'Yopiq',
    stars: 27,
    forks: 3,
    updated: '1 hafta oldin',
  },
];

export function SignedOutLanding({
  config,
  onConnected,
  theme,
  onToggleTheme,
}: SignedOutLandingProps) {
  const [copied, setCopied] = useState(false);

  const originCallbackUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/auth/callback`
      : config?.callbackUrl || '/auth/callback';

  const handleCopyCallback = async () => {
    try {
      await navigator.clipboard.writeText(originCallbackUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API fallback ignored if denied
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Three-zone Top Bar Contract */}
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0"
          >
            GitHub Studio
          </a>

          <nav
            aria-label="Asosiy navigatsiya"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a
              href="#imkoniyatlar"
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Imkoniyatlar
            </a>
            <a
              href="#sozlash"
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              OAuth sozlash
            </a>
            <a
              href="#xavfsizlik"
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Xavfsizlik
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <ConnectButton onConnected={onConnected} label="Kirish" size="sm" />
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-7xl px-6">
        {/* Hero Split */}
        <section className="grid grid-cols-1 items-stretch gap-12 py-16 lg:grid-cols-12 lg:py-20">
          <div className="flex flex-col justify-between gap-8 lg:col-span-6">
            <div className="space-y-6">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                GitHub OAuth 2.0 · Ishchi muhit · Real vaqt ma’lumotlari
              </p>

              <h1
                className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                GitHub akkauntingizga xavfsiz kiring va loyihalarni boshqaring
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                Shaxsiy va ochiq repozitoriyalaringiz, yulduzlangan loyihalar hamda
                so‘nggi commit faoliyatini bitta tartibli boshqaruv oynasida kuzating.
              </p>

              <div className="flex flex-wrap items-start gap-4 pt-2">
                <ConnectButton onConnected={onConnected} label="GitHub orqali kirish" />

                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label="Mavzuni almashtirish"
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {theme === 'dark' ? (
                    <Sun className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Moon className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{theme === 'dark' ? 'Yorug‘ rejim' : 'Qorong‘i rejim'}</span>
                </button>
              </div>
            </div>

            {/* Inline Callback & Setup Status */}
            <div className="border-t border-slate-200 pt-6 dark:border-slate-800">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    OAuth Callback URL manzili
                  </p>
                  <p className="font-mono text-xs text-slate-500 dark:text-slate-400 break-all">
                    {originCallbackUrl}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCallback}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      <span>Nusxa olindi</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Nusxa olish</span>
                    </>
                  )}
                </button>
              </div>

              {config && !config.configured && (
                <p className="mt-3 text-xs text-amber-700 dark:text-amber-400">
                  Eslatma: Tizim to‘liq ishlashi uchun{' '}
                  <span className="font-mono font-medium">GITHUB_CLIENT_ID</span> va{' '}
                  <span className="font-mono font-medium">GITHUB_CLIENT_SECRET</span>{' '}
                  kalitlarini Sozlamalar &gt; Secrets bo‘limiga qo‘shing.
                </p>
              )}
            </div>
          </div>

          {/* Right Column: High-Craft Workspace Table Preview */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-slate-900/60 lg:col-span-6">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Ishchi oyna ko‘rinishi
                  </p>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Repozitoriyalar jadvali
                  </h2>
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  4 ta namuna
                </span>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {PREVIEW_ROWS.map((row) => (
                  <div
                    key={row.name}
                    className="flex items-center justify-between gap-4 py-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <FolderGit2
                          className="h-4 w-4 shrink-0 text-slate-400"
                          aria-hidden="true"
                        />
                        <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {row.name}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{row.lang}</span>
                        <span aria-hidden="true">·</span>
                        <span>{row.visibility}</span>
                        <span aria-hidden="true">·</span>
                        <span>{row.updated}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {row.stars}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <GitBranch
                          className="h-3.5 w-3.5 text-slate-400"
                          aria-hidden="true"
                        />
                        {row.forks}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-3 divide-x divide-slate-200 border-t border-slate-200 pt-4 dark:divide-slate-800 dark:border-slate-800">
              <div className="pr-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Token saqlash</p>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  Faqat serverda
                </p>
              </div>
              <div className="px-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Cookie himoyasi</p>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  HttpOnly · Secure
                </p>
              </div>
              <div className="pl-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Kirish usuli</p>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  OAuth 2.0 Popup
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section
          id="imkoniyatlar"
          className="border-t border-slate-200 py-14 dark:border-slate-800"
        >
          <div className="mb-8 max-w-2xl space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              Tizimga kirgandan so‘ng nimalar ochiladi
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              GitHub REST API orqali profilingizdagi barcha ma’lumotlar jonli tarzda yuklanadi.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="space-y-2.5 border-t border-slate-200 pt-5 dark:border-slate-800">
              <FolderGit2 className="h-5 w-5 text-slate-700 dark:text-slate-300" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Repozitoriyalar boshqaruvi
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Ochiq va yopiq loyihalarni dasturlash tili, yangilanish vaqti yoki yulduzlar
                soni bo‘yicha tezkor qidiring va saralang.
              </p>
            </div>

            <div className="space-y-2.5 border-t border-slate-200 pt-5 dark:border-slate-800">
              <Star className="h-5 w-5 text-slate-700 dark:text-slate-300" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Yulduzlangan loyihalar
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Saqlangan loyihalaringiz ro‘yxatini ko‘ring hamda istalgan repozitoriyga
                bevosita ishchi oynadan yulduzcha qo‘ying yoki olib tashlang.
              </p>
            </div>

            <div className="space-y-2.5 border-t border-slate-200 pt-5 dark:border-slate-800">
              <GitBranch className="h-5 w-5 text-slate-700 dark:text-slate-300" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                So‘nggi faoliyat tarixi
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Push, Pull Request, yangi branch yaratish va Issue harakatlarini aniq vaqt
                ko‘rsatkichlari bilan kuzatib boring.
              </p>
            </div>
          </div>
        </section>

        {/* Setup Guide & Security */}
        <section
          id="sozlash"
          className="grid grid-cols-1 gap-10 border-t border-slate-200 py-14 lg:grid-cols-12 dark:border-slate-800"
        >
          <div className="space-y-4 lg:col-span-7">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              GitHub OAuth ilovasini ulash tartibi
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Shaxsiy yoki jamoaviy GitHub OAuth ilovangizni yaratish uchun quyidagi 3
              qadamni bajaring:
            </p>

            <ol className="space-y-4 pt-2 text-sm text-slate-700 dark:text-slate-300">
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-slate-500 pt-0.5 tabular-nums">
                  01.
                </span>
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    GitHub Developer Settings sahifasini oching:
                  </span>{' '}
                  <a
                    href="https://github.com/settings/developers"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    <span>github.com/settings/developers</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>{' '}
                  orqali yangi OAuth App yarating.
                </div>
              </li>

              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-slate-500 pt-0.5 tabular-nums">
                  02.
                </span>
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Authorization callback URL maydonini to‘ldiring:
                  </span>{' '}
                  Yuqoridagi{' '}
                  <span className="font-mono text-xs text-slate-900 dark:text-slate-100">
                    {originCallbackUrl}
                  </span>{' '}
                  manzilini kiriting.
                </div>
              </li>

              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-slate-500 pt-0.5 tabular-nums">
                  03.
                </span>
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Kalitlarni Secrets bo‘limiga saqlang:
                  </span>{' '}
                  Olingan <span className="font-mono text-xs">GITHUB_CLIENT_ID</span> va{' '}
                  <span className="font-mono text-xs">GITHUB_CLIENT_SECRET</span>{' '}
                  qiymatlarini qo‘shing va &ldquo;GitHub orqali kirish&rdquo; tugmasini
                  bosing.
                </div>
              </li>
            </ol>
          </div>

          <div
            id="xavfsizlik"
            className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/60"
          >
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-slate-800 dark:text-slate-200" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Himoyalangan sessiya arxitekturasi
              </h3>
            </div>

            <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
              <div className="flex items-start gap-2.5">
                <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                <p>
                  <span className="font-medium text-slate-900 dark:text-white">
                    Serverda token almashinuvi:
                  </span>{' '}
                  Client Secret va GitHub Access Token hech qachon brauzerga uzatilmaydi.
                </p>
              </div>

              <div className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                <p>
                  <span className="font-medium text-slate-900 dark:text-white">
                    CSRF va Origin tekshiruvi:
                  </span>{' '}
                  Har bir OAuth so‘rovi bir martalik kriptografik state va qat’iy
                  same-origin tekshiruvi bilan himoyalangan.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 py-8 dark:border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-6 text-xs text-slate-500 sm:flex-row sm:items-center dark:text-slate-400">
          <span>GitHub Studio · OAuth 2.0 Ishchi Oynasi</span>
          <span>Barcha API so‘rovlari xavfsiz server proksi orqali bajariladi</span>
        </div>
      </footer>
    </div>
  );
}
