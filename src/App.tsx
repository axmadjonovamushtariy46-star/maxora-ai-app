import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { ChatWorkspace } from './components/ChatWorkspace';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProfileModal } from './components/ProfileModal';
import { Sidebar } from './components/Sidebar';
import { translations } from './i18n/translations';
import { checkServerHealth, ChatApiError, sendChatStream } from './lib/chatService';
import { auth } from './lib/firebase';
import {
  appendTurnToConversation,
  createConversationWithTurn,
  deleteConversation,
  deriveConversationTitle,
  ensureUserProfile,
  generateRecordId,
  listConversations,
  loadConversationMessages,
  renameConversation,
  updateUserProfile,
} from './lib/firestoreStore';
import type {
  ApiErrorCode,
  ChatMessage,
  ConversationSummary,
  Language,
  UserProfileRecord,
} from './types';

const LANG_STORAGE_KEY = 'maxora_ai_language';

function readInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'uz') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'uz';
}

export default function App() {
  const [language, setLanguage] = useState<Language>(readInitialLanguage);
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);

  const [aiConfigured, setAiConfigured] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ConversationSummary | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const activeAbortRef = useRef<AbortController | null>(null);
  const languageRef = useRef<Language>(language);
  const t = translations[language];

  useEffect(() => {
    languageRef.current = language;
    document.documentElement.lang = language;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // Ignore storage access errors
    }
  }, [language]);

  // Check backend health once on boot (does not expose API keys)
  useEffect(() => {
    let active = true;
    void checkServerHealth().then((health) => {
      if (active) {
        setAiConfigured(health.aiConfigured);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setHistoryError(null);
      setSaveError(null);

      if (!user) {
        setProfile(null);
        setConversations([]);
        setActiveConversationId(null);
        setMessages([]);
        setLoadingHistory(false);
        setAuthReady(true);
        return;
      }

      setAuthReady(true);
      setLoadingHistory(true);
      try {
        const userProfile = await ensureUserProfile(user, languageRef.current);
        setProfile(userProfile);
        setLanguage(userProfile.preferredLanguage);
        const items = await listConversations(user.uid);
        setConversations(items);
      } catch {
        setHistoryError(translations[languageRef.current].historyLoadError);
      } finally {
        setLoadingHistory(false);
      }
    });

    return unsubscribe;
  }, []);

  // Cancel any active stream when unmounting
  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
    };
  }, []);

  const handleLanguageChange = useCallback(
    (nextLang: Language) => {
      setLanguage(nextLang);
      if (currentUser && profile) {
        setProfile((prev) => (prev ? { ...prev, preferredLanguage: nextLang } : prev));
        void updateUserProfile(currentUser.uid, { preferredLanguage: nextLang }).catch(() => {
          // Non-fatal preference sync error
        });
      }
    },
    [currentUser, profile],
  );

  const handleNewChat = useCallback(() => {
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    setIsGenerating(false);
    setActiveConversationId(null);
    setMessages([]);
    setSaveError(null);
  }, []);

  const handleSelectConversation = useCallback(
    async (conversationId: string) => {
      if (!currentUser || conversationId === activeConversationId) return;
      activeAbortRef.current?.abort();
      activeAbortRef.current = null;
      setIsGenerating(false);
      setSaveError(null);
      setActiveConversationId(conversationId);
      setLoadingMessages(true);
      try {
        const loaded = await loadConversationMessages(currentUser.uid, conversationId);
        setMessages(loaded);
      } catch {
        setMessages([]);
        setSaveError(t.messagesLoadError);
      } finally {
        setLoadingMessages(false);
      }
    },
    [currentUser, activeConversationId, t.messagesLoadError],
  );

  const handleRenameConversation = useCallback(
    async (conversationId: string, newTitle: string) => {
      if (!currentUser) return;
      setHistoryError(null);
      try {
        const safeTitle = await renameConversation(currentUser.uid, conversationId, newTitle);
        setConversations((prev) =>
          prev
            .map((c) => (c.id === conversationId ? { ...c, title: safeTitle, updatedAtMs: Date.now() } : c))
            .sort((a, b) => b.updatedAtMs - a.updatedAtMs),
        );
      } catch {
        setHistoryError(t.historyRenameError);
        throw new Error('rename-failed');
      }
    },
    [currentUser, t.historyRenameError],
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!currentUser || !pendingDelete) return;
    setIsDeleting(true);
    setHistoryError(null);
    const targetId = pendingDelete.id;
    try {
      await deleteConversation(currentUser.uid, targetId);
      setConversations((prev) => prev.filter((c) => c.id !== targetId));
      if (activeConversationId === targetId) {
        setActiveConversationId(null);
        setMessages([]);
      }
      setPendingDelete(null);
    } catch {
      setHistoryError(t.historyDeleteError);
    } finally {
      setIsDeleting(false);
    }
  }, [currentUser, pendingDelete, activeConversationId, t.historyDeleteError]);

  const executeChatTurn = useCallback(
    async (
      promptText: string,
      priorHistory: ChatMessage[],
      existingUserMessage?: ChatMessage,
      replaceModelId?: string,
    ) => {
      const now = Date.now();
      const userMsg: ChatMessage = existingUserMessage ?? {
        id: generateRecordId('msg'),
        role: 'user',
        text: promptText,
        language,
        createdAtMs: now,
      };
      const modelId = replaceModelId ?? generateRecordId('msg');
      const placeholderModel: ChatMessage = {
        id: modelId,
        role: 'model',
        text: '',
        language,
        createdAtMs: now + 1,
        isStreaming: true,
      };

      setSaveError(null);
      setIsGenerating(true);

      if (existingUserMessage && replaceModelId) {
        setMessages((prev) => prev.map((m) => (m.id === replaceModelId ? placeholderModel : m)));
      } else {
        setMessages([...priorHistory, userMsg, placeholderModel]);
      }

      // Build clean context payload from prior valid turns + current user message
      const validPrior = priorHistory.filter((m) => !m.errorCode && m.text.trim().length > 0);
      const contextMessages = [
        ...validPrior.slice(-29).map((m) => ({
          role: m.role,
          text: m.text.slice(0, 8000),
        })),
        { role: 'user' as const, text: promptText },
      ];

      const controller = new AbortController();
      activeAbortRef.current = controller;
      const targetConversationId = activeConversationId;
      const userUid = currentUser?.uid ?? null;

      try {
        let streamedText = '';
        const finalText = await sendChatStream({
          messages: contextMessages,
          language,
          signal: controller.signal,
          onDelta: (chunk) => {
            streamedText += chunk;
            const snapshot = streamedText;
            setMessages((prev) =>
              prev.map((m) => (m.id === modelId ? { ...m, text: snapshot, isStreaming: true } : m)),
            );
          },
        });

        const completedModel: ChatMessage = {
          id: modelId,
          role: 'model',
          text: finalText,
          language,
          createdAtMs: Date.now(),
          isStreaming: false,
        };

        setMessages((prev) => prev.map((m) => (m.id === modelId ? completedModel : m)));

        // Persist turn strictly inside the signed-in user's isolated Firestore path
        if (userUid) {
          try {
            if (!targetConversationId) {
              const newConvId = generateRecordId('conv');
              const derivedTitle = deriveConversationTitle(promptText, language);
              await createConversationWithTurn({
                uid: userUid,
                conversationId: newConvId,
                title: derivedTitle,
                language,
                userMessage: userMsg,
                modelMessage: completedModel,
              });
              const nowMs = Date.now();
              setActiveConversationId(newConvId);
              setConversations((prev) => [
                {
                  id: newConvId,
                  ownerId: userUid,
                  title: derivedTitle,
                  language,
                  messageCount: 2,
                  createdAtMs: nowMs,
                  updatedAtMs: nowMs,
                },
                ...prev,
              ]);
            } else {
              const currentConv = conversations.find((c) => c.id === targetConversationId);
              await appendTurnToConversation({
                uid: userUid,
                conversationId: targetConversationId,
                currentMessageCount: currentConv?.messageCount ?? validPrior.length,
                userMessage: userMsg,
                modelMessage: completedModel,
              });
              const nowMs = Date.now();
              setConversations((prev) =>
                prev
                  .map((c) =>
                    c.id === targetConversationId
                      ? { ...c, messageCount: c.messageCount + 2, updatedAtMs: nowMs }
                      : c,
                  )
                  .sort((a, b) => b.updatedAtMs - a.updatedAtMs),
              );
            }
          } catch {
            setSaveError(translations[languageRef.current].historySaveError);
          }
        }
      } catch (error) {
        if ((error as { name?: string })?.name === 'AbortError') {
          setMessages((prev) =>
            prev
              .map((m) => (m.id === modelId ? { ...m, isStreaming: false } : m))
              .filter((m) => m.id !== modelId || m.text.trim().length > 0),
          );
          return;
        }

        const errorCode: ApiErrorCode =
          error instanceof ChatApiError ? error.code : 'UPSTREAM_ERROR';
        if (errorCode === 'API_KEY_MISSING') {
          setAiConfigured(false);
        }

        setMessages((prev) =>
          prev.map((m) =>
            m.id === modelId
              ? {
                  ...m,
                  isStreaming: false,
                  errorCode,
                  errorMessage: error instanceof Error ? error.message : 'Request failed.',
                  failedPrompt: promptText,
                }
              : m,
          ),
        );
      } finally {
        if (activeAbortRef.current === controller) {
          activeAbortRef.current = null;
        }
        setIsGenerating(false);
      }
    },
    [language, activeConversationId, currentUser, conversations],
  );

  const handleSendMessage = useCallback(
    (text: string) => {
      void executeChatTurn(text, messages);
    },
    [executeChatTurn, messages],
  );

  const handleRetryMessage = useCallback(
    (failedModelMessage: ChatMessage) => {
      if (!failedModelMessage.failedPrompt || isGenerating) return;
      const failIdx = messages.findIndex((m) => m.id === failedModelMessage.id);
      if (failIdx <= 0) {
        void executeChatTurn(failedModelMessage.failedPrompt, []);
        return;
      }
      const precedingUser = messages[failIdx - 1];
      const prior = messages.slice(0, failIdx - 1);
      if (precedingUser && precedingUser.role === 'user') {
        void executeChatTurn(
          failedModelMessage.failedPrompt,
          prior,
          precedingUser,
          failedModelMessage.id,
        );
      } else {
        void executeChatTurn(failedModelMessage.failedPrompt, messages.slice(0, failIdx));
      }
    },
    [executeChatTurn, isGenerating, messages],
  );

  const handleStopGeneration = useCallback(() => {
    activeAbortRef.current?.abort();
  }, []);

  const handleSaveProfile = useCallback(
    async (updates: { displayName: string; preferredLanguage: Language }) => {
      if (!currentUser) return;
      await updateUserProfile(currentUser.uid, updates);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              displayName: updates.displayName,
              preferredLanguage: updates.preferredLanguage,
              updatedAtMs: Date.now(),
            }
          : prev,
      );
      setLanguage(updates.preferredLanguage);
    },
    [currentUser],
  );

  const handleSignOut = useCallback(async () => {
    activeAbortRef.current?.abort();
    await signOut(auth);
  }, []);

  const activeConversation = conversations.find((c) => c.id === activeConversationId) ?? null;

  return (
    <ErrorBoundary language={language}>
      {!authReady ? (
        <div className="flex h-screen items-center justify-center bg-[#050810] text-slate-400">
          <div className="flex items-center gap-2.5 text-sm">
            <Loader2 className="h-4 w-4 animate-spin text-blue-400" aria-hidden="true" />
            <span>{t.loadingAccount}</span>
          </div>
        </div>
      ) : (
        <div className="flex h-dvh w-full overflow-hidden bg-[#050810] text-slate-100">
          <Sidebar
            open={sidebarOpen}
            isSignedIn={Boolean(currentUser)}
            profile={profile}
            conversations={conversations}
            activeConversationId={activeConversationId}
            loadingHistory={loadingHistory}
            historyError={historyError}
            t={t}
            onCloseMobile={() => setSidebarOpen(false)}
            onNewChat={handleNewChat}
            onSelectConversation={handleSelectConversation}
            onRenameConversation={handleRenameConversation}
            onRequestDelete={(conv) => setPendingDelete(conv)}
            onOpenAuth={() => setAuthModalOpen(true)}
            onOpenProfile={() => setProfileModalOpen(true)}
          />

          <ChatWorkspace
            messages={messages}
            activeTitle={activeConversation?.title ?? null}
            language={language}
            isGenerating={isGenerating}
            loadingMessages={loadingMessages}
            aiConfigured={aiConfigured}
            isSignedIn={Boolean(currentUser)}
            profile={profile}
            saveError={saveError}
            t={t}
            onOpenSidebar={() => setSidebarOpen(true)}
            onLanguageChange={handleLanguageChange}
            onSendMessage={handleSendMessage}
            onStopGeneration={handleStopGeneration}
            onRetryMessage={handleRetryMessage}
            onOpenAuth={() => setAuthModalOpen(true)}
            onOpenProfile={() => setProfileModalOpen(true)}
          />

          <AuthModal
            open={authModalOpen}
            t={t}
            onClose={() => setAuthModalOpen(false)}
          />

          <ProfileModal
            open={profileModalOpen}
            profile={profile}
            language={language}
            conversationCount={conversations.length}
            t={t}
            onClose={() => setProfileModalOpen(false)}
            onSaveProfile={handleSaveProfile}
            onSignOut={handleSignOut}
          />

          <ConfirmDialog
            open={Boolean(pendingDelete)}
            title={t.confirmDeleteTitle}
            description={t.confirmDeleteDescription}
            itemName={pendingDelete?.title}
            confirmLabel={t.confirmDeleteAction}
            cancelLabel={t.cancel}
            isBusy={isDeleting}
            onConfirm={() => void handleConfirmDelete()}
            onCancel={() => !isDeleting && setPendingDelete(null)}
          />
        </div>
      )}
    </ErrorBoundary>
  );
}
