# ［ assie ，Productions - Fukuoka ．］統括センター

**v1.0 Unified**

社内専用の統合業務・経営統括ダッシュボードです。Firebase Spark（完全無料枠）とブラウザ標準機能のみで動作し、外部の有料課金プランに依存しない構成で設計されています。

本リポジトリは、旧版 `assie-office-org-chart-old` / `office-org-chart-remix` / `ai-organization-hub` の設計・機能・組織情報を統合した一本化バージョンです。

---

## 主な機能

### 1. 書類添付・承認
- カメラ撮影（`getUserMedia`＋標準`capture`フォールバック）または画像／PDF添付による請求書・領収書・申請書・その他の書類管理
- 自己承認禁止ルール、承認・差戻し・却下理由の必須化、経費精算への引き継ぎ連携

### 2. 出退勤管理
- ログインアカウント本人限定の打刻（代理打刻禁止）、端末標準生体認証（WebAuthn／パスキー）およびその場限りのカメラ本人確認（顔画像・生体テンプレートのクラウド／ローカル保存ゼロ）
- 休憩打刻、修正申請・上長承認フロー、月間集計、CSVエクスポート

### 3. 組織図（Manus稼働中）＆稼働モニター
- あっしぃ ,・Neon・Jennifer・Muse,・Manus・Jenny・さかなクン等の組織図と24時間稼働モニターの連動表示
- イベントログ詳細モーダル内の関連画像プレビュー（複数サムネイル・クリック拡大ビュー対応）

### 4. 経費精算・決算・確定申告・請求書ファクタリング準備
- 複式簿記仕訳、試算表・損益計算書・貸借対照表・消費税集計、全件会計CSV出力、ファクタリング申請準備

### 5. 業務委任（Delegate）
- Jennifer、Jenny、Chloe、Rain、Manus、さかなクンへの依頼パネル
- タスクの委任と進捗管理、二段階承認ルールとの連携、タスク履歴、成果物レジャー

### 6. 承認ゲート（Gates）
- 二段階承認の確認、承認状態の管理、ゲート判定、ワークフローシミュレーター、実行前の承認条件確認

### 7. AI Q&A｜AI相談窓口
- Jennifer AIとの対話を通じて、組織運営や業務に関する質問・確認
- 組織構成・業務フロー・AIメンバーの役割・運用ルールに関する相談対応

### 8. 自動化（Automation）
- AI間の連携、業務ワークフローの整理、自動化構想の管理
- 公式サイトを中核とした業務統合を見据えた設計

### 9. UI操作性
- 2行構成ヘッダーと「タブ固定」＋ドラッグ／キーボード／モバイル並替モード対応ナビゲーション（設定永続化）

---

## 組織メンバー

### コアメンバー

| メンバー | 役職・担当 | 主な役割 |
|---|---|---|
| assie， | 社長・総司令 | 最終判断、重要事項の承認、対外的な実行許可 |
| Jennifer（GPT） | 司令塔・企画 | 全体設計、企画、調整、承認前レビュー |
| Muse， | 副社長・技術実行 | ストレージ、バージョン管理、自動化の実行 |
| Ashi-ne， | 事務・経理 | 事務管理、領収書整理、日常経理 |
| Reed_Mow， | 営業 | 営業業務、営業メール関連の対応 |
| Jenny（Gemini） | 調査 | 情報収集、調査資料の作成 |
| さかなクン（Sakana AI） | 研究開発 | 実験設計、評価、自己監査 |
| Rain（GitHub Copilot） | 開発 | 承認された範囲での実装・開発 |
| Chloe（Claude） | 編集・文書 | 文書作成、編集、資料整理 |
| Manus | 実務実行 | 承認された範囲内での実務処理 |

### 内部監査

| メンバー | 役職 | 主な役割 |
|---|---|---|
| Neon（Gemini 4 Neon） | 内部監査担当 | 組織運用の監査、確認事項の整理、assie，への報告 |

### サポーター

