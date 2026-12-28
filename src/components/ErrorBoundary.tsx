import React from 'react';
import { RotateCcw } from 'lucide-react';
import { translations } from '../i18n/translations';
import type { Language } from '../types';

interface Props {
  language: Language;
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('MAXORA AI ErrorBoundary caught error:', error.message);
  }

  render() {
    if (this.state.hasError) {
      const t = translations[this.props.language];
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#050810] px-6 text-slate-100">
          <div className="w-full max-w-md rounded-2xl border border-slate-800/80 bg-[#0b1120] p-8 text-center">
            <h1 className="font-[family-name:var(--font-display)] text-xl font-semibold text-white">
              {t.errorBoundaryTitle}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              {t.errorBoundaryDescription}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-500 whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {t.reloadPage}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
