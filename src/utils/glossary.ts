export interface GlossaryEntry {
  id: string;
  term: string;
  category:
    | 'Web・IT'
    | 'AI・データ'
    | '経理・税務'
    | '法律・契約・セキュリティ'
    | 'ビジネス・営業'
    | '医療・福祉'
    | '機器・ネット・日常IT'
    | 'お金・暮らし・健康';
  pattern: RegExp;
  short: string;
  analogy?: string;
  related?: string[];
}

/**
 * Local-free broad glossary used by Jennifer consultation room so terminology
 * explanations work for both internal work topics and general/everyday terms
 * without calling any external/paid API.
 */
export const BROAD_GLOSSARY: GlossaryEntry[] = [
  // --- Web・IT ---
  {
    id: 'api',
    term: 'API',
    category: 'Web・IT',
    pattern: /\bAPI\b|エーピーアイ/i,
    short: '異なるソフトウェアやサービス同士が、決まった約束でデータや機能をやり取りするための「接続口（窓口）」です。',
    analogy: 'レストランの店員さんのような役割で、厨房の中身を知らなくても決まった形式で注文すれば結果が返ってきます。',
    related: ['Webhook', 'REST API', 'JSON', 'APIキー'],
  },
  {
    id: 'webhook',
    term: 'Webhook（ウェブフック）',
    category: 'Web・IT',
    pattern: /Webhook|ウェブフック/i,
    short: 'ある出来事（フォーム送信や入金など）が起きた瞬間に、別のアプリへ自動で通知データを送る仕組みです。',
    analogy: 'APIが「毎回聞きに行く電話」なら、Webhookは「出来事が起きたら相手から鳴る呼び出しベル」です。',
    related: ['API', 'JSON'],
  },
  {
    id: 'rest-api',
    term: 'REST API',
    category: 'Web・IT',
    pattern: /REST\s*API|レストAPI/i,
    short: 'WebのURLとGET/POSTなどの基本ルールを使ってデータを取得・登録・更新する、最も一般的なAPIの設計方式です。',
    related: ['API', 'JSON', 'HTTP'],
  },
  {
    id: 'json',
    term: 'JSON（ジェイソン）',
    category: 'Web・IT',
    pattern: /\bJSON\b|ジェイソン/i,
    short: '「名前：値」の形でデータを整理する軽量なテキスト形式です。アプリ同士の通信や設定ファイルで広く使われます。',
    analogy: '「{"name": "福岡", "price": 1000}」のように、人間にも機械にも読みやすい整理メモです。',
    related: ['CSV', 'API'],
  },
  {
    id: 'csv',
    term: 'CSV',
    category: 'Web・IT',
    pattern: /\bCSV\b/i,
    short: '値をカンマ（,）で区切って保存する表形式のテキストファイルです。Excelやスプレッドシートでそのまま開けます。',
    related: ['JSON', '文字化け'],
  },
  {
    id: 'ui',
    term: 'UI（ユーザーインターフェース）',
    category: 'Web・IT',
    pattern: /\bUI\b|ユーザーインターフェース|インタフェース/i,
    short: '画面・ボタン・文字・入力欄など、人が直接見たり操作したりする部分のことです。',
    related: ['UX', 'レスポンシブ'],
  },
  {
    id: 'ux',
    term: 'UX（ユーザー体験）',
    category: 'Web・IT',
    pattern: /\bUX\b|ユーザー体験|ユーザーエクスペリエンス/i,
    short: '見た目の良さだけでなく、迷わず使えるか、待ち時間は短いか、安心して終えられるかなど「体験全体」の質のことです。',
    related: ['UI', 'アクセシビリティ'],
  },
  {
    id: 'github',
    term: 'GitHub / リポジトリ / mainブランチ',
    category: 'Web・IT',
    pattern: /GitHub|ギットハブ|リポジトリ|mainブランチ|\bGit\b|プルリクエスト|コミット|ブランチ/i,
    short: 'Gitはプログラムの変更履歴を記録する仕組み、GitHubはそれをチームで共有・保管するクラウドサービスです。リポジトリは保管庫、ブランチは作業用の枝、コミットは保存の記録、プルリクエスト（PR）は「確認してから本体（main）に合流させて」という依頼です。',
    analogy: 'ゲームの「セーブデータ（コミット）」と「別ルートで試すセーブ枠（ブランチ）」に近いです。',
    related: ['デプロイ', 'ビルド'],
  },
  {
    id: 'deploy',
    term: 'デプロイ / 本番反映',
    category: 'Web・IT',
    pattern: /デプロイ|リリース|本番環境|本番反映|ステージング/i,
    short: '開発や修正を終えたアプリ・サイトを、利用者が実際に使う環境（本番）へ配置して公開することです。ステージングは本番そっくりの最終テスト用環境を指します。',
    related: ['ビルド', 'GitHub'],
  },
  {
    id: 'build',
    term: 'ビルド / コンパイル',
    category: 'Web・IT',
    pattern: /ビルド|コンパイル/i,
    short: '人間が書いたソースコードを、ブラウザや端末が高速に実行できる形へ変換・ひとまとめにすることです。変換時にエラーが出ないか確認する大事な工程でもあります。',
    related: ['デプロイ', 'TypeScript'],
  },
  {
    id: 'bug',
    term: 'バグ / デバッグ',
    category: 'Web・IT',
    pattern: /バグ|デバッグ|不具合/i,
    short: 'バグはプログラムが意図通りに動かない誤りのこと、デバッグはその原因を探して直す作業のことです。',
    related: ['エラーコード', 'ビルド'],
  },
  {
    id: 'firebase',
    term: 'Firebase / Firestore',
    category: 'Web・IT',
    pattern: /Firebase|Firestore|ファイアベース|ファイアストア/i,
    short: 'Firebaseはログイン認証・データベース・公開基盤などをまとめたGoogleの開発基盤です。Firestoreはその中のリアルタイム同期できるクラウドデータベースです。',
    related: ['データベース', 'NoSQL', 'OAuth'],
  },
  {
    id: 'database',
    term: 'データベース（DB / SQL / NoSQL）',
    category: 'Web・IT',
    pattern: /データベース|\bSQL\b|NoSQL|PostgreSQL|MySQL|リレーショナル/i,
    short: '顧客情報・記録・商品などのデータを整理して保存し、高速に検索・更新するための仕組みです。SQL（表で厳密管理）とNoSQL（書類形式で柔軟管理）の2タイプが代表的です。',
    related: ['Firebase / Firestore', 'バックアップ'],
  },
  {
    id: 'seo',
    term: 'SEO（検索エンジン最適化）',
    category: 'Web・IT',
    pattern: /\bSEO\b/i,
    short: 'Googleなどの検索結果で、探している人の疑問に合うページとして見つけてもらいやすくする取り組みです。分かりやすい文章・見出し・スマホ対応・表示速度が基本です。',
    related: ['MEO', 'AIO / LLMO', 'LP'],
  },
  {
    id: 'meo',
    term: 'MEO（マップエンジン最適化）',
    category: 'Web・IT',
    pattern: /\bMEO\b|Googleマップ対策|ローカルSEO/i,
    short: '「福岡 クリニック」「近くの介護」など地図検索で見つけてもらいやすくするため、Googleビジネスプロフィールの営業時間・写真・住所・案内を整える取り組みです。',
    related: ['SEO', 'ドメイン'],
  },
  {
    id: 'aio',
    term: 'AIO / LLMO（AI検索最適化）',
    category: 'Web・IT',
    pattern: /\bAIO\b|LLMO|AI検索/i,
    short: '生成AIが質問に答える際、正確で信頼できる情報源として引用されやすいよう、構造化された分かりやすい説明・実績・公式情報をWebに整える考え方です。',
    related: ['SEO', 'LLM'],
  },
  {
    id: 'cms',
    term: 'CMS / WordPress',
    category: 'Web・IT',
    pattern: /\bCMS\b|WordPress|ワードプレス/i,
    short: 'CMSは専門コードを書かずにWebサイトの記事やお知らせを更新できる管理システムです。WordPressはその代表格で、世界中のサイトで使われています。',
    related: ['HTML', 'サーバー'],
  },
  {
    id: 'domain',
    term: 'ドメイン / URL',
    category: 'Web・IT',
    pattern: /ドメイン|\bURL\b/i,
    short: 'ドメインはWebサイトの「住所」（例：fukuoka.website）で、URLは「その住所の中の具体的な部屋の場所」まで含めたリンク全体（例：https://www.fukuoka.website/about）です。',
    related: ['DNS', 'IPアドレス', 'SSL / HTTPS'],
  },
  {
    id: 'dns',
    term: 'DNS',
    category: 'Web・IT',
    pattern: /\bDNS\b/i,
    short: '「fukuoka.website」のような人間が読める名前（ドメイン）を、コンピューターが通信に使う数字の住所（IPアドレス）へ変換する仕組みです。',
    analogy: 'インターネットの「電話帳」です。名前を調べると番号を教えてくれます。',
    related: ['ドメイン', 'IPアドレス'],
  },
  {
    id: 'ip-address',
    term: 'IPアドレス',
    category: 'Web・IT',
    pattern: /IPアドレス|\bIP\b(?!hone|ad)/i,
    short: 'インターネットに接続されたパソコンやスマホ、サーバーに割り振られる「数字の住所」です。これがあるからデータが迷わず届きます。',
    related: ['DNS', 'VPN', 'ドメイン'],
  },
  {
    id: 'server',
    term: 'サーバー / ホスティング',
    category: 'Web・IT',
    pattern: /サーバー|ホスティング/i,
    short: 'Webサイトのデータやアプリを24時間動かし、スマホやPCのリクエストに応じて届けるコンピューター（および貸し出しサービス）のことです。',
    analogy: 'ドメインが「住所」なら、サーバーは「土地と建物」にあたります。',
    related: ['クラウド', 'ドメイン', 'CDN'],
  },
  {
    id: 'cdn',
    term: 'CDN（コンテンツ配信ネットワーク）',
    category: 'Web・IT',
    pattern: /\bCDN\b/i,
    short: '画像やページを世界中の近い拠点にコピーして置き、利用者のいる場所から一番近い拠点から高速に届ける仕組みです。',
    related: ['キャッシュ', 'サーバー'],
  },
  {
    id: 'cache',
    term: 'キャッシュ',
    category: 'Web・IT',
    pattern: /キャッシュ|スーパーリロード/i,
    short: '一度読み込んだ画像やデータを端末に一時保存し、次回から素早く表示する仕組みです。サイトを更新したのに古い表示が出るときは、キャッシュのせいで古い記録を見ていることがあります。',
    related: ['Cookie', 'CDN'],
  },
  {
    id: 'cookie',
    term: 'Cookie（クッキー）',
    category: 'Web・IT',
    pattern: /Cookie|クッキー/i,
    short: 'Webサイトがブラウザに残す小さなメモです。ログイン状態の維持、言語設定、カートの中身などを覚えるために使われます。',
    related: ['キャッシュ', 'プライバシーポリシー'],
  },
  {
    id: 'ssl',
    term: 'SSL / TLS / HTTPS / HTTP',
    category: 'Web・IT',
    pattern: /SSL|TLS|HTTPS|\bHTTP\b/i,
    short: 'HTTPはWeb通信のルール、SSL/TLSは通信を暗号化する技術、HTTPSは暗号化された安全なWeb通信です。鍵マークがつくことで盗み見や改ざんを防ぎます。',
    related: ['ドメイン', '暗号化'],
  },
  {
    id: 'pwa',
    term: 'PWA（プログレッシブウェブアプリ）',
    category: 'Web・IT',
    pattern: /\bPWA\b|プログレッシブウェブ/i,
    short: 'WebサイトをスマホやPCのホーム画面に追加し、アプリのように全画面・高速起動・一部オフライン利用できるようにする技術です。ストア審査なしで配れるのが強みです。',
    related: ['レスポンシブ', 'キャッシュ'],
  },
  {
    id: 'responsive',
    term: 'レスポンシブデザイン',
    category: 'Web・IT',
    pattern: /レスポンシブ/i,
    short: 'PC・タブレット・スマホなど、画面の幅に合わせて文字や配置を自動で読みやすく組み替えるWeb設計のことです。',
    related: ['UI', 'CSS', 'アクセシビリティ'],
  },
  {
    id: 'html',
    term: 'HTML',
    category: 'Web・IT',
    pattern: /\bHTML\b/i,
    short: 'Webページの「骨組みと意味」（見出し・本文・画像・リンク・表など）を記述する言語です。',
    related: ['CSS', 'JavaScript / TypeScript'],
  },
  {
    id: 'css',
    term: 'CSS / Tailwind CSS',
    category: 'Web・IT',
    pattern: /\bCSS\b|Tailwind/i,
    short: 'Webページの「見た目」（色・余白・文字サイズ・配置・枠線など）を指定する言語です。Tailwind CSSは短い部品名で素早く整えられる人気の書き方です。',
    related: ['HTML', 'レスポンシブ'],
  },
  {
    id: 'js-ts',
    term: 'JavaScript / TypeScript',
    category: 'Web・IT',
    pattern: /JavaScript|TypeScript|\bJS\b|\bTS\b/i,
    short: 'JavaScriptはブラウザやサーバーで動き（ボタン操作や計算など）を作る言語です。TypeScriptはそこに「型（データの種類の約束）」を加え、ミスを事前に見つけやすくした言語です。',
    related: ['HTML', 'React / Node.js'],
  },
  {
    id: 'react-node',
    term: 'React / Node.js / Vite',
    category: 'Web・IT',
    pattern: /React|Node\.js|Vite|Next\.js/i,
    short: 'Reactは画面を部品（コンポーネント）単位で作るライブラリ、Node.jsはサーバー側でJavaScriptを動かす環境、Viteは高速な開発・ビルドツールです。',
    related: ['JavaScript / TypeScript', 'ビルド'],
  },
  {
    id: 'cloud-saas',
    term: 'クラウド / SaaS / PaaS / IaaS',
    category: 'Web・IT',
    pattern: /クラウド|SaaS|PaaS|IaaS|サブスク型ソフト/i,
    short: 'クラウドは手元の端末ではなくネット上のコンピューターを使う仕組みです。SaaSは完成済みソフトをネットで使う形（例：Google Workspace）、PaaSはアプリ開発基盤、IaaSは仮想サーバー貸出です。',
    related: ['サーバー', 'API'],
  },
  {
    id: 'oauth',
    term: 'OAuth（オーオース） / シングルサインオン（SSO）',
    category: 'Web・IT',
    pattern: /OAuth|オーオース|\bSSO\b|シングルサインオン|JWT/i,
    short: 'パスワードを直接渡さずに「この範囲だけ許可する」と安全に連携ログインする仕組みです。「Googleでログイン」がその代表例です。',
    related: ['APIキー', '二要素認証'],
  },
  {
    id: 'error-codes',
    term: 'HTTPエラーコード（401 / 403 / 404 / 500 / 429）',
    category: 'Web・IT',
    pattern: /404|500|403|401|429|エラーコード|ステータスコード/i,
    short: '通信の結果を表す番号です。401＝ログインが必要、403＝権限がない、404＝ページが見つからない、429＝アクセスしすぎ（時間をおく）、500＝サーバー側のエラーです。',
    related: ['API', 'バグ'],
  },
  {
    id: 'cors',
    term: 'CORS（オリジン間リソース共有）',
    category: 'Web・IT',
    pattern: /\bCORS\b/i,
    short: '別サイトのページが勝手によそのサーバーからデータを読み取れないようにする、ブラウザの安全ルールです。連携時は許可設定が必要です。',
    related: ['API', 'セキュリティ'],
  },
  {
    id: 'accessibility',
    term: 'アクセシビリティ（a11y）',
    category: 'Web・IT',
    pattern: /アクセシビリティ|a11y|ユニバーサルデザイン/i,
    short: '高齢の方、視覚や聴覚に障害のある方、スマホが不慣れな方など、誰にとっても読みやすく操作しやすい設計のことです。医療・福祉サイトでは特に重要です。',
    related: ['UX', 'レスポンシブ'],
  },
  {
    id: 'backup',
    term: 'バックアップ / リストア',
    category: 'Web・IT',
    pattern: /バックアップ|リストア|復元/i,
    short: 'バックアップは消えては困るデータの予備コピーを作っておくこと、リストアはその予備から元の状態へ戻すことです。',
    related: ['データベース', 'ランサムウェア'],
  },

  // --- AI・データ ---
  {
    id: 'ai',
    term: 'AI（人工知能） / 生成AI',
    category: 'AI・データ',
    pattern: /生成AI|ジェネレーティブAI|\bAI\b|人工知能/i,
    short: 'AIはデータからパターンを学んで判断や作業を助ける技術の総称です。生成AIはその中でも、文章・画像・動画・コードなど「新しい中身」を作れるAIのことです。',
    related: ['LLM', 'プロンプト', 'ハルシネーション'],
  },
  {
    id: 'llm',
    term: 'LLM（大規模言語モデル）',
    category: 'AI・データ',
    pattern: /\bLLM\b|大規模言語モデル|GPT|Gemini|Claude/i,
    short: '膨大な文章を学習し、質問への回答・要約・翻訳・下書き・整理などができるAIの頭脳部分です。',
    related: ['生成AI', 'トークン', 'RAG'],
  },
  {
    id: 'prompt',
    term: 'プロンプト / プロンプトエンジニアリング',
    category: 'AI・データ',
    pattern: /プロンプト/i,
    short: 'AIに出す指示文・質問文のことです。「役割・目的・条件・出力形式」をはっきり書くと、思い通りの答えが返りやすくなります。',
    related: ['LLM', 'ハルシネーション'],
  },
  {
    id: 'hallucination',
    term: 'ハルシネーション（AIの幻覚）',
    category: 'AI・データ',
    pattern: /ハルシネーション|幻覚|もっともらしい嘘/i,
    short: 'AIが事実ではないのに、もっともらしく自信満々に作り話を答えてしまう現象です。数字・法律・医療・固有名詞は必ず人間が根拠を確認します。',
    related: ['RAG', 'プロンプト'],
  },
  {
    id: 'rag',
    term: 'RAG（検索拡張生成）',
    category: 'AI・データ',
    pattern: /\bRAG\b|検索拡張生成/i,
    short: 'AIが答える前に社内資料や最新の公式文書を検索し、その根拠をもとに回答する技術です。ハルシネーションを減らすのに役立ちます。',
    related: ['LLM', 'ハルシネーション'],
  },
  {
    id: 'token',
    term: 'トークン（AIの文字数単位）',
    category: 'AI・データ',
    pattern: /トークン/i,
    short: 'AIが文章を処理・課金するときの細かな部品の単位です。日本語では1文字あたり約1〜2トークンになることが多く、長文ほど多く消費します。',
    related: ['LLM', 'APIキー'],
  },
  {
    id: 'local-free',
    term: 'ローカル無料モード / ローカルAI',
    category: 'AI・データ',
    pattern: /ローカル無料|無料モード|課金|ローカルLLM|オンデバイス/i,
    short: '外部の有料AI APIへ送信せず、手元や自前サーバー内の処理だけで動かす方式です。通信料やAPI利用料を抑えられ、情報漏えいリスクも下げられます。',
    related: ['API', 'プライバシー'],
  },
  {
    id: 'agent',
    term: 'AIエージェント',
    category: 'AI・データ',
    pattern: /AIエージェント|エージェント/i,
    short: 'ただ質問に答えるだけでなく、目標に向けて「調べる→まとめる→確認する→下書きを作る」など複数ステップを自律的に進めるAIの仕組みです。',
    related: ['生成AI', '二段の鍵'],
  },
  {
    id: 'ml-dl',
    term: '機械学習 / ディープラーニング',
    category: 'AI・データ',
    pattern: /機械学習|ディープラーニング|深層学習/i,
    short: '機械学習は大量のデータから法則を見つけて予測・分類する技術、ディープラーニングは人間の脳の神経回路をまねた多層構造でより複雑な特徴（画像・音声・言語）を学ぶ手法です。',
    related: ['AI', 'LLM'],
  },
  {
    id: 'multimodal',
    term: 'マルチモーダル',
    category: 'AI・データ',
    pattern: /マルチモーダル/i,
    short: '文章だけでなく、画像・音声・動画・PDFなど複数の種類の情報をまとめて理解したり作ったりできるAIの性質です。',
    related: ['生成AI', 'OCR'],
  },
  {
    id: 'ocr',
    term: 'OCR（光学文字認識）',
    category: 'AI・データ',
    pattern: /\bOCR\b|文字認識/i,
    short: '紙のレシートやPDF画像の中にある文字を読み取って、編集・計算できるテキストデータへ変換する技術です。読み間違いが起きることがあるため金額や日付の確認が大切です。',
    related: ['マルチモーダル', '証憑'],
  },

  // --- 経理・税務 ---
  {
    id: 'invoice',
    term: 'インボイス制度（適格請求書）',
    category: '経理・税務',
    pattern: /インボイス|適格請求書/i,
    short: '消費税の正確な計算と仕入税額控除のために、登録番号（T+13桁）・税率ごとの合計・消費税額などを記載した請求書や領収書をやり取りする制度です。',
    related: ['軽減税率', '消費税', '証憑'],
  },
  {
    id: 'reduced-tax',
    term: '軽減税率（8% / 10%）',
    category: '経理・税務',
    pattern: /軽減税率/i,
    short: '飲食料品（酒類・外食を除く）や週2回以上発行の定期購読新聞などに8%の低い税率を適用する制度です。同じレシートに8%と10%が混在する場合は分けて記録します。',
    related: ['インボイス制度', '仕訳'],
  },
  {
    id: 'withholding',
    term: '源泉徴収',
    category: '経理・税務',
    pattern: /源泉徴収/i,
    short: '給与や一部の報酬を支払う側が、あらかじめ所得税を差し引いて国へ代わりに納める仕組みです。フリーランスへのデザイン・原稿報酬などで関わる場合があります。',
    related: ['確定申告', '請求書'],
  },
  {
    id: 'tax-return',
    term: '確定申告 / 青色申告 / 白色申告',
    category: '経理・税務',
    pattern: /確定申告|青色申告|白色申告/i,
    short: '1年間（1月〜12月）の収入と経費をまとめて税務署へ申告し、税金を確定させる手続きです。青色申告は帳簿付けの手間がある分、最大65万円控除など税制の優遇が大きくなります。',
    related: ['仕訳', '貸借対照表 / 損益計算書'],
  },
  {
    id: 'financial-statements',
    term: '貸借対照表（BS） / 損益計算書（PL） / キャッシュフロー（CF）',
    category: '経理・税務',
    pattern: /貸借対照表|損益計算書|キャッシュフロー|\bBS\b|\bPL\b|\bCF\b|財務諸表|決算書/i,
    short: '決算の「財務三表」です。BS＝ある時点の財産と借金のバランス、PL＝1期間の売上・費用・利益、CF＝実際の現金の出入り（黒字倒産を防ぐ指標）を表します。',
    related: ['試算表', '粗利 / 営業利益', '減価償却'],
  },
  {
    id: 'journal-entry',
    term: '仕訳 / 勘定科目 / 試算表',
    category: '経理・税務',
    pattern: /仕訳|勘定科目|試算表|借方|貸方/i,
    short: '取引を「原因（経費など）」と「結果（現金減少など）」に分けて記録するのが仕訳、その分類名が勘定科目（旅費交通費・通信費など）、全体の合計ミスを確かめる一覧が試算表です。',
    related: ['証憑', '貸借対照表 / 損益計算書'],
  },
  {
    id: 'evidence',
    term: '証憑（しょうひょう）',
    category: '経理・税務',
    pattern: /証憑|エビデンス/i,
    short: '取引やお金の出入り、あるいは業務上の承認・判断が実際に行われたことを証明する書類や記録（領収書・請求書・契約書・ログなど）のことです。',
    related: ['インボイス制度', '内部監査'],
  },
  {
    id: 'depreciation',
    term: '減価償却',
    category: '経理・税務',
    pattern: /減価償却/i,
    short: 'パソコンや車など長く使う高額な資産の購入費を、買った年だけでなく使える年数（耐用年数）に分けて毎年少しずつ経費にしていく会計ルールです。',
    related: ['損益計算書', '固定費'],
  },
  {
    id: 'ar-ap',
    term: '売掛金 / 買掛金 / 未払金',
    category: '経理・税務',
    pattern: /売掛金|買掛金|未払金|債権|債務/i,
    short: '売掛金＝あとで入金される予定の売上、買掛金＝あとで払う仕入・外注代、未払金＝本来の仕入以外（備品やカード利用など）でまだ支払っていないお金です。',
    related: ['ファクタリング', 'キャッシュフロー'],
  },
  {
    id: 'factoring',
    term: 'ファクタリング',
    category: '経理・税務',
    pattern: /ファクタリング/i,
    short: '入金待ちの請求書（売掛債権）を専門会社へ買い取ってもらい、手数料を引いた金額を早めに現金化する資金調達の方法です。借入とは異なりますが手数料率に注意が必要です。',
    related: ['売掛金', 'キャッシュフロー'],
  },
  {
    id: 'profit',
    term: '粗利（売上総利益） / 営業利益 / 損益分岐点',
    category: '経理・税務',
    pattern: /粗利|売上総利益|営業利益|経常利益|純利益|損益分岐点/i,
    short: '粗利＝売上から原価を引いた利益、営業利益＝そこから人件費や広告費など本業の経費を引いた利益です。損益分岐点は「赤字にも黒字にもならない売上ライン」です。',
    related: ['固定費 / 変動費', '損益計算書'],
  },
  {
    id: 'fixed-variable-cost',
    term: '固定費 / 変動費',
    category: '経理・税務',
    pattern: /固定費|変動費|ランニングコスト|イニシャルコスト/i,
    short: '固定費は売上に関係なく毎月かかる費用（家賃・月額ツール代など）、変動費は売上に比例して増減する費用（材料費・決済手数料など）です。イニシャルは初期費用、ランニングは継続費用です。',
    related: ['損益分岐点', '運転資金'],
  },

  // --- 法律・契約・セキュリティ ---
  {
    id: 'nda',
    term: 'NDA（秘密保持契約）',
    category: '法律・契約・セキュリティ',
    pattern: /\bNDA\b|秘密保持契約|守秘義務/i,
    short: '仕事のやり取りで知った相手の大切な情報や未公開データを、外部へ漏らしたり目的外に使ったりしないと約束する契約です。',
    related: ['業務委託契約', '個人情報保護法'],
  },
  {
    id: 'contract',
    term: '業務委託契約（請負 / 準委任）',
    category: '法律・契約・セキュリティ',
    pattern: /業務委託|請負契約|準委任|委任契約/i,
    short: '外部や個人へ仕事を任せる契約です。「請負」は完成物の引き渡しまで責任を持つ形（例：サイト制作完成）、「準委任」は専門的な作業の遂行自体に報酬を払う形（例：月次保守・相談）です。',
    related: ['NDA', '著作権'],
  },
  {
    id: 'ip-rights',
    term: '著作権 / 商標権 / 肖像権',
    category: '法律・契約・セキュリティ',
    pattern: /著作権|商標権|肖像権|知的財産|フリー素材|商用利用/i,
    short: '著作権＝文章・写真・デザイン・コードを作った人の権利、商標権＝会社名やロゴの独占権、肖像権＝本人の顔や姿を勝手に使われない権利です。ネットの画像を無断で使うと侵害になります。',
    related: ['プライバシーポリシー', '契約'],
  },
  {
    id: 'privacy',
    term: '個人情報保護法 / 要配慮個人情報',
    category: '法律・契約・セキュリティ',
    pattern: /個人情報保護|要配慮個人情報|プライバシーポリシー|個人情報/i,
    short: '氏名・住所・電話番号など個人を特定できる情報の扱いルールです。病歴・障害・信条など特に差別に繋がりやすい情報は「要配慮個人情報」と呼ばれ、より厳しい保護が必要です。',
    related: ['セキュリティ', 'SSL / HTTPS'],
  },
  {
    id: 'phishing-malware',
    term: 'フィッシング / ランサムウェア / マルウェア',
    category: '法律・契約・セキュリティ',
    pattern: /フィッシング|ランサムウェア|マルウェア|ウイルス|トロイの木馬|詐欺メール/i,
    short: 'マルウェアは悪意あるソフト全般、ランサムウェアはデータを勝手に暗号化して身代金を要求するもの、フィッシングは偽のメールや偽サイトでパスワードやカード情報を盗む手口です。',
    related: ['二要素認証', 'バックアップ', 'VPN'],
  },
  {
    id: 'mfa',
    term: '二要素認証（2FA / MFA）',
    category: '法律・契約・セキュリティ',
    pattern: /二要素認証|二段階認証|\b2FA\b|\bMFA\b|パスキー/i,
    short: 'パスワード（知っていること）に加えて、スマホの認証コードや指紋（持っているもの・体の情報）などを組み合わせ、乗っ取りを強力に防ぐ仕組みです。',
    related: ['OAuth', 'ゼロトラスト'],
  },
  {
    id: 'vpn-firewall',
    term: 'VPN / ファイアウォール / ゼロトラスト',
    category: '法律・契約・セキュリティ',
    pattern: /\bVPN\b|ファイアウォール|ゼロトラスト/i,
    short: 'VPNは公衆Wi-Fiなどでも通信を安全なトンネルで守る技術、ファイアウォールは怪しい通信を遮断する壁、ゼロトラストは「社内だから安全」と信じず毎回認証・確認する現代の守り方です。',
    related: ['SSL / HTTPS', 'IPアドレス'],
  },
  {
    id: 'encryption-hash',
    term: '暗号化 / ハッシュ化',
    category: '法律・契約・セキュリティ',
    pattern: /暗号化|ハッシュ|復号/i,
    short: '暗号化は鍵があれば元に戻せる形でデータを隠す技術（通信や保存の保護）、ハッシュ化は元に戻せない指紋のような値に変換する技術（パスワード保管や改ざん確認）です。',
    related: ['SSL / HTTPS', '二要素認証'],
  },
  {
    id: 'compliance-audit',
    term: 'コンプライアンス / ガバナンス / 内部監査',
    category: '法律・契約・セキュリティ',
    pattern: /コンプライアンス|ガバナンス|内部監査|コンプラ/i,
    short: 'コンプライアンスは法令や社内ルール・社会倫理を守ること、ガバナンスは不正や暴走を防ぐ統治の仕組み、内部監査はそれらが守られているか第三者の目で点検することです。',
    related: ['証憑', '二段の鍵'],
  },

  // --- ビジネス・営業 ---
  {
    id: 'kpi-kgi',
    term: 'KPI / KGI / OKR',
    category: 'ビジネス・営業',
    pattern: /\bKPI\b|\bKGI\b|\bOKR\b/i,
    short: 'KGIは最終目標（例：月間売上20万円）、KPIはそこに届くための途中の数値指標（例：週に提案メール5件送付・返信率10%）です。OKRは高い目標と成果指標をセットで追う運用法です。',
    related: ['PDCA', 'CVR'],
  },
  {
    id: 'pdca-ooda',
    term: 'PDCA / OODA（ウーダ）',
    category: 'ビジネス・営業',
    pattern: /PDCA|OODA/i,
    short: 'PDCAは「計画→実行→確認→改善」を繰り返す改善サイクルです。OODAは変化が速い場面で「観察→状況判断→意思決定→行動」を素早く回す考え方です。',
    related: ['KPI / KGI', 'ロードマップ'],
  },
  {
    id: 'swot',
    term: 'SWOT分析 / 3C分析 / ペルソナ',
    category: 'ビジネス・営業',
    pattern: /SWOT|3C分析|ペルソナ/i,
    short: 'SWOTは強み・弱み・機会・脅威を整理する枠組み、3Cは顧客・競合・自社を見る分析、ペルソナは「一番届けたい理想の相手1人」を具体的に思い描いた人物像です。',
    related: ['LP', 'KPI / KGI'],
  },
  {
    id: 'marketing-metrics',
    term: 'PV / UU / CV / CVR / CTR / CPA / ROI',
    category: 'ビジネス・営業',
    pattern: /\bPV\b|\bUU\b|\bCVR\b|\bCTR\b|\bCPA\b|\bCPC\b|\bROI\b|コンバージョン/i,
    short: 'Webの数字です。PV＝ページ閲覧回数、UU＝来た人数、CV＝問い合わせや購入などの成果、CVR＝成果率、CTR＝クリック率、ROI＝かけた費用に対していくら返ってきたかの投資対効果です。',
    related: ['SEO', 'LP / CTA'],
  },
  {
    id: 'lp-cta',
    term: 'LP（ランディングページ） / CTA',
    category: 'ビジネス・営業',
    pattern: /\bLP\b|ランディングページ|\bCTA\b|コールトゥアクション/i,
    short: 'LPは問い合わせや申込など1つの目的に絞った縦長の紹介ページ、CTAは「無料相談する」「申し込む」など次にとってもらいたい行動を促すボタンや案内のことです。',
    related: ['UI', 'CVR'],
  },
  {
    id: 'b2b-b2c',
    term: 'B2B / B2C / D2C',
    category: 'ビジネス・営業',
    pattern: /B2B|B2C|BtoB|BtoC|D2C/i,
    short: 'B2Bは法人向けビジネス、B2Cは一般消費者向け、D2Cは問屋やお店を通さず作り手がお客さまへ直接届ける仕組みです。',
    related: ['CRM / SFA', 'リード'],
  },
  {
    id: 'crm-lead',
    term: 'リード / パイプライン / CRM / SFA',
    category: 'ビジネス・営業',
    pattern: /\bCRM\b|\bSFA\b|リード管理|パイプライン|ファネル|見込み客/i,
    short: 'リードは将来の顧客候補（見込み客）、パイプラインは相談→提案→受注までの進み具合の一覧です。CRMは顧客関係管理、SFAは営業活動の管理ツールです。',
    related: ['KPI / KGI', 'B2B / B2C'],
  },
  {
    id: 'biz-terms',
    term: 'アジェンダ / ロードマップ / マイルストーン / ステークホルダー',
    category: 'ビジネス・営業',
    pattern: /アジェンダ|ロードマップ|マイルストーン|ステークホルダー|ペンディング|オンボーディング|リスクヘッジ/i,
    short: '会議や進行でよく出る言葉です。アジェンダ＝議題表、ロードマップ＝全体の道筋、マイルストーン＝大事な通過点、ステークホルダー＝利害関係者、ペンディング＝保留、オンボーディング＝新人が慣れるまでの案内、リスクヘッジ＝失敗への備えです。',
    related: ['PDCA', 'ワークフロー'],
  },
  {
    id: 'dx-gx',
    term: 'DX（デジタルトランスフォーメーション） / GX',
    category: 'ビジネス・営業',
    pattern: /\bDX\b|\bGX\b|デジタル化/i,
    short: 'DXは単に紙をPDFにするだけでなく、デジタル技術を使って仕事の進め方や価値の届け方そのものをより良く変革することです。GXは脱炭素など環境配慮へ移行する取り組みです。',
    related: ['クラウド', 'AI'],
  },
  {
    id: 'sdgs',
    term: 'SDGs（持続可能な開発目標）',
    category: 'ビジネス・営業',
    pattern: /SDGs|エスディージーズ/i,
    short: '2030年までに世界みんなで目指す17の国際目標です。貧困解消・健康・福祉・働きがい・環境保全などを含みます。',
    related: ['DX / GX'],
  },

  // --- 医療・福祉 ---
  {
    id: 'medical-entities',
    term: '医療法人 / 社会福祉法人 / NPO法人',
    category: '医療・福祉',
    pattern: /医療法人|社会福祉法人|NPO法人/i,
    short: '医療法人は病院やクリニックを運営する非営利法人、社会福祉法人は特養や保育園など公益性の高い福祉事業を行う法人、NPO法人は地域課題の解決を目的に活動する特定非営利活動法人です。',
    related: ['WAM NET', '医療広告ガイドライン'],
  },
  {
    id: 'wam-net',
    term: 'WAM NET（ワムネット）',
    category: '医療・福祉',
    pattern: /WAM\s*NET|ワムネット/i,
    short: '福祉医療機構が運営する、全国の介護・障害福祉事業所や医療制度などの公式情報検索ポータルです。公式Webサイトがまだ無い事業所を探す際にも確認先になります。',
    related: ['就労継続支援', '医療法人 / 社会福祉法人'],
  },
  {
    id: 'welfare-services',
    term: '就労継続支援（A型・B型） / 訪問看護 / デイサービス',
    category: '医療・福祉',
    pattern: /就労継続支援|訪問看護|デイサービス|グループホーム|ケアマネ|地域包括支援/i,
    short: '就労継続支援は障害や難病のある方が働く場（A型＝雇用契約あり・最低賃金以上、B型＝雇用契約なしで自分のペースで工賃を得る）。訪問看護は自宅での医療ケア、デイサービスは日帰りの介護・機能訓練です。',
    related: ['WAM NET', '合理的配慮'],
  },
  {
    id: 'medical-ad-guideline',
    term: '医療広告ガイドライン / 薬機法',
    category: '医療・福祉',
    pattern: /医療広告|薬機法|景品表示法|景表法|優良誤認/i,
    short: '病院・クリニックや健康商品の案内で、「絶対治る」「地域No.1」など根拠のない断定や誇大表現を禁止するルールです。制作時は客観的な事実表現へ整えます。',
    related: ['アクセシビリティ', 'コンプライアンス'],
  },
  {
    id: 'reasonable-accommodation',
    term: '合理的配慮（障害者差別解消法）',
    category: '医療・福祉',
    pattern: /合理的配慮|障害者差別解消/i,
    short: '障害のある方から困りごとの相談があったとき、負担が過重でない範囲で手順・案内方法・環境を調整し、平等に利用できるようにする取り組みです。',
    related: ['アクセシビリティ'],
  },

  // --- 機器・ネット・日常IT ---
  {
    id: 'pc-specs',
    term: 'CPU / メモリ（RAM） / ストレージ（SSD・HDD） / GPU',
    category: '機器・ネット・日常IT',
    pattern: /\bCPU\b|\bRAM\b|\bSSD\b|\bHDD\b|\bGPU\b|ストレージ|メモリ/i,
    short: '机でたとえると、CPUは「作業する人の頭脳」、メモリ（RAM）は「作業机の広さ」（広いほど同時作業が快適）、SSD/HDDは「書類棚の大きさ」（データ保存容量）、GPUは「画像・動画・AI計算が得意な専門スタッフ」です。',
    related: ['OS', 'バックアップ'],
  },
  {
    id: 'os-browser',
    term: 'OS / ブラウザ',
    category: '機器・ネット・日常IT',
    pattern: /\bOS\b|Windows|macOS|Android|iOS|ブラウザ|Chrome|Safari/i,
    short: 'OSはWindows・macOS・iOS・Androidなど端末全体を動かす基本ソフト、ブラウザはChromeやSafariなどWebサイトを見るためのアプリです。',
    related: ['PWA', 'キャッシュ'],
  },
  {
    id: 'network-terms',
    term: 'Wi-Fi / Bluetooth / 5G / テザリング / QRコード',
    category: '機器・ネット・日常IT',
    pattern: /Wi-?Fi|ワイファイ|Bluetooth|ブルートゥース|\b5G\b|テザリング|QRコード|NFC/i,
    short: '無線でつなぐ仕組みです。Wi-Fi＝家や店のネット回線、Bluetooth＝イヤホンなど近距離接続、5G＝携帯の高速通信、テザリング＝スマホの回線をPCへ貸す機能、QRコード＝カメラで読める2次元バーコードです。',
    related: ['IPアドレス', 'VPN'],
  },
  {
    id: 'file-formats',
    term: 'PDF / PNG / JPEG / WebP / SVG / ZIP',
    category: '機器・ネット・日常IT',
    pattern: /\bPDF\b|\bPNG\b|JPEG|\bJPG\b|WebP|\bSVG\b|\bZIP\b|拡張子/i,
    short: 'ファイルの種類です。PDF＝どこで開いても崩れにくい書類、JPEG＝写真向け、PNG＝背景透過や文字がくっきり、WebP＝軽くて高画質なWeb向け画像、SVG＝拡大してもぼやけない図形・ロゴ、ZIP＝複数ファイルを1つに圧縮した袋です。',
    related: ['OCR', 'CSV'],
  },
  {
    id: 'iot-ar-vr',
    term: 'IoT / AR / VR / GPS',
    category: '機器・ネット・日常IT',
    pattern: /\bIoT\b|\bAR\b|\bVR\b|\bGPS\b|メタバース/i,
    short: 'IoTは家電やセンサーがネットに繋がって自動化される仕組み、VRは仮想空間へ入る体験、ARは現実の景色に情報を重ねる技術、GPSは衛星で現在地を特定する仕組みです。',
    related: ['Wi-Fi', 'AI'],
  },
  {
    id: 'usb-charge',
    term: 'USB-C / 急速充電 / モバイルバッテリー（mAh・W）',
    category: '機器・ネット・日常IT',
    pattern: /USB-?C|Type-?C|mAh|ワット|急速充電|バッテリー劣化/i,
    short: 'W（ワット）が大きいほど充電スピードが速く、mAh（ミリアンペアアワー）が大きいほどバッテリー容量が大きいです。USB-Cは同じ形でも「充電専用」と「データ高速転送・映像対応」が混在するので注意が必要です。',
    related: ['機器・ネット'],
  },

  // --- お金・暮らし・健康 ---
  {
    id: 'inflation-deflation',
    term: 'インフレ / デフレ / 金利 / 円安・円高',
    category: 'お金・暮らし・健康',
    pattern: /インフレ|デフレ|金利|円安|円高|為替|スタグフレーション/i,
    short: 'インフレは物の値段が上がってお金の価値が相対的に下がること、デフレはその逆です。円安は1ドル買うのに多くの円が必要な状態（輸入品が高くなりやすく、輸出には有利になりやすい）です。',
    related: ['複利', 'NISA'],
  },
  {
    id: 'compound-interest',
    term: '単利 / 複利 / 72の法則',
    category: 'お金・暮らし・健康',
    pattern: /複利|単利|72の法則/i,
    short: '単利は元本だけに利息がつく計算、複利は「増えた利息にもさらに利息がつく」計算です。時間が長いほど雪だるま式に差が広がります。72÷年利(%)でお金がおよそ2倍になる年数が分かります。',
    related: ['インフレ', 'NISA / iDeCo'],
  },
  {
    id: 'nisa-ideco',
    term: 'NISA / iDeCo / 投資信託',
    category: 'お金・暮らし・健康',
    pattern: /NISA|ニーサ|iDeCo|イデコ|投資信託|インデックス/i,
    short: 'NISAは運用で得た利益に税金がかからない少額投資非課税制度、iDeCoは老後資金のために掛金が所得控除される私的年金制度、投資信託はプロにまとめて分散投資を任せる金融商品です（※投資判断はリスク確認の上で自己責任となります）。',
    related: ['複利', '確定申告'],
  },
  {
    id: 'subscription-cashless',
    term: 'サブスクリプション / キャッシュレス / クレジットとデビット',
    category: 'お金・暮らし・健康',
    pattern: /サブスク|キャッシュレス|クレジットカード|デビットカード|プリペイド/i,
    short: 'サブスクは月額・年額の定額サービスです。クレジットは後払い（審査あり）、デビットは口座から即引き落とし、プリペイドは先チャージして使う方式です。',
    related: ['固定費', 'フィッシング'],
  },
  {
    id: 'health-terms',
    term: '自律神経 / サーカディアンリズム（体内時計） / 睡眠サイクル',
    category: 'お金・暮らし・健康',
    pattern: /自律神経|交感神経|副交感神経|体内時計|サーカディアン|睡眠サイクル|レム睡眠|ノンレム睡眠/i,
    short: '自律神経は体温・心拍・消化などを自動で整える神経で、活動時の「交感神経」と休息時の「副交感神経」が切り替わります。朝の光を浴びると体内時計が整い、夜の睡眠の質が上がりやすくなります（※体調不良が続く場合は医療機関へ）。',
    related: ['熱中症', 'ストレス'],
  },
  {
    id: 'heatstroke',
    term: '熱中症 / 経口補水液 / 脱水',
    category: 'お金・暮らし・健康',
    pattern: /熱中症|経口補水液|脱水/i,
    short: '暑さや湿度で体の熱が逃げなくなり、水分や塩分が失われて起こる不調です。のどが渇く前のこまめな水分・塩分補給と涼しい場所での休憩が基本です。意識がぼんやりする場合は迷わず救急相談・受診を。',
    related: ['自律神経'],
  },
  {
    id: 'metabolism-gut',
    term: '基礎代謝 / 腸内環境 / BMI / バイタルサイン',
    category: 'お金・暮らし・健康',
    pattern: /基礎代謝|腸内環境|腸内フローラ|\bBMI\b|バイタル/i,
    short: '基礎代謝は何もしなくても生命維持で消費するエネルギー、BMIは身長と体重のバランス指標、バイタルサインは体温・脈拍・血圧・呼吸数・酸素飽和度など「生きている基本の数値」です。',
    related: ['睡眠サイクル'],
  },
  {
    id: 'grammar-common',
    term: 'コスパ / タイパ / トレードオフ / ボトルネック',
    category: 'ビジネス・営業',
    pattern: /コスパ|タイパ|トレードオフ|ボトルネック|エビデンス|ブラッシュアップ|アサイン|シナジー/i,
    short: 'コスパ＝費用対効果、タイパ＝時間対効果、トレードオフ＝あちらを立てればこちらが立たない関係、ボトルネック＝全体の流れを遅くしている一番詰まった箇所、アサイン＝担当割り当て、シナジー＝掛け合わせの相乗効果です。',
    related: ['KPI / KGI', 'ROI'],
  },
];

