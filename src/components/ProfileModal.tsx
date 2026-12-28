import { useEffect, useState } from 'react';
import { AlertCircle, Check, Loader2, LogOut, X } from 'lucide-react';
import type { TranslationSet } from '../i18n/translations';
import type { Language, UserProfileRecord } from '../types';

interface ProfileModalProps {
  open: boolean;
  profile: UserProfileRecord | null;
  language: Language;
  conversationCount: number;
  t: TranslationSet;
  onClose: () => void;
  onSaveProfile: (updates: { displayName: string; preferredLanguage: Language }) => Promise<void>;
  onSignOut: () => Promise<void>;
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.trim() || 'M';
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function ProfileModal({
  open,
  profile,
  language,
  conversationCount,
  t,
  onClose,
  onSaveProfile,
  onSignOut,
}: ProfileModalProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [selectedLang, setSelectedLang] = useState<Language>(language);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (open && profile) {
      setDisplayName(profile.displayName);
      setSelectedLang(language);
      setAvatarFailed(false);
      setFeedback(null);
    }
  }, [open, profile, language]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !signingOut) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, signingOut, onClose]);

  if (!open || !profile) return null;

  const formattedDate = new Intl.DateTimeFormat(language === 'uz' ? 'uz-UZ' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(profile.createdAtMs));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = displayName.trim();
    if (!trimmed) return;
    setSaving(true);
    setFeedback(null);
    try {
      await onSaveProfile({ displayName: trimmed, preferredLanguage: selectedLang });
      setFeedback({ type: 'success', text: t.profileSaved });
    } catch {
      setFeedback({ type: 'error', text: t.profileSaveError });
    } finally {
      setSaving(false);
    }
  };

  const handleSignOutClick = async () => {
    setSigningOut(true);
    try {
      await onSignOut();
      onClose();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={() => !saving && !signingOut && onClose()}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0b1120] p-6 shadow-2xl animate-message-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
          <h2
            id="profile-modal-title"
            className="font-[family-name:var(--font-display)] text-lg font-semibold text-white"
          >
            {t.profileTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving || signingOut}
            aria-label={t.cancel}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 flex items-center gap-4">
          {profile.photoURL && !avatarFailed ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-14 w-14 shrink-0 rounded-full border border-slate-700 object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-blue-500/30 bg-gradient-to-br from-blue-600/30 to-violet-600/30 font-[family-name:var(--font-display)] text-lg font-semibold text-blue-100">
              {getInitials(profile.displayName, profile.email)}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-white">{profile.displayName}</p>
            <p className="truncate text-sm text-slate-400">{profile.email}</p>
            <p className="mt-1 flex items-center gap-2 text-xs text-slate-500 tabular-nums">
              <span>
                {t.memberSinceLabel}: {formattedDate}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t.savedChatsLabel}: {conversationCount}
              </span>
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="profile-display-name" className="block text-xs font-medium text-slate-300">
              {t.displayNameLabel}
            </label>
            <input
              id="profile-display-name"
              type="text"
              maxLength={80}
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={t.displayNamePlaceholder}
              className="mt-1.5 w-full rounded-xl border border-slate-700/80 bg-[#050810] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 transition-colors focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">{t.emailLabel}</label>
            <p className="mt-1.5 rounded-xl border border-slate-800/80 bg-[#050810]/60 px-3.5 py-2.5 text-sm text-slate-400">
              {profile.email || '—'}
            </p>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-300">{t.languageLabel}</span>
            <div className="mt-1.5 inline-flex rounded-lg border border-slate-800 bg-[#050810] p-1">
              <button
                type="button"
                onClick={() => setSelectedLang('uz')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedLang === 'uz'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                O‘zbek
              </button>
              <button
                type="button"
                onClick={() => setSelectedLang('en')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedLang === 'en'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {feedback && (
            <div
              role="status"
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                feedback.type === 'success'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-red-500/30 bg-red-500/10 text-red-300'
              }`}
            >
              {feedback.type === 'success' ? (
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-5">
            <button
              type="button"
              onClick={handleSignOutClick}
              disabled={signingOut || saving}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {signingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-4 w-4" aria-hidden="true" />
              )}
              {t.signOut}
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={saving || signingOut}
                className="rounded-lg border border-slate-700/80 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={saving || !displayName.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {saving ? t.saving : t.save}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