| サポーター | 担当 |
|---|---|
| グルグルさん（Google AI Studioの構築AI） | アプリ構築・開発支援 |
| Replit | アプリケーション開発・実行環境の支援 |
| Adobe Firefly | 画像・ビジュアル制作支援 |
| Codex | コード作成・開発支援 |
| GitHub | データ管理と保守 |

---

## 承認・安全管理方針

### 二段階の鍵
- **第一の鍵**：Jenniferによる設計・内容確認
- **第二の鍵**：assie，による最終承認

### 個別承認が必要な操作
- 外部へのメール送信
- 支払い・送金
- 外部サービスへの重要な変更
- 本番環境への実装・反映
- 公開・リリースなどの対外的な操作

AIによる提案・準備と、実際の実行・承認は明確に区別します。

> **経営理念**
> 誰かが躓いても、皆で助け合えば、苦しい思いしなくて済む。

---

## 技術構成

| 項目 | 内容 |
|---|---|
| 開発プラットフォーム | Google AI Studio Build |
| フロントエンド | React |
| 開発・ビルド環境 | Vite |
| 言語 | TypeScript |
| データベース構想 | Neon DB |
| バックエンド／認証 | Firebase Spark（無料枠） |
| ソースコード管理 | GitHub |
| AI連携 | ASSIE OFFICE各AIメンバーとの連携を想定 |

### 開発・検証コマンド

```bash
npm install
npm run lint
npm run build
npx eslint firestore.rules
npx tsx --test src/utils/*.test.ts firestore.rules.test.ts
```

---

## GitHub 継続同期の運用ルール

### 1. プッシュ前の機密情報チェック（必須）

以下が含まれていないことを確認します。

- APIキー・シークレットトークン（`AIza...`, `ghp_...`, `sk-...`, 外部APIトークン等）
- パスワード、秘密鍵（`BEGIN PRIVATE KEY`）、OAuthクライアントシークレット
- 社内実データのエクスポートCSV／個人情報／顔画像データ

```bash
grep -rnIE 'AIza|ghp_|gho_|xoxb-|sk-[A-Za-z0-9]{16,}|BEGIN PRIVATE KEY|external_api_token|PASSWORD\s*=|SECRET\s*=' . \
  --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=.git --exclude=firebase-applet-config.json
```

### 2. AI Studio からの最新化手順

1. 機能追加・修正後に以下を実行し、全項目パスを確認します。
   - `npx eslint firestore.rules`
   - `npx tsc --noEmit`
   - `npx tsx --test src/utils/*.test.ts firestore.rules.test.ts`
   - `npm run build` / `npm run lint`
2. チャットまたはツールバーの **GitHub 同期パネル** を開き、変更内容を確認して対象ブランチへコミット＆プッシュします（強制プッシュ `--force` は使用しません）。
3. 自動同期が有効でない環境では、機能変更完了ごとに毎回上記手順で同期を実行し、リポジトリを最新状態に保ちます。

---

## 統合ロードマップ（ai-organization-hub 設計吸収）

ai-organization-hub に設計されていた **PrometAI × 組織図アプリ × kintone 統合プラットフォーム** の構想を、office-org-chart の次期バージョンで段階的に取り込みます。

| フェーズ | 内容 |
|---|---|
| Phase 1 | AI間の業務連携強化、組織情報の一元管理 |
| Phase 2 | 承認ワークフローの統合、タスク・成果物の履歴管理 |
| Phase 3 | データベースを活用した情報管理、外部プラットフォーム（kintone等）連携検討 |
| Phase 4 | 安全性を確保した段階的な自動化、公式サイトを中核としたオフィス自動化基盤へ統合 |

---

## 関連リンク

| 項目 | URL |
|---|---|
| AI Studio アプリ | https://aistudio.google.com/apps/28f7e1db-a43f-4fa3-a595-99d1a52b3795 |
| ASSIE OFFICE 公式サイト | https://www.fukuoka.website/ |
| GitHub リポジトリ | https://github.com/assie3462/office-org-chart |

---

ASSIE OFFICE  
assie, Productions - Fukuoka .  
Project Universal Jennifer

Human and AI. One team. One purpose.