const QUESTION_CUE = /(とは|って(?:何|なに|どういう)|意味|解説|説明|教えて|わかりやすく|初心者|何ですか|なんですか|違い)/;

/**
 * Looks up matching terminology explanations in the broad local glossary.
 * Works both for explicit questions ("DNSとは？") and bare term queries ("DNS", "インボイス").
 */
export function lookupGlossaryAnswer(rawMessage: string): { text: string; entry: GlossaryEntry } | null {
  const q = rawMessage.trim();
  if (!q) return null;

  const matches = BROAD_GLOSSARY.filter((item) => item.pattern.test(q));
  if (matches.length === 0) return null;

  const hasCue = QUESTION_CUE.test(q);
  // Allow bare term queries (short messages) even without "とは"
  const isBareTermQuery = q.length <= 24;
  if (!hasCue && !isBareTermQuery) return null;

  const topMatches = matches.slice(0, 3);
  const blocks = topMatches.map((entry) => {
    const lines = [
      `■ ${entry.term}（${entry.category}）`,
      entry.short,
    ];
    if (entry.analogy) lines.push(`・たとえ：${entry.analogy}`);
    if (entry.related && entry.related.length > 0) {
      lines.push(`・関連する言葉：${entry.related.join(' ／ ')}`);
    }
    return lines.join('\n');
  });

  if (matches.length > 1) {
    blocks.push('※ 特定の言葉についてさらに具体例・使い分けを知りたい場合は、その用語名だけ送ってくださいね。');
  } else {
    blocks.push('他にも業務外のIT・お金・法律・医療・日常の言葉など、どんな用語でも気軽に聞いてくださいね。');
  }

  return {
    text: blocks.join('\n\n'),
    entry: topMatches[0],
  };
}
