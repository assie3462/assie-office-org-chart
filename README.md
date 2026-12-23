# ［ assie ，Productions - Fukuoka ．］統括センター

**v0.12**

社内専用の統合業務・経営統括ダッシュボードです。Firebase Spark（完全無料枠）とブラウザ標準機能のみで動作し、外部の有料課金プランに依存しない構成で設計されています。

## 主な機能

- **書類添付・承認**
  - カメラ撮影（`getUserMedia`＋標準`capture`フォールバック）または画像／PDF添付による請求書・領収書・申請書・その他の書類管理
  - 自己承認禁止ルール、承認・差戻し・却下理由の必須化、経費精算への引き継ぎ連携
- **出退勤管理**
  - ログインアカウント本人限定の打刻（代理打刻禁止）、端末標準生体認証（WebAuthn／パスキー）およびその場限りのカメラ本人確認（顔画像・生体テンプレートのクラウド／ローカル保存ゼロ）
  - 休憩打刻、修正申請・上長承認フロー、月間集計、CSVエクスポート
- **組織図（Manus稼働中）＆稼働モニター**
  - あっしぃ ,・Neon・Jennifer・Muse,・Manus・Jenny・さかなクン等の組織図と24時間稼働モニターの連動表示
  - イベントログ詳細モーダル内の関連画像プレビュー（複数サムネイル・クリック拡大ビュー対応）
- **経費精算・決算・確定申告・請求書ファクタリング準備**
  - 複式簿記仕訳、試算表・損益計算書・貸借対照表・消費税集計、全件会計CSV出力、ファクタリング申請準備
- **UI操作性**
  - 2行構成ヘッダーと「タブ固定」＋ドラッグ／キーボード／モバイル並替モード対応ナビゲーション（設定永続化）

## GitHub 継続同期の運用ルール

変更を反映・同期する際は、セキュリティ事故を防ぐため**必ずプッシュ前チェック**を実施してください。

### 1. プッシュ前の機密情報チェック（必須）

AI Studio の GitHub 同期パネルまたはローカル Git からプッシュする前に、以下が含まれていないことを確認します。

- APIキー・シークレットトークン（`AIza...`, `ghp_...`, `sk-...`, 外部APIトークン等）
- パスワード、秘密鍵（`BEGIN PRIVATE KEY`）、OAuthクライアントシークレット
- 社内実データのエクスポートCSV／個人情報／顔画像データ

コマンドで確認する場合：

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

## 開発・検証コマンド

```bash
npm install
npm run lint
npm run build
npx eslint firestore.rules
npx tsx --test src/utils/*.test.ts firestore.rules.test.ts
```
