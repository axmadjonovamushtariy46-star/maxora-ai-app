import { useEffect, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { BrandLogo } from './BrandLogo';
import type { TranslationSet } from '../i18n/translations';

interface AuthModalProps {
  open: boolean;
  t: TranslationSet;
  onClose: () => void;
  onSignedIn?: () => void;
}

function mapAuthError(error: unknown, t: TranslationSet): string {
  const code = (error as { code?: string })?.code || '';
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return t.authErrorPopupClosed;
    case 'auth/popup-blocked':
      return t.authErrorPopupBlocked;
    case 'auth/network-request-failed':
      return t.authErrorNetwork;
    case 'auth/unauthorized-domain':
      return t.authErrorUnauthorizedDomain;
    default:
      return t.authErrorGeneric;
  }
}

export function AuthModal({ open, t, onClose, onSignedIn }: AuthModalProps) {
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setErrorMsg(null);
      setBusy(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
      onSignedIn?.();
      onClose();
    } catch (error) {
      setErrorMsg(mapAuthError(error, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={() => !busy && onClose()}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0b1120] p-7 shadow-2xl animate-message-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <BrandLogo compact />
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label={t.cancel}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <h2
          id="auth-modal-title"
          className="mt-6 font-[family-name:var(--font-display)] text-2xl font-semibold text-white text-balance"
        >
          {t.authModalTitle}
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
          {t.authModalSubtitle}
        </p>

        {errorMsg && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-3 text-sm text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={busy}
          className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin text-slate-700" aria-hidden="true" />
          ) : (
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.57-5.15 3.57-8.81Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3a7.2 7.2 0 0 1-10.72-3.78H1.36v3.09A12 12 0 0 0 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.36 14.31a7.17 7.17 0 0 1 0-4.62V6.6H1.36a12 12 0 0 0 0 10.8l4-3.09Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44A11.95 11.95 0 0 0 12 0 12 12 0 0 0 1.36 6.6l4 3.09A7.16 7.16 0 0 1 12 4.77Z"
              />
            </svg>
          )}
          <span className="whitespace-nowrap">{busy ? t.signingIn : t.continueWithGoogle}</span>
        </button>

        <p className="mt-5 text-xs leading-relaxed text-slate-500">{t.authPrivacyNote}</p>
      </div>
    </div>
  );
}
