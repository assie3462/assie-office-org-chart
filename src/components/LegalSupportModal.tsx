import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  X,
  ShieldCheck,
  FileText,
  Mail,
  Globe,
  Send,
  Copy,
  Check,
  AlertCircle,
  CheckCircle2,
  LogIn,
} from 'lucide-react';
import type { SupportCategory, SupportTicket } from '../types/cloud';
import {
  buildSupportMailtoHref,
  formatFirestoreDateTime,
  INTERNAL_SUPPORT_CATEGORIES,
  LEGAL_DOCUMENT_VERSION,
  LEGAL_REVISION_DATE,
  SUPPORT_BODY_TEMPLATES,
  SUPPORT_CATEGORY_LABELS,
  SUPPORT_CONTACT_EMAIL,
  SUPPORT_CONTACT_WEBSITE,
  SUPPORT_SUBJECT_TEMPLATES,
  SUPPORT_TICKET_STATUS_LABELS,
} from '../utils/legal';

export type LegalTab = 'terms' | 'privacy' | 'support';

interface LegalSupportModalProps {
  isOpen: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
  user?: User | null;
  mySupportTickets?: SupportTicket[];
  onSubmitSupportTicket?: (
    category: SupportCategory,
    subject: string,
    message: string
  ) => Promise<{ id: string; ticketNumber: string }>;
  onOpenAuth?: () => void;
}

