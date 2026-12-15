import React, { useState } from 'react';
import { X, ShieldCheck, FileText, Mail, Globe } from 'lucide-react';

export type LegalTab = 'terms' | 'privacy' | 'tokusho' | 'support';

interface LegalSupportModalProps {
  isOpen: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
}

export const LegalSupportModal: React.FC<LegalSupportModalProps> = ({
  isOpen,
  initialTab = 'terms',
  onClose,
}) => {
  const [tab, setTab] = useState<LegalTab>(initialTab);

  React.useEffect(() => {
    setTab(initialTab);
  }, [initialTab, isOpen]);

  if (!isOpen) return null;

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
        <div className="p-5 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold font-display">
              法務表記・個人情報ルール・サポート窓口
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              ［ assie, Productions - Fukuoka . ］（中核: fukuoka.website）
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 px-4 pt-3 border-b border-slate-200 bg-slate-50 overflow-x-auto">
          {[
            { id: 'terms', label: '利用規約' },
            { id: 'privacy', label: 'プライバシー・個人情報' },
            { id: 'tokusho', label: '特定商取引法表記（有料化時）' },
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

        <div className="p-6 overflow-y-auto space-y-4 text-xs text-slate-700 leading-relaxed">
          {tab === 'terms' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-indigo-600" />
                Office Org Chart 利用規約（基本方針）
              </h3>
              <p>
                1. 本サービスは、組織図管理・kintone型業務台帳・Web制作案件管理を支援するクラウド業務基盤です。現在は Firebase Spark 無料プランおよび無料／有料ステータスフラグ管理で稼働しており、事前の同意なく自動課金は発生しません。
              </p>
              <p>
                2. 権限管理（管理者／編集者／閲覧者）に基づき、一般ユーザー（編集者・閲覧者）が管理者権限の取得または課金フラグの不正変更を行う行為を禁止します（Firestoreセキュリティルールによりサーバ側でも拒否されます）。
              </p>
              <p>
                3. AIエージェントが生成する調査・営業文面・コードは下書きであり、外部送信・公開・決済変更は必ず「二段の鍵（総司令Go / 社長Go）」による人間の最終承認を経て実行するものとします。
              </p>
            </div>
          )}

          {tab === 'privacy' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                プライバシーポリシー &amp; 医療・福祉案件の個人情報扱いルール
              </h3>
              <p>
                1. 取得情報: Firebase Authentication のメールアドレス・表示名、ならびに利用者が登録する組織図および営業パイプラインの法人情報のみを Firestore に保存します。
              </p>
              <p className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-medium">
                2. 医療・福祉分野における要配慮個人情報の禁止: 本アプリの案件台帳・メモ欄には、患者様・利用者様の氏名・病歴・保険証番号などの要配慮個人情報を絶対に入力しないでください。登録対象は「法人・事業所名」「公開代表連絡先」「制作要件」に限定します。
              </p>
              <p>
                3. 外部提供・秘密情報保護: 認証キーや API シークレットはクライアント画面に表示せず、第三者への無断販売・共有は行いません。
              </p>
            </div>
          )}

          {tab === 'tokusho' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                特定商取引法に基づく表記（将来の有料プラン・制作受注用テンプレート）
              </h3>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 bg-slate-50 font-semibold w-36">運営統括事業</th>
                      <td className="py-2.5 px-3">［ assie, Productions - Fukuoka . ］（fukuoka.website）</td>
                    </tr>
                    <tr>
                      <th className="py-2.5 px-3 bg-slate-50 font-semibold">運営責任者</th>
                      <td className="py-2.5 px-3">あっしぃ ,（代表・総司令）</td>
                    </tr>
                    <tr>
                      <th className="py-2.5 px-3 bg-slate-50 font-semibold">連絡先</th>
                      <td className="py-2.5 px-3">asi.tomoa@gmail.com / https://www.fukuoka.website/</td>
                    </tr>
                    <tr>
                      <th className="py-2.5 px-3 bg-slate-50 font-semibold">販売価格（想定）</th>
                      <td className="py-2.5 px-3">SaaS有料プラン ¥4,800/月（想定）・医療福祉Web新規立ち上げパック ¥280,000〜（税込・見積書準拠）</td>
                    </tr>
                    <tr>
                      <th className="py-2.5 px-3 bg-slate-50 font-semibold">支払方法・時期</th>
                      <td className="py-2.5 px-3">現在はフラグ管理のみ（決済未接続）。有料化時は銀行振込・請求書払い・決済リンク（Stripe等）を後続接続予定。</td>
                    </tr>
                    <tr>
                      <th className="py-2.5 px-3 bg-slate-50 font-semibold">引渡時期</th>
                      <td className="py-2.5 px-3">SaaSは承認後即時、Web制作は契約・着手確認後 2〜4週間目安。</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'support' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                解約・返金ルール &amp; サポート窓口
              </h3>
              <p>
                <strong>解約・返金ルール:</strong> 無料プランからの退会はいつでも可能です。今後の有料プラン（SaaS）は月次更新・次回更新日前までの解約で翌月以降の請求停止、Web制作受注案件は着手前キャンセル全額返金・デザイン着手後は進捗に応じた精算ルールを見積書・契約書雛形に明記します。
              </p>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="font-bold text-slate-900">お問い合わせ・導入相談窓口</div>
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-indigo-600" />
                  <span>メール: asi.tomoa@gmail.com</span>
                </div>
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-emerald-600" />
                  <a
                    href="https://www.fukuoka.website/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-600 underline font-semibold"
                  >
                    https://www.fukuoka.website/（公開拠点・制作相談窓口）
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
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
