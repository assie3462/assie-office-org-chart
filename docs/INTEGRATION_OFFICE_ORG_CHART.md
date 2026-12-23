# GitHub統合プロジェクト設計書（案B：`assie3462/office-org-chart` 新規作成）

**決定方針（2026-12-23 あっしぃ承認）**: 案B — 新規リポジトリ `assie3462/office-org-chart` を作成し、`assie-office-org-chart` を最新ベースとして統合する。

> **安全管理原則**
> - 元リポジトリ5件は削除しない。
> - 統合・本番反映前に必ずバックアップを取得する。
> - APIキー・トークン・`firebase-applet-config.json` 等の秘密情報／実環境設定はコミットしない。
> - 既存の本番環境（Firestore / Hosting）を変更しない。

## 1. 統合対象マトリクス

| リポジトリ | 扱い | 統合先配置 / 状態 |
|---|---|---|
| `assie-office-org-chart` | 最新ベース（正本） | ルート一式（41コンポーネント・承認・出退勤・経理・QR・PWA・Firestoreルール・イベントログ生成書類表示） |
| `office-org-chart-remix` | **完全統合済** | `launcher/`, `packaging/`（Electron/Capacitor/Windows起動スクリプト）, `src/lib/{driveHelpers,driveClient,googleAuth,pwaHelpers}.ts` + tests, `src/hooks/{useOnlineStatus,usePWAInstall}.ts`, `src/components/{GoogleDrivePanel,GoogleSignInButton,DriveConfirmModal,OfflineIndicator,PWAInstallButton}.tsx`, `public/{icon.svg,pwa-*.png,apple-touch-icon.png}`（`firebase-applet-config.json` は統合先設定を維持・上書き禁止） |
| `assie-office-org-chart-old` | 履歴保存 | コード上書きせず、元リポジトリ維持＋必要に応じてローカル `git bundle` / アーカイブタグで参照保存 |
| `ai-organization-hub` | 設計書・SQL保存済 | `docs/hub/`（PrometAI × 組織図 × kintone 設計書、`schema-final.sql` / `seed-v1.1.sql` — 検証ブランチ専用・本番DB未適用） |
| `O` | 空リポジトリ記録 | 0KB・ファイルなしのため統合コードなし（履歴記録のみ） |

## 2. 保持した主要機能

- **共有QRコード & 短縮URL**: `src/components/ShareQrModal.tsx`（`https://qr.paps.jp/apfj`）をそのまま維持。
- **イベントログ「生成された書類」表示**: 構造化データ・折りたたみ／拡大表示・書類コピー・メール自動マスク・禁止語保護。
- **Google Drive 連携（`drive` タブ）**: 最小権限スコープ（`drive` / `drive.activity.readonly`）、アクセストークンはメモリ内保持のみ、切断時も本体ログインを維持。
- **PWA / オフライン表示 / 各OS導入ガイド**: ヘッダーの「アプリ化」ボタン＋オフライン状態バナー（`OfflineIndicator`）を統合。
- **2段の鍵 / 多言語 / 経理・承認・出退勤**: 最新ベースから完全維持。

## 3. AI Provider Layer（GMO AI Gateway 対応）

```
ASSIE OFFICE (server.ts)
  └─ AI Provider Layer (src/lib/aiProvider.ts)
       ├─ 1. GMO AI Gateway (GMO_AI_GATEWAY_URL / GMO_AI_GATEWAY_API_KEY / GMO_AI_GATEWAY_MODEL)
       ├─ 2. Gemini (GEMINI_API_KEY)
       └─ 3. Local Fallback (外部キー不要・課金ゼロ)
            └─ Jennifer / Muse / Rain / Neon 他エージェント
```

- すべてのAPIキーは **サーバー側の環境変数 (`process.env`) のみ** で管理（`VITE_*` プレフィックス禁止）。
- `GMO_AI_GATEWAY_URL` は HTTPS のみ許可し、プライベートIP・ループバック・リンクローカル宛先を遮断。
- `GET /api/ai/status` は設定有無の真偽値のみ返し、キーやURLは返却しない。

## 4. 新規リポジトリ作成・バックアップ・統合手順（あっしぃ実行用）

1. **事前バックアップ（元リポジトリ保護）**
   ```bash
   mkdir -p backups && cd backups
   for r in assie-office-org-chart office-org-chart-remix assie-office-org-chart-old ai-organization-hub; do
     git clone --mirror "https://github.com/assie3462/${r}.git" "${r}.git"
     git -C "${r}.git" bundle create "../${r}.bundle" --all
   done
   ```
2. **GitHub 上で新規リポジトリ `assie3462/office-org-chart` を作成**
   - 初期README・`.gitignore`・ライセンスはチェック無し（空で作成）
   - 本番影響を避けるため、必要なら最初は Private で作成
3. **履歴保持マージ（任意）または本ワークスペースの初回プッシュ**
   - AI Studio の GitHub 同期パネルから `assie3462/office-org-chart` へ同期するか、ローカルで `git remote add origin https://github.com/assie3462/office-org-chart.git` を設定してプッシュする。
   - プッシュ前に必ず以下の秘密情報スキャンと検証を実行：
   ```bash
   grep -rnIE 'AIza|ghp_|gho_|xoxb-|sk-[A-Za-z0-9]{16,}|BEGIN PRIVATE KEY|PASSWORD\s*=|SECRET\s*=' . \
     --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=.git --exclude=firebase-applet-config.json
   npm run lint
   npm test
   npm run build
   npx eslint firestore.rules
   ```
4. **元リポジトリの扱い**
   - 5つの元リポジトリは削除しない。安定稼働確認後、必要に応じて GitHub の Archive（読み取り専用）設定を検討する。

## 5. 未解決事項（今後の方針確認）

- `packaging/electron-main.cjs`・`packaging/windows-g-apps-setup.ps1`・`launcher/Office-Org-Chart-v0.1.cmd` のデフォルトURLは現行共有URL（`https://ais-pre-2tfwwti6mn666cbruj5ch7-359012237906.asia-east1.run.app`）へ更新済み。独自ドメイン本番URL確定後は環境変数 `ASSIE_APP_URL` または同ファイル内のURLを差し替え。
- `Rain` / `gemini-neon-mcp-assistant` / `Muse-Chat-MCP` / `muse-mcp` は今回の5件対象外のため未統合（必要時に個別検討）。
- `docs/hub/schema-final.sql` は検証ブランチ専用。本番DBへは未適用。