export const LegalSupportModal: React.FC<LegalSupportModalProps> = ({
  isOpen,
  initialTab = 'terms',
  onClose,
  user = null,
  mySupportTickets = [],
  onSubmitSupportTicket,
  onOpenAuth,
}) => {
  const [tab, setTab] = useState<LegalTab>(initialTab);
  const [category, setCategory] = useState<SupportCategory>('inquiry');
  const [subject, setSubject] = useState<string>(SUPPORT_SUBJECT_TEMPLATES.inquiry);
  const [message, setMessage] = useState<string>(SUPPORT_BODY_TEMPLATES.inquiry);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedReceipt, setSubmittedReceipt] = useState<string | null>(null);
  const [copiedMail, setCopiedMail] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, isOpen]);

  if (!isOpen) return null;

  const handleCategoryChange = (nextCategory: SupportCategory) => {
    setCategory(nextCategory);
    setSubject(SUPPORT_SUBJECT_TEMPLATES[nextCategory]);
    const isUsingDefaultBody = Object.values(SUPPORT_BODY_TEMPLATES).includes(message);
    if (!message.trim() || isUsingDefaultBody) {
      setMessage(SUPPORT_BODY_TEMPLATES[nextCategory]);
    }
    setSubmitError(null);
    setSubmittedReceipt(null);
  };

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmittedReceipt(null);

    if (!user || !user.emailVerified || !onSubmitSupportTicket) {
      setSubmitError(
        '受付番号付きでFirestoreに記録するには、メール確認済みの社内アカウントでのログインが必要です。下の「メールソフトで作成」または「件名・本文コピー」からも連絡できます。'
      );
      return;
    }

    if (!message.trim()) {
      setSubmitError('お問い合わせ・申請内容を入力してください。');
      return;
    }

    setSubmitting(true);
    try {
      const result = await onSubmitSupportTicket(category, subject, message);
      setSubmittedReceipt(`受付完了（受付番号: ${result.ticketNumber}）。社内問い合わせ履歴に記録されました。`);
      setMessage(SUPPORT_BODY_TEMPLATES[category]);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : '送信に失敗しました。');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopySupport = async () => {
    try {
      await navigator.clipboard.writeText(`件名: ${subject}\n宛先: ${SUPPORT_CONTACT_EMAIL}\n\n${message}`);
      setCopiedMail(true);
      setTimeout(() => setCopiedMail(false), 1800);
    } catch {
      // clipboard unavailable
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
        aria-label="社内利用規程・個人情報ルール・社内問い合わせ"
        className="relative w-full h-full sm:h-auto max-w-2xl bg-white sm:rounded-2xl shadow-2xl sm:border sm:border-slate-200 overflow-hidden flex flex-col sm:max-h-[88vh] safe-pb"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold font-display truncate">
              社内利用規程・個人情報・社内窓口
            </h2>
            <p className="text-[11px] text-slate-300 truncate">
              版: {LEGAL_DOCUMENT_VERSION} / 改定日: {LEGAL_REVISION_DATE}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center rounded-lg bg-white/10 hover:border-emerald-500 text-white shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5 sm:w-4 sm:h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 px-3 pt-2 pb-1.5 border-b border-slate-200 bg-slate-50 overflow-x-auto no-scrollbar shrink-0" role="tablist">
          {[
            { id: 'terms', label: '社内利用規程' },
            { id: 'privacy', label: 'プライバシー' },
            { id: 'support', label: '社内問い合わせ' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id as LegalTab)}
              className={`min-h-[42px] sm:min-h-[34px] px-3 rounded-lg border text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                tab === item.id
                  ? 'border-emerald-400 text-slate-900 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-emerald-500'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3 text-xs text-slate-700 leading-relaxed">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
            <span>
              文書版: <strong className="font-mono text-slate-900">{LEGAL_DOCUMENT_VERSION}</strong>
            </span>
            <span>
              改定日: <strong className="font-mono text-slate-900">{LEGAL_REVISION_DATE}</strong>
            </span>
          </div>

          {tab === 'terms' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-indigo-600" />
                Office Org Chart 社内利用規程（社内専用）
              </h3>

              <div className="space-y-2.5">
                <p>
                  <strong>第1条（目的・対象範囲）</strong>
                  本規程は、［ assie ，Productions - Fukuoka ．］の社内メンバーおよび招待・承認済み関係者が業務管理アプリ「Office Org Chart」（以下「本システム」）を安全に利用するためのルールを定めるものです。本システムは<strong>社内利用専用</strong>であり、外部向け販売・有料プラン提供・課金・決済機能は設けておりません。
                </p>
                <p>
                  <strong>第2条（アカウント・権限管理）</strong>
                  本システムのクラウド機能はメール認証済みのアカウントでのみ利用できます。新規登録直後のアカウントはすべて「閲覧者（viewer）」権限で開始され、ワークスペースへの参加は管理者による招待コード発行および承認を原則とします。認証情報の共有・貸与は禁止します。
                </p>
                <p>
                  <strong>第3条（ロール権限と経費の自己承認禁止）</strong>
                  機能制限や人数制限によるプラン区分は廃止し、すべての社内機能（組織図・CSV出力・複数ワークスペース・経費精算・実績報告書・監査ログ全件閲覧・AIタスク指示）をロール権限（システム管理者／WS管理者／編集者／閲覧者）の範囲で利用できます。経費精算におけるWS管理者の自己承認・自己支払処理はセキュリティルールで禁止します。
                </p>
                <p>
                  <strong>第4条（禁止事項）</strong>
                  (1) 自己権限昇格やFirestoreセキュリティルールの回避を試みる行為、(2) 他者のワークスペースやデータへの不正アクセス、(3) 患者様・利用者様の氏名・病歴・保険証番号等の要配慮個人情報を本システムへ入力する行為、(4) AI生成文面や証憑抽出結果を人的確認および「二段の鍵（総司令Go / 社長Go）」なしに外部送信・公開する行為を禁止します。
                </p>
                <p>
                  <strong>第5条（AI出力・OCR抽出の取扱い）</strong>
                  本システム内のAI提案およびレシート・請求書OCR読取結果（Gemini無料枠 `gemini-4-hydrogen` / ブラウザ内無料OCR `Tesseract.js`）は業務補助情報です。申請・承認・外部提出の前には必ず担当者が原本と照合して内容を確認してください。
                </p>
                <p>
                  <strong>第6条（改定・運用見直し）</strong>
                  本規程は運用状況およびセキュリティ要件に応じて改定されます。改定時は文書版番号および改定日を更新し、社内へ周知します。
                </p>
              </div>
            </div>
          )}

          {tab === 'privacy' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                社内プライバシー・個人情報保護ルール
              </h3>

              <div className="space-y-2.5">
                <p>
                  <strong>第1条（取得する情報と利用目的）</strong>
                  本システムは、Firebase Authentication の認証情報（メールアドレス・表示名・UID）、組織図・社内業務案件データ、経費精算・実績報告書データ（証憑原本画像はクラウドへ保存せず、構造化データとSHA-256ハッシュのみ保存）、および社内問い合わせ記録を取得し、社内業務遂行・権限制御・監査・不正防止の目的でのみ利用します。
                </p>
                <p className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-medium">
                  <strong>第2条（医療・福祉分野における要配慮個人情報の登録禁止）</strong>
                  本システムの案件台帳・経費メモ・問い合わせ欄には、患者様・利用者様の氏名・生年月日・病歴・障害区分・保険証番号などの要配慮個人情報を絶対に入力しないでください。
                </p>
                <p>
                  <strong>第3条（保持期間および削除申請）</strong>
                  社内業務データおよびアカウント情報は業務上必要な期間保持します。退職・異動等に伴うアカウント停止・データ削除は「社内問い合わせ」タブの「アカウント利用停止・退会申請」または「個人情報の開示・訂正・削除請求」区分よりシステム管理者へ申請してください。
                </p>
                <p>
                  <strong>第4条（利用する外部クラウド基盤）</strong>
                  認証・データ保管には Google LLC（Firebase Spark 無料範囲：Authentication / Cloud Firestore）、業務支援および証憑読取にはサーバー経由の Gemini API（`gemini-4-hydrogen`）または端末内無料OCR（`Tesseract.js`）を利用します。
                </p>
                <p>
                  <strong>第5条（安全管理措置・第三者提供の禁止）</strong>
                  通信はHTTPS/TLSで暗号化し、Firestoreセキュリティルールでデフォルト全拒否・メール確認必須・ワークスペース分離・ロール保護を実施しています。法令に基づく場合を除き、外部第三者へ個人情報を販売・提供しません。
                </p>
              </div>
            </div>
          )}

          {tab === 'support' && (
            <div className="space-y-4">
              <form onSubmit={handleSupportSubmit} className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-slate-900">
                    社内問い合わせ・権限申請・アカウント停止受付フォーム
                  </h4>
                  <a
                    href={SUPPORT_CONTACT_WEBSITE}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-indigo-600 font-semibold hover:underline inline-flex items-center gap-1"
                  >
                    <Globe className="w-3 h-3" /> fukuoka.website
                  </a>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
                  <p>
                    • 受付番号（<code className="text-slate-800">INQ-...</code>）の発行およびアプリ内履歴の保存は、<strong>ログイン後の送信のみ</strong>対象となります。
                  </p>
                  <p>
                    • 権限変更、ワークスペース招待、アカウント停止、個人情報開示・削除、不具合報告はこちらから送信してください。
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="support-category" className="block text-[11px] font-semibold text-slate-700 mb-1">
                      申請・問い合わせ区分
                    </label>
                    <select
                      id="support-category"
                      value={category}
                      onChange={(e) => handleCategoryChange(e.target.value as SupportCategory)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    >
                      {INTERNAL_SUPPORT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {SUPPORT_CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="support-subject" className="block text-[11px] font-semibold text-slate-700 mb-1">
                      件名（テンプレート自動設定・編集可）
                    </label>
                    <input
                      id="support-subject"
                      type="text"
                      maxLength={140}
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="support-message" className="block text-[11px] font-semibold text-slate-700 mb-1">
                    内容詳細（要配慮個人情報は入力しないでください）
                  </label>
                  <textarea
                    id="support-message"
                    rows={4}
                    maxLength={1000}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>

                {submittedReceipt && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{submittedReceipt}</span>
                  </div>
                )}

                {submitError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {user && user.emailVerified ? (
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:border-emerald-500 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {submitting ? '送信中...' : '社内問い合わせを送信'}
                    </button>
                  ) : (
                    onOpenAuth && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAuth();
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:border-emerald-500"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        ログインして受付番号を記録
                      </button>
                    )
                  )}

                  <a
                    href={buildSupportMailtoHref(category, subject, message)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:border-emerald-500"
                  >
                    <Mail className="w-3.5 h-3.5 text-indigo-600" />
                    メールソフトで作成
                  </a>

                  <button
                    type="button"
                    onClick={handleCopySupport}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:border-emerald-500"
                  >
                    {copiedMail ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedMail ? 'コピー完了' : '件名・本文コピー'}
                  </button>
                </div>
              </form>

              {user && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-800">
                    あなたの社内問い合わせ・申請履歴（{mySupportTickets.length}件）
                  </h4>
                  {mySupportTickets.length === 0 ? (
                    <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
                      まだ送信済みの記録はありません。
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {mySupportTickets.map((t) => (
                        <div key={t.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono font-bold text-slate-900">{t.ticketNumber}</span>
                            <span className="font-semibold text-indigo-700">{SUPPORT_TICKET_STATUS_LABELS[t.status]}</span>
                          </div>
                          <div className="font-semibold text-slate-800">
                            [{SUPPORT_CATEGORY_LABELS[t.category] || t.category}] {t.subject}
                          </div>
                          <div className="text-[11px] text-slate-500 flex flex-wrap gap-3">
                            <span>受付日時: {formatFirestoreDateTime(t.createdAt)}</span>
                            {t.effectiveDateNote && (
                              <span className="text-slate-700 font-medium">
                                対応メモ: {t.effectiveDateNote}
                              </span>
                            )}
                          </div>
                          {t.replyMessage && (
                            <div className="p-2.5 rounded-lg bg-white border border-indigo-200 text-[11px] text-slate-800 space-y-0.5">
                              <div className="font-bold text-indigo-800">
                                管理者回答{t.repliedAt ? `（${formatFirestoreDateTime(t.repliedAt)}）` : ''}
                              </div>
                              <div className="whitespace-pre-wrap">{t.replyMessage}</div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:border-emerald-500"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
};
