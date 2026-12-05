# ASSIE Office Org Chart

ASSIE OFFICE（assie, Productions - Fukuoka .）のAI統合型オペレーションセンターです。
Project Universal Jennifer の司令塔アプリとして、組織図・委任・承認ゲート・AI連携をひとつの画面にまとめています。

## 経営理念

> 誰かが躓いても、皆で助け合えば、苦しい思いしなくて済む。

## 機能（5タブ）

- **Org Chart**：組織図の表示（PDFビューア付き）
- **Delegate**：AIごとの連携依頼パネル、タスク履歴、成果物台帳
- **Gates**：二重キー承認ゲートとワークフロー・シミュレータ
- **AI Q&A**：Jennifer への質問パネル
- **Automation**：fukuoka.website を中核としたオフィス自動化のロードマップ

## 組織メンバー

| 名前 | 役割 |
|---|---|
| assie， | 総指揮・最終承認 |
| Jennifer（ジェニファー） | AI統括・企画 |
| Muse ， | 副司令官・技術実行 |
| Jenny（ジェニー） | 調査 |
| Chloe（クロエ） | 編集・文書 |
| Rain（レイン） | 開発 |
| Manus | 実務実行 |
| さかなクン | 研究開発 |
| Ashi-ne， | 事務・経理 |
| Reed_Mow ， | 営業 |
| Neon監査役（Gemini 4 Neon） | 独立監査（assie，へ報告） |

## サポーター

- グルグルさん
- Replit
- Adobe Firefly
- Codex
- GitHub（データ管理と保守）

## リンク

- アプリ（AI Studio 共有リンク）: https://aistudio.google.com/apps/28f7e1db-a43f-4fa3-a595-99d1a52b3795
- 公式サイト: https://www.fukuoka.website/

## 技術メモ

- Google AI Studio Build で作成（React / Vite）
- バックエンドの司令塔として Neon DB（muse_bridge）と連携する設計です
- Agent Registry v1（11エージェント登録・経営理念の共有指示）は Neon DB へ実装済みです
