import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Loader2,
  Menu,
  RotateCcw,
  Square,
  User,
} from 'lucide-react';
import { BrandLogo, BrandMark } from './BrandLogo';
import { MarkdownContent } from './MarkdownContent';
import type { TranslationSet } from '../i18n/translations';
import type { ChatMessage, Language, UserProfileRecord } from '../types';

const MAX_INPUT_CHARS = 8000;

interface ChatWorkspaceProps {
  messages: ChatMessage[];
  activeTitle: string | null;
  language: Language;
  isGenerating: boolean;
  loadingMessages: boolean;
  aiConfigured: boolean;
  isSignedIn: boolean;
  profile: UserProfileRecord | null;
  saveError: string | null;
  t: TranslationSet;
  onOpenSidebar: () => void;
  onLanguageChange: (lang: Language) => void;
  onSendMessage: (text: string) => void;
  onStopGeneration: () => void;
  onRetryMessage: (message: ChatMessage) => void;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
}

function MessageRow({
  message,
  t,
  onRetry,
}: {
  message: ChatMessage;
  t: TranslationSet;
  onRetry: (message: ChatMessage) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const content = message.text;
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  if (message.role === 'user') {
    return (
      <div className="flex justify-end animate-message-in">
        <div className="group max-w-[88%] sm:max-w-[78%]">
          <div className="rounded-2xl rounded-tr-sm border border-blue-500/20 bg-[#111c33] px-4 py-3 text-[15px] leading-relaxed text-slate-100 whitespace-pre-wrap break-words">
            {message.text}
          </div>
          <div className="mt-1 flex justify-end">
            <button
              type="button"
              onClick={handleCopy}
              aria-label={t.copyMessage}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-500 transition-colors hover:bg-slate-800/70 hover:text-slate-200 whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                  <span>{t.copied}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  <span>{t.copyMessage}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const hasError = Boolean(message.errorCode || message.errorMessage);
  const localizedError = message.errorCode
    ? t.errors[message.errorCode]
    : message.errorMessage || t.errors.UPSTREAM_ERROR;

  return (
    <div className="flex items-start gap-3 animate-message-in">
      <div className="mt-0.5 shrink-0">
        <BrandMark size={28} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1 text-xs font-semibold tracking-wide text-slate-400">
          {t.appName}
        </div>

        {message.text ? (
          <MarkdownContent
            content={message.text}
            t={t}
            isStreaming={Boolean(message.isStreaming)}
          />
        ) : message.isStreaming ? (
          <div className="flex items-center gap-2.5 py-2 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-blue-400" aria-hidden="true" />
            <span>{t.thinking}</span>
          </div>
        ) : null}

        {hasError && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-200"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="leading-relaxed">{localizedError}</p>
                {message.failedPrompt && (
                  <button
                    type="button"
                    onClick={() => onRetry(message)}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-red-400/30 bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-100 transition-colors hover:bg-red-500/25 whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.retry}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {message.text && !message.isStreaming && (
          <div className="mt-2 flex items-center gap-1">
            <button
              type="button"
              onClick={handleCopy}
              aria-label={t.copyMessage}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-slate-500 transition-colors hover:bg-slate-800/70 hover:text-slate-200 whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>{t.copied}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.copyMessage}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function ChatWorkspace({
  messages,
  activeTitle,
  language,
  isGenerating,
  loadingMessages,
  aiConfigured,
  isSignedIn,
  profile,
  saveError,
  t,
  onOpenSidebar,
  onLanguageChange,
  onSendMessage,
  onStopGeneration,
  onRetryMessage,
  onOpenAuth,
  onOpenProfile,
}: ChatWorkspaceProps) {
  const [draft, setDraft] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showJumpButton, setShowJumpButton] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomAnchorRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const stickToBottomRef = useRef(true);

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    bottomAnchorRef.current?.scrollIntoView({ behavior, block: 'end' });
  };

  useEffect(() => {
    if (stickToBottomRef.current) {
      scrollToBottom(isGenerating ? 'auto' : 'smooth');
    }
  }, [messages, isGenerating]);

  // Auto-resize multiline textarea up to 180px
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [draft]);

  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    const nearBottom = distanceFromBottom < 120;
    stickToBottomRef.current = nearBottom;
    setShowJumpButton(!nearBottom);
  };

  const submitDraft = (overrideText?: string) => {
    const textToSend = (overrideText ?? draft).trim();
    if (!textToSend || isGenerating) return;
    if (textToSend.length > MAX_INPUT_CHARS) {
      setValidationError(t.conversationLimitError);
      return;
    }
    setValidationError(null);
    if (!overrideText) {
      setDraft('');
    }
    stickToBottomRef.current = true;
    onSendMessage(textToSend);
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submitDraft();
    }
  };

  const isNearLimit = draft.length > MAX_INPUT_CHARS * 0.85;

  return (
    <div className="relative flex min-w-0 flex-1 flex-col bg-[#070b14]">
      {/* Subtle atmospheric top gradient (minimal, refined) */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.10),rgba(124,58,237,0.04)_45%,transparent_75%)]"
        aria-hidden="true"
      />

      {/* Single-row header */}
      <header className="relative z-10 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-800/70 bg-[#0b1120]/85 px-3 backdrop-blur-md sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label={t.openMenu}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="lg:hidden">
            <BrandLogo compact />
          </div>
          <span className="hidden truncate text-sm font-medium text-slate-200 lg:block">
            {activeTitle || t.appName}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {/* Visible language switcher */}
          <div
            role="group"
            aria-label={t.languageLabel}
            className="inline-flex items-center rounded-lg border border-slate-800 bg-[#050810] p-0.5"
          >
            <button
              type="button"
              onClick={() => onLanguageChange('uz')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                language === 'uz'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              O‘zbek
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                language === 'en'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              English
            </button>
          </div>

          {isSignedIn && profile ? (
            <button
              type="button"
              onClick={onOpenProfile}
              aria-label={t.profile}
              className="flex h-9 items-center gap-2 rounded-lg border border-slate-800 bg-[#050810] px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-700 hover:text-white whitespace-nowrap shrink-0"
            >
              <User className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
              <span className="hidden max-w-[110px] truncate sm:inline">{profile.displayName}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-lg border border-slate-700/80 bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-700/80 whitespace-nowrap shrink-0"
            >
              {t.signIn}
            </button>
          )}
        </div>
      </header>

      {/* Honest server configuration banner if GEMINI_API_KEY is missing */}
      {!aiConfigured && (
        <div
          role="alert"
          className="relative z-10 border-b border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-center text-xs font-medium text-amber-200"
        >
          {t.aiUnavailableBanner}
        </div>
      )}

      {saveError && (
        <div
          role="alert"
          className="relative z-10 border-b border-red-500/25 bg-red-500/10 px-4 py-2 text-center text-xs font-medium text-red-200"
        >
          {saveError}
        </div>
      )}

      {/* Main scrollable conversation area */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-6"
      >
        {loadingMessages ? (
          <div className="flex h-full items-center justify-center">
            <div className="flex items-center gap-2.5 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-blue-400" aria-hidden="true" />
              <span>{t.loadingMessages}</span>
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center py-10">
            <BrandMark size={48} />
            <h1 className="mt-6 text-center font-[family-name:var(--font-display)] text-[clamp(1.75rem,3.4vw,2.5rem)] font-semibold leading-tight text-white text-balance">
              {t.welcomeHeading}
            </h1>
            <p className="mt-3 max-w-xl text-center text-sm leading-relaxed text-slate-400 sm:text-[15px]">
              {t.welcomeSubheading}
            </p>

            <div className="mt-9 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
              {t.starterPrompts.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => submitDraft(item.prompt)}
                  disabled={isGenerating}
                  className="group rounded-xl border border-slate-800/90 bg-[#0b1120]/80 p-4 text-left transition-colors hover:border-blue-500/40 hover:bg-[#101829] disabled:opacity-60"
                >
                  <p className="text-sm font-semibold text-slate-100 group-hover:text-white">
                    {item.title}
                  </p>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-400">
                    {item.prompt}
                  </p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-6 py-6 sm:py-8">
            {messages.map((msg) => (
              <MessageRow key={msg.id} message={msg} t={t} onRetry={onRetryMessage} />
            ))}
            <div ref={bottomAnchorRef} className="h-2" />
          </div>
        )}
      </div>

      {/* Jump to bottom button */}
      {showJumpButton && messages.length > 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-36 z-20 flex justify-center">
          <button
            type="button"
            onClick={() => {
              stickToBottomRef.current = true;
              scrollToBottom('smooth');
            }}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-[#0b1120]/95 px-3.5 py-1.5 text-xs font-medium text-slate-200 shadow-lg backdrop-blur-md transition-colors hover:border-blue-500/50 hover:text-white whitespace-nowrap"
          >
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.jumpToBottom}</span>
          </button>
        </div>
      )}

      {/* Message composer */}
      <div className="relative z-10 shrink-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-6 sm:pb-5">
        <div className="mx-auto max-w-3xl">
          {validationError && (
            <p role="alert" className="mb-2 px-1 text-xs font-medium text-red-400">
              {validationError}
            </p>
          )}

          <div className="flex items-end gap-2 rounded-2xl border border-slate-800 bg-[#0b1120] p-2 transition-colors focus-within:border-blue-500/60">
            <textarea
              ref={textareaRef}
              rows={1}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (validationError) setValidationError(null);
              }}
              onKeyDown={handleKeyDown}
              placeholder={t.inputPlaceholder}
              aria-label={t.inputPlaceholder}
              className="max-h-[180px] min-h-[42px] flex-1 resize-none bg-transparent px-3 py-2.5 text-[15px] leading-relaxed text-white placeholder-slate-500 focus:outline-none"
            />

            {isGenerating ? (
              <button
                type="button"
                onClick={onStopGeneration}
                aria-label={t.stop}
                title={t.stop}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-white transition-colors hover:bg-slate-700"
              >
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => submitDraft()}
                disabled={!draft.trim()}
                aria-label={t.send}
                title={t.send}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ArrowUp className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="mt-2 flex items-center justify-between gap-4 px-1 text-[11px] text-slate-500">
            <span className="truncate">{t.disclaimer}</span>
            <span className="hidden shrink-0 items-center gap-2 sm:flex">
              {isNearLimit && (
                <span className="font-[family-name:var(--font-mono)] text-amber-400 tabular-nums">
                  {draft.length}/{MAX_INPUT_CHARS}
                </span>
              )}
              <span>{t.inputHint}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
