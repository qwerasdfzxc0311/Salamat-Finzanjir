import { useEffect, useRef, useState } from 'react';
import { Github, Loader2 } from 'lucide-react';
import { isTrustedOAuthOrigin } from '../lib/oauthOrigin';

interface ConnectButtonProps {
  onConnected: () => void;
  label?: string;
  size?: 'sm' | 'md';
  disabled?: boolean;
}

export function ConnectButton({
  onConnected,
  label = 'GitHub orqali kirish',
  size = 'md',
  disabled = false,
}: ConnectButtonProps) {
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(null);
        onConnected();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(
          typeof event.data.error === 'string' && event.data.error
            ? event.data.error
            : 'GitHub bilan ulanishda xatolik yuz berdi.',
        );
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onConnected]);

  const handleConnect = async () => {
    setError(null);
    setConnecting(true);

    try {
      const response = await fetch('/api/auth/url', { credentials: 'include' });
      const data = (await response.json()) as { url?: string; error?: string };

      if (!response.ok || !data.url) {
        throw new Error(data.error || 'Avtorizatsiya havolasini olib bo‘lmadi.');
      }

      const popup = window.open(data.url, 'oauth_popup', 'width=620,height=720');
      if (!popup) {
        setConnecting(false);
        setError('Brauzeringizda qalqib chiquvchi oynalarga (popup) ruxsat bering.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        try {
          const statusRes = await fetch('/api/auth/status', { credentials: 'include' });
          if (statusRes.ok) {
            const { connected } = (await statusRes.json()) as { connected: boolean };
            if (connected) {
              onConnected();
            }
          }
        } catch {
          // Ignore transient network check after manual popup close
        }
      }, 500);
    } catch (err) {
      setConnecting(false);
      setError(err instanceof Error ? err.message : 'Ulanish xatoligi');
    }
  };

  const sizeClasses =
    size === 'sm'
      ? 'h-10 px-4 text-xs'
      : 'h-11 px-5 text-sm';

  return (
    <div className="inline-flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={handleConnect}
        disabled={connecting || disabled}
        className={`inline-flex items-center justify-center gap-2.5 rounded-lg bg-slate-900 font-semibold text-white transition-colors duration-150 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 whitespace-nowrap shrink-0 cursor-pointer ${sizeClasses}`}
      >
        {connecting ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Github className="h-4 w-4" aria-hidden="true" />
        )}
        <span>{connecting ? 'Ulanmoqda...' : label}</span>
      </button>

      {error && (
        <p
          role="alert"
          className="max-w-md text-xs font-medium text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      )}
    </div>
  );
}
