import { useEffect, useRef, useState } from 'react';
import {
  Check,
  LogIn,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import type { TranslationSet } from '../i18n/translations';
import type { ConversationSummary, UserProfileRecord } from '../types';

interface SidebarProps {
  open: boolean;
  isSignedIn: boolean;
  profile: UserProfileRecord | null;
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  loadingHistory: boolean;
  historyError: string | null;
  t: TranslationSet;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onSelectConversation: (conversationId: string) => void;
  onRenameConversation: (conversationId: string, newTitle: string) => Promise<void>;
  onRequestDelete: (conversation: ConversationSummary) => void;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.trim() || 'M';
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function Sidebar({
  open,
  isSignedIn,
  profile,
  conversations,
  activeConversationId,
  loadingHistory,
  historyError,
  t,
  onCloseMobile,
  onNewChat,
  onSelectConversation,
  onRenameConversation,
  onRequestDelete,
  onOpenAuth,
  onOpenProfile,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [savingRename, setSavingRename] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const editInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [profile?.photoURL]);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const filteredConversations = searchQuery.trim()
    ? conversations.filter((c) =>
        c.title.toLowerCase().includes(searchQuery.trim().toLowerCase()),
      )
    : conversations;

  const beginRename = (conv: ConversationSummary) => {
    setEditingId(conv.id);
    setEditValue(conv.title);
  };

  const cancelRename = () => {
    setEditingId(null);
    setEditValue('');
  };

  const commitRename = async (conversationId: string) => {
    const trimmed = editValue.trim();
    if (!trimmed) {
      cancelRename();
      return;
    }
    setSavingRename(true);
    try {
      await onRenameConversation(conversationId, trimmed);
      setEditingId(null);
      setEditValue('');
    } finally {
      setSavingRename(false);
    }
  };

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/65 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[276px] shrink-0 flex-col border-r border-slate-800/80 bg-[#0b1120] transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label={t.recentChats}
      >
        {/* Top brand bar */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-800/70 px-4">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="rounded-lg py-1 focus-visible:outline-2 focus-visible:outline-blue-500"
          >
            <BrandLogo compact />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={t.closeMenu}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* New chat button */}
        <div className="shrink-0 p-3">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.newChat}</span>
          </button>

          {isSignedIn && conversations.length > 0 && (
            <div className="relative mt-3">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchChats}
                aria-label={t.searchChats}
                className="w-full rounded-lg border border-slate-800/90 bg-[#050810] py-2 pl-9 pr-3 text-xs text-slate-200 placeholder-slate-500 transition-colors focus:border-blue-500/70 focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Conversation history list */}
        <div className="flex-1 overflow-y-auto px-3 pb-3">
          {!isSignedIn ? (
            <div className="mt-2 rounded-xl border border-slate-800/80 bg-[#070b14] p-4">
              <p className="text-xs font-semibold text-slate-200">{t.guestModeTitle}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{t.guestModeHint}</p>
              <button
                type="button"
                onClick={() => {
                  onOpenAuth();
                  onCloseMobile();
                }}
                className="mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700/80 bg-slate-800/60 px-3 py-2 text-xs font-medium text-slate-100 transition-colors hover:border-blue-500/50 hover:bg-slate-800 whitespace-nowrap"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.signIn}</span>
              </button>
            </div>
          ) : (
            <>
              <div className="px-2 py-2 text-xs font-medium text-slate-500">{t.recentChats}</div>

              {historyError && (
                <p className="mx-1 mb-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {historyError}
                </p>
              )}

              {loadingHistory ? (
                <div className="space-y-2 px-1" aria-hidden="true">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="h-10 rounded-lg bg-slate-800/50" />
                  ))}
                </div>
              ) : filteredConversations.length === 0 ? (
                <p className="px-2 py-6 text-center text-xs text-slate-500">
                  {searchQuery.trim() ? t.noSearchResults : t.noConversations}
                </p>
              ) : (
                <ul className="space-y-1">
                  {filteredConversations.map((conv) => {
                    const isActive = conv.id === activeConversationId;
                    const isEditing = conv.id === editingId;

                    if (isEditing) {
                      return (
                        <li
                          key={conv.id}
                          className="rounded-lg border border-blue-500/50 bg-[#050810] p-1.5"
                        >
                          <div className="flex items-center gap-1">
                            <input
                              ref={editInputRef}
                              type="text"
                              value={editValue}
                              maxLength={120}
                              aria-label={t.renameTitleLabel}
                              placeholder={t.renamePlaceholder}
                              disabled={savingRename}
                              onChange={(e) => setEditValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void commitRename(conv.id);
                                } else if (e.key === 'Escape') {
                                  cancelRename();
                                }
                              }}
                              className="min-w-0 flex-1 rounded bg-transparent px-2 py-1 text-xs text-white focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => void commitRename(conv.id)}
                              disabled={savingRename}
                              aria-label={t.save}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-emerald-400 hover:bg-slate-800 disabled:opacity-50"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={cancelRename}
                              disabled={savingRename}
                              aria-label={t.cancel}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      );
                    }

                    return (
                      <li
                        key={conv.id}
                        className={`group flex items-center gap-1 rounded-lg px-2.5 py-2 transition-colors ${
                          isActive
                            ? 'bg-blue-600/15 text-white ring-1 ring-inset ring-blue-500/30'
                            : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectConversation(conv.id);
                            onCloseMobile();
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <MessageSquare
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isActive ? 'text-blue-400' : 'text-slate-500'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate text-[13px] font-medium">{conv.title}</span>
                        </button>

                        <div
                          className={`flex shrink-0 items-center gap-0.5 transition-opacity ${
                            isActive
                              ? 'opacity-100'
                              : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              beginRename(conv);
                            }}
                            aria-label={t.rename}
                            title={t.rename}
                            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-700/70 hover:text-white"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRequestDelete(conv);
                            }}
                            aria-label={t.delete}
                            title={t.delete}
                            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-500/15 hover:text-red-300"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>

        {/* Account footer */}
        <div className="shrink-0 border-t border-slate-800/70 p-3">
          {isSignedIn && profile ? (
            <button
              type="button"
              onClick={() => {
                onOpenProfile();
                onCloseMobile();
              }}
              className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-slate-800/70"
            >
              {profile.photoURL && !avatarFailed ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-8 w-8 shrink-0 rounded-full border border-slate-700 object-cover"
                />
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-blue-500/30 bg-gradient-to-br from-blue-600/30 to-violet-600/30 text-xs font-semibold text-blue-100">
                  {getInitials(profile.displayName, profile.email)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-100">
                  {profile.displayName}
                </p>
                <p className="truncate text-xs text-slate-500">{profile.email}</p>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onOpenAuth();
                onCloseMobile();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-800 bg-[#070b14] px-3 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-700 hover:bg-slate-800/70 whitespace-nowrap"
            >
              <LogIn className="h-4 w-4 text-blue-400" aria-hidden="true" />
              <span>{t.signIn}</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
