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
  Scale,
} from 'lucide-react';
import type { SupportCategory, SupportTicket } from '../types/cloud';
import {
  buildSupportMailtoHref,
  CANONICAL_PRICING,
  formatFirestoreDateTime,
  LEGAL_DOCUMENT_VERSION,
  LEGAL_REVISION_DATE,
  SUPPORT_BODY_TEMPLATES,
  SUPPORT_CATEGORY_LABELS,
  SUPPORT_CONTACT_EMAIL,
  SUPPORT_CONTACT_WEBSITE,
  SUPPORT_SUBJECT_TEMPLATES,
  SUPPORT_TICKET_STATUS_LABELS,
  UNCONFIRMED_LEGAL_DISCLOSURES,
} from '../utils/legal';

export type LegalTab = 'terms' | 'privacy' | 'tokusho' | 'support';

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
      setSubmitError('受付番号付きでFirestoreに記録するには、メール確認済みアカウントでのログインが必要です。下の「メールソフトで作成」または「内容をコピー」からもお問い合わせいただけます。');
      return;
    }

    if (!message.trim()) {
      setSubmitError('お問い合わせ・申請内容を入力してください。');
      return;
    }

    setSubmitting(true);
    try {
      const result = await onSubmitSupportTicket(category, subject, message);
      setSubmittedReceipt(`受付完了（受付番号: ${result.ticketNumber}）。サポート履歴に記録されました。`);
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="規約・ポリシー・サポート窓口"
        className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold font-display">
              法務表記・個人情報ルール・サポート窓口
            </h2>
            <p className="text-xs text-slate-300 mt-0.5 truncate">
              ［ assie, Productions - Fukuoka . ］（版: {LEGAL_DOCUMENT_VERSION} / 最終改定日: {LEGAL_REVISION_DATE}）
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 px-4 pt-3 border-b border-slate-200 bg-slate-50 overflow-x-auto shrink-0">
          {[
            { id: 'terms', label: '利用規約' },
            { id: 'privacy', label: 'プライバシー・個人情報' },
            { id: 'tokusho', label: '特定商取引法表記' },
            { id: 'support', label: '解約返金・サポート窓口' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as LegalTab)}
              className={`px-3 py-2 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'border-slate-900 text-slate-900 bg-white rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs text-slate-700 leading-relaxed">
          {/* Common Version & Revision Date Banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
            <span>
              文書版: <strong className="font-mono text-slate-900">{LEGAL_DOCUMENT_VERSION}</strong>
            </span>
            <span>
              施行日・最終改定日: <strong className="font-mono text-slate-900">{LEGAL_REVISION_DATE}</strong>
            </span>
          </div>

          {tab === 'terms' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-indigo-600" />
                Office Org Chart 利用規約
              </h3>

              <div className="space-y-2.5">
                <p>
                  <strong>第1条（適用・提供形態）</strong>
                  本規約は、［ assie, Productions - Fukuoka . ］（以下「当方」）が提供する業務組織管理・業務台帳サービス「Office Org Chart」（以下「本サービス」）の利用条件を定めるものです。現在、本サービスは Firebase Spark 無料範囲・実決済未接続で稼働しており、有料機能は利用申込後に管理者が確認して有料フラグを有効化（ON）する運用を採用しています。事前の同意なく自動課金が発生することはありません。
                </p>
                <p>
                  <strong>第2条（利用資格・アカウント管理）</strong>
                  利用者は真実かつ正確な情報を登録し、メール認証済みのアカウントを用いて自身の責任で管理するものとします。新規登録時の権限・プランはすべて「閲覧者／無料プラン」で開始され、認証情報の第三者への貸与・共有を禁止します。
                </p>
                <p>
                  <strong>第3条（料金プラン・申込および契約の成立）</strong>
                  1. 本サービスのプランは無料プラン（月額 ¥{CANONICAL_PRICING.saasFreeMonthlyJpy.toLocaleString()}・組織図上限15名）および有料プラン（月額 ¥{CANONICAL_PRICING.saasPaidMonthlyJpy.toLocaleString()}想定・上限500名等）とします。2. 有料プランの利用は、利用者が本規約およびプライバシーポリシーへ同意の上で申込申請を送信し、当方管理者が請求条件等の確認を経てシステム上の有料フラグを有効化した時点で成立します。3. 医療・福祉Web制作パック（ライト ¥{CANONICAL_PRICING.webLightPackJpy.toLocaleString()}・スタンダード ¥{CANONICAL_PRICING.webStandardPackJpy.toLocaleString()}）は、個別見積および業務委託契約の締結により成立します。
                </p>
                <p>
                  <strong>第4条（禁止事項）</strong>
                  利用者は以下の行為を行ってはなりません。(1) 本人による権限昇格・有料フラグの不正書換・Firestoreセキュリティルールの回避を試みる行為、(2) 他者のアカウントやデータへの不正アクセス、(3) 患者・利用者の氏名・病歴・保険番号等の要配慮個人情報を本サービスに入力する行為、(4) AI生成文面を「二段の鍵（総司令Go / 社長Go）」や人的確認なしに無承認で外部送信・公開する行為、(5) 法令または公序良俗に反する行為およびシステムへの過度な負荷行為。
                </p>
                <p>
                  <strong>第5条（利用停止・登録抹消）</strong>
                  当方は、利用者が本規約に違反した場合、セキュリティ上の緊急脅威が認められた場合、または長期間の利用停止状態が続く場合、事前通知（緊急時は事後通知）の上で当該アカウントまたはワークスペースの利用を一時停止・制限または削除できるものとします。
                </p>
                <p>
                  <strong>第6条（AI機能・免責・責任制限・準拠法）</strong>
                  1. 本サービス内のAI提案・下書き・分析出力は業務補助情報であり、正確性・最新性・特定目的適合性を保証するものではありません。最終判断は必ず利用者および責任者にてご確認ください。2. 無料プランでの提供期間中および無償範囲に関して、当方に故意または重過失がある場合を除き、当方は直接かつ通常の損害を超える責任を負いません。有償契約成立後の賠償上限は、直近1か月分の受領済み利用料相当額とします。3. 本規約の準拠法は日本法とします（専属的合意管轄裁判所は事業者所在地確定後に追記します）。
                </p>
                <p>
                  <strong>第7条（規約の改定手続）</strong>
                  当方は、法令改正・機能追加・実決済接続等に伴い本規約を改定する場合、効力発生日の相当期間前までに本サービス上（版番号および最終改定日を更新）または登録メールにて周知します。改定後の効力発生日以降に利用者が本サービスを利用した場合、改定後の規約に同意したものとみなします。
                </p>
              </div>
            </div>
          )}

          {tab === 'privacy' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                プライバシーポリシー &amp; 医療・福祉案件の個人情報扱いルール
              </h3>

              <div className="space-y-2.5">
                <p>
                  <strong>第1条（取得する情報と利用目的）</strong>
                  当方は、Firebase Authentication による認証情報（メールアドレス・表示名・UID）、利用者が登録する組織図および法人案件情報、有料申込記録（申込日時・同意日時・規約/プライバシー版）、ならびにお問い合わせ・解約申請記録を取得し、本人確認・権限制御・クラウド同期・有償申込審査・サポート対応および不正防止の目的でのみ利用します。
                </p>
                <p className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-medium">
                  <strong>第2条（医療・福祉分野における要配慮個人情報の登録禁止）</strong>
                  本アプリの案件台帳・メモ欄・問い合わせ欄には、患者様・利用者様の氏名・生年月日・病歴・障害区分・保険証番号などの要配慮個人情報を絶対に入力しないでください。登録対象は「法人・事業所名」「公開代表連絡先」「制作要件」に限定します。
                </p>
                <p>
                  <strong>第3条（保存期間および削除手続）</strong>
                  取得情報はアカウント存続期間および業務上必要な期間保持します。利用者から退会・削除請求を受けた場合、本人確認のうえ合理的な期間内に Firestore 上の対象データを削除します（ただし、不正防止・会計証憑・解約受付記録等の法令上または監査上必要な最小限の履歴は法定期間または必要期間保管後に消去します）。サポート窓口の「個人情報の開示・訂正・削除請求」区分からいつでも申請可能です。
                </p>
                <p>
                  <strong>第4条（委託先・外部クラウドサービス）</strong>
                  当方は、認証・データ保管に Google LLC（Firebase Authentication / Cloud Firestore）を、業務支援生成にサーバー経由の Gemini API（gemini-4-hydrogen）を、事業案内窓口に fukuoka.website を利用します。APIシークレットや秘密鍵をクライアント画面へ露出せず、委託先に対しては適切な秘密保持・アクセス制御を維持します。
                </p>
                <p>
                  <strong>第5条（安全管理措置）</strong>
                  すべての通信は HTTPS/TLS で暗号化し、Firestore 本番セキュリティルールによりデフォルト全拒否・メール確認必須・UID単位のデータ分離・サーバー検証済みのロール制限（一般ユーザーによる自己昇格・他者データ一覧取得の遮断）を実施しています。
                </p>
                <p>
                  <strong>第6条（第三者提供の制限・開示等請求窓口・ポリシー改定）</strong>
                  法令に基づく場合を除き、本人の同意なく個人情報を第三者へ販売・提供しません。開示・訂正・利用停止・削除のご請求はメール（{SUPPORT_CONTACT_EMAIL}）または本モーダル内のサポート窓口より受け付けます。本ポリシー改定時は版番号・最終改定日を更新して周知します。
                </p>
              </div>
            </div>
          )}

          {tab === 'tokusho' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-slate-700" />
                特定商取引法に基づく表記（有料申込承認制／将来の実決済接続準備用）
              </h3>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 bg-slate-50 font-semibold w-40">販売事業者・屋号</th>
                      <td className="py-2.5 px-3">［ assie, Productions - Fukuoka . ］（fukuoka.website）</td>
                    </tr>
                    <tr>
                      <th className="py-2.5 px-3 bg-slate-50 font-semibold">運営責任者</th>
                      <td className="py-2.5 px-3">あっしぃ ,（※法定表記上の本名・登記名は事業者確認後に確定）</td>
                    </tr>
                    <tr>
                      <th className="py-2.5 px-3 bg-slate-50 font-semibold">所在地・電話番号</th>
                      <td className="py-2.5 px-3">
                        事業者確認中（特定商取引法に基づく開示請求があった場合は、請求者の電子メールアドレス等へ遅滞なく開示いたします）
                      </td>
                    </tr>
                    <tr>
                      <th className="py-2.5 px-3 bg-slate-50 font-semibold">連絡先・受付窓口</th>
                      <td className="py-2.5 px-3">{SUPPORT_CONTACT_EMAIL} / {SUPPORT_CONTACT_WEBSITE}</td>
                    </tr>
                    <tr>
                      <th className="py-2.5 px-3 bg-slate-50 font-semibold">販売価格（表示整合済）</th>
                      <td className="py-2.5 px-3">
                        Office Org Chart SaaS：無料プラン ¥{CANONICAL_PRICING.saasFreeMonthlyJpy.toLocaleString()}/月・有料プラン ¥{CANONICAL_PRICING.saasPaidMonthlyJpy.toLocaleString()}/月（想定）
                        <br />
                        医療・福祉Web新規立ち上げパック：ライト ¥{CANONICAL_PRICING.webLightPackJpy.toLocaleString()}（税込・LP＋3P）／ スタンダード ¥{CANONICAL_PRICING.webStandardPackJpy.toLocaleString()}（税込・6P）／ 保守更新 ¥{CANONICAL_PRICING.webMaintenanceMonthlyMinJpy.toLocaleString()}/月〜（見積書準拠）
                      </td>
                    </tr>
                    <tr>
                      <th className="py-2.5 px-3 bg-slate-50 font-semibold">商品代金以外の必要料金</th>
                      <td className="py-2.5 px-3">インターネット接続通信料、銀行振込時の振込手数料（銀行振込採用時）</td>
                    </tr>
                    <tr>
                      <th className="py-2.5 px-3 bg-slate-50 font-semibold">支払方法・支払時期</th>
                      <td className="py-2.5 px-3">
                        現在は実決済未接続（有料申込→管理者確認後に有料フラグON）。今後の有償課金時は銀行振込・請求書払い等、契約前に明示した条件に従います。
                      </td>
                    </tr>
                    <tr>
                      <th className="py-2.5 px-3 bg-slate-50 font-semibold">引渡時期・提供時期</th>
                      <td className="py-2.5 px-3">SaaS有料機能は管理者フラグON後即時、Web制作案件は契約・素材確認後 2〜4週間目安。</td>
                    </tr>
                    <tr>
                      <th className="py-2.5 px-3 bg-slate-50 font-semibold">推奨動作環境</th>
                      <td className="py-2.5 px-3">最新の Google Chrome / Safari / Edge（PC・スマートフォン対応）</td>
                    </tr>
                    <tr>
                      <th className="py-2.5 px-3 bg-slate-50 font-semibold">解約・返品・返金</th>
                      <td className="py-2.5 px-3">「解約返金・サポート窓口」タブ記載の解約・返金規程（版 {LEGAL_DOCUMENT_VERSION}）に準拠。</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-1">
                <p className="font-bold">有償販売開始前の事業者要確認事項（未確定項目）</p>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                  {UNCONFIRMED_LEGAL_DISCLOSURES.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {tab === 'support' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-slate-900">
                  解約・返金規程（版 {LEGAL_DOCUMENT_VERSION} / 改定日 {LEGAL_REVISION_DATE}）
                </h3>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                  <p>
                    <strong>1. 解約申請方法：</strong>
                    下記フォームで区分「解約・利用停止申請」を選択して送信（ログイン時は受付番号を即時発行）するか、メール（{SUPPORT_CONTACT_EMAIL}）にて対象アカウント・組織名を明記してご申請ください。
                  </p>
                  <p>
                    <strong>2. 受付確認と効力発生日：</strong>
                    無料プランの停止は受付確認後速やかに適用されます。今後の有料プラン（月額契約）では次回更新日の前日までの申請受理をもって次回更新日に解約効力が発生し、受付履歴・効力発生日メモはアカウント内にも記録されます。
                  </p>
                  <p>
                    <strong>3. 返金・日割り・例外規程：</strong>
                    サービス性質上、契約期間途中の解約による日割りでの返金は原則行いません。ただし、システム不具合等による二重請求・誤課金、または当方の責めに帰すべき事由によりサービスが提供不能となった場合は、事実確認のうえ全額または相当額の返金・期間調整を行います。Web制作受注案件は制作着手前キャンセル全額返金、デザイン工程着手後は進捗実費精算となります。
                  </p>
                </div>
              </div>

              {/* Support / Cancellation Form */}
              <form onSubmit={handleSupportSubmit} className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-slate-900">
                    お問い合わせ・解約・開示請求 受付フォーム（受付区分・件名テンプレート）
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="support-category" className="block text-[11px] font-semibold text-slate-700 mb-1">
                      受付区分
                    </label>
                    <select
                      id="support-category"
                      value={category}
                      onChange={(e) => handleCategoryChange(e.target.value as SupportCategory)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    >
                      {(Object.keys(SUPPORT_CATEGORY_LABELS) as SupportCategory[]).map((cat) => (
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
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {submitting ? '送信中...' : '受付記録を送信（受付番号発行）'}
                    </button>
                  ) : (
                    onOpenAuth && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAuth();
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        ログインして受付番号を記録
                      </button>
                    )
                  )}

                  <a
                    href={buildSupportMailtoHref(category, subject, message)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
                  >
                    <Mail className="w-3.5 h-3.5 text-indigo-600" />
                    メールソフトで作成
                  </a>

                  <button
                    type="button"
                    onClick={handleCopySupport}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
                  >
                    {copiedMail ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedMail ? 'コピー完了' : '件名・本文コピー'}
                  </button>
                </div>
              </form>

              {/* My Support & Cancellation Receipt History */}
              {user && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-800">
                    あなたの問い合わせ・解約受付履歴（{mySupportTickets.length}件）
                  </h4>
                  {mySupportTickets.length === 0 ? (
                    <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
                      まだ送信済みの問い合わせ・解約受付記録はありません。
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {mySupportTickets.map((t) => (
                        <div key={t.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono font-bold text-slate-900">{t.ticketNumber}</span>
                            <span className="font-semibold text-indigo-700">{SUPPORT_TICKET_STATUS_LABELS[t.status]}</span>
                          </div>
                          <div className="font-semibold text-slate-800">
                            [{SUPPORT_CATEGORY_LABELS[t.category]}] {t.subject}
                          </div>
                          <div className="text-[11px] text-slate-500 flex flex-wrap gap-3">
                            <span>受付日時: {formatFirestoreDateTime(t.createdAt)}</span>
                            {t.effectiveDateNote && <span>案内・効力発生日: {t.effectiveDateNote}</span>}
                          </div>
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
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
};
