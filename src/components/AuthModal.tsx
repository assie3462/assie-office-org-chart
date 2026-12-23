import React, { useState } from 'react';
import { useTx } from '../i18n';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { X, Mail, Lock, User, LogIn, AlertCircle, CheckCircle2 } from 'lucide-react';
import { auth } from '../lib/firebase';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const tx = useTx();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const formatAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    switch (code) {
      case 'auth/operation-not-allowed':
        return 'Firebaseコンソールで「メール／パスワード」認証プロバイダがまだ有効化されていません。Googleログインをご利用いただくか、コンソールでメール認証を有効にしてください。';
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'メールアドレスまたはパスワードが正しくありません。';
      case 'auth/email-already-in-use':
        return 'このメールアドレスは既に登録されています。ログインをお試しください。';
      case 'auth/weak-password':
        return 'パスワードは6文字以上で入力してください。';
      case 'auth/popup-closed-by-user':
        return 'Googleログイン画面が閉じられました。';
      default:
        return err instanceof Error ? err.message : '認証中にエラーが発生しました。';
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setInfoMessage(null);
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      onClose();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('メールアドレスとパスワードを入力してください。');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 120) });
        }
        await sendEmailVerification(cred.user);
        setInfoMessage('確認メールを送信しました。メール内のリンクをクリックした後、画面を再読み込みしてください。');
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
        onClose();
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/65"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="relative w-full max-w-md max-h-[94dvh] flex flex-col bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 sm:px-5 bg-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 id="auth-modal-title" className="text-base sm:text-lg font-bold font-display leading-tight">
{tx("社内メンバー認証")}
</h2>
            <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5 leading-snug">
{tx("社内専用・初回は「閲覧者」で開始（招待コード制）")}
</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tx("認証モーダルを閉じる")}
            className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-lg bg-white/10 hover:border-emerald-500 text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto safe-pb">
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleLogin}
            className="w-full min-h-[44px] flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:border-emerald-500 text-slate-900 text-sm font-semibold transition-colors disabled:opacity-50"
          >
            <LogIn className="w-4 h-4 text-indigo-600" />
{tx("Googleアカウントでログイン")}
</button>

          <div className="relative flex items-center justify-center">
            <div className="w-full h-px bg-slate-200" />
            <span className="bg-white px-2.5 text-[11px] text-slate-400 whitespace-nowrap">
{tx("または メールアドレスで続行")}
</span>
            <div className="w-full h-px bg-slate-200" />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 min-h-[40px] sm:min-h-[34px] py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white text-slate-900 border-emerald-400 shadow-xs' : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-emerald-500'
              }`}
            >
{tx("ログイン")}
</button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`flex-1 min-h-[40px] sm:min-h-[34px] py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'signup' ? 'bg-white text-slate-900 border-emerald-400 shadow-xs' : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-emerald-500'
              }`}
            >
{tx("新規登録")}
</button>
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="break-anywhere">{error}</span>
            </div>
          )}

          {infoMessage && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="break-anywhere">{infoMessage}</span>
            </div>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-3">
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-display-name" className="block text-xs font-semibold text-slate-700 mb-1">
{tx("表示名")}
</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={tx("例: 山田 太郎")}
                    className="w-full min-h-[44px] sm:min-h-[38px] pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1">
{tx("メールアドレス")}
</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.jp"
                  className="w-full min-h-[44px] sm:min-h-[38px] pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700 mb-1">
{tx("パスワード（6文字以上）")}
</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[44px] sm:min-h-[38px] pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-slate-900 hover:border-emerald-500 text-white text-sm font-semibold transition-colors disabled:opacity-50"
            >
              {loading ? '処理中...' : mode === 'login' ? 'メールでログイン' : 'アカウントを作成'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
