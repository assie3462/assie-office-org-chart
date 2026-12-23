import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { txFor, type UiLanguage } from '../i18n';

// This boundary sits outside LanguageProvider (it wraps AppShell), so useTx()
// cannot see the selected language. Read the persisted setting App uses;
// fall back to Japanese on any storage error so the fallback UI never breaks.
function persistedLanguage(): UiLanguage {
  try {
    return localStorage.getItem('assie_ui_language') === 'en' ? 'en' : 'ja';
  } catch {
    return 'ja';
  }
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || '予期しないエラーが発生しました。',
    };
  }

  render() {
    if (this.state.hasError) {
      const tx = (ja: string) => txFor(persistedLanguage(), ja);
      // Raw error messages are data and stay as-is; only our own fixed
      // wording (default message / database template) is translated.
      let friendly = this.state.message === '予期しないエラーが発生しました。'
        ? tx(this.state.message)
        : this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && parsed.error && parsed.operationType) {
          friendly = tx(`データベース操作（${parsed.operationType}）で権限または接続エラーが発生しました: ${parsed.error}`);
        }
      } catch {
        // plain text error
      }

      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-3 text-rose-700">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-lg font-bold font-display">{tx('エラーが発生しました')}</h2>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed break-words">{friendly}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:border-emerald-500 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              {tx('画面を再読み込み')}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
