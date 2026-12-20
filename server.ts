import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'office-org-chart' });
  });

  // Initialize Gemini only for the other AI features that explicitly need it.
  // Jennifer's local chat must start and work even when no Gemini key is configured.
  const getAi = () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured for this optional AI feature.');
    }
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  };

  // Jennifer chat is intentionally local-only: no paid API and no external API key required.
  // Keep local answers specific, practical, and aligned with ASSIE OFFICE / Office Org Chart; smoke-tested without external APIs.
  const buildLocalJenniferReply = (rawMessage: string): string => {
    const question = rawMessage.trim();
    const has = (...patterns: RegExp[]) => patterns.some((pattern) => pattern.test(question));
    const intro = [
      'ASSIE OFFICE／Office Org Chart の組織構成です。',
      '・社長／総司令：あっしぃ，（組織統括・最終判断）',
      '・司令塔・企画：Jennifer（企画整理・業務調整）',
      '・副社長・技術実行：Muse，',
      '・事務・経理：Ashi-ne，（Jennyが支援）',
      '・営業：Reed_Mow，（さかなクンが支援）',
      '・調査：Jenny',
      '・開発：Rain',
      '・編集・文書：Chloe',
      '・実務実行：Manus（稼働中）',
      '・研究開発：さかなクン',
      '・内部監査：Neon',
      '・全体支援／Google AI Studio builder：グルグルさん',
      '運用方針：社内利用専用、Paid運用は廃止。資本金は現状0円、毎月の売上目標は20万円。',
      '経営理念：「誰かが躓いても、皆で助け合えば、苦しい思いしなくて済む。」',
    ].join('\n');

    if (/^(こんにちは|こんにちわ|こんちは|こんばんは|おはよう|おはようございます|お疲れ様|お疲れ様です|やあ|hello|hi)[！!。\s]*$/i.test(question)) {
      return 'こんにちは！Jenniferです😊 今日は何を一緒に整理しましょう？組織や仕事の確認でも、ちょっとした相談でも大丈夫です。分かっていることから具体的に考えます。';
    }
    if (has(/組織図|組織構成|組織全体|メンバー一覧|誰が何担当|全員の役割/)) return intro;
    if (has(/Ashi[-‐ー]?ne|アシーネ/) && has(/支援|サポート|補佐|誰/)) {
      return 'Ashi-ne，の支援担当は Jenny です。Ashi-ne，が事務・経理を担当し、Jennyが証憑整理や調査などの補助に入ります。経理はJenniferとも共同で管理する体制です。';
    }
    if (has(/Reed[_＿]?Mow|リード/) && has(/支援|サポート|補佐|誰/)) {
      return 'Reed_Mow，の営業支援担当は さかなクン です。Reed_Mow，が営業メールや送付管理を担当し、さかなクンが営業支援と研究開発の知見を補います。';
    }
    if (has(/Manus/) && has(/稼働|動いて|活動|担当|何/)) {
      return 'Manusは実務実行担当として稼働中です。依頼された調査補助、資料整理、承認済みの定型タスクを進める役割です。外部送信や重要な変更は、依頼内容と承認範囲を確認してから扱います。';
    }
    if (has(/社長|総司令|あっしぃ/)) {
      return '社長／総司令は あっしぃ，です。組織全体を統括し、重要事項の最終判断を担います。技術・構成変更などは総司令Go、営業メール送信や外部公開などは社長Goの対象として、実行前に内容を明確にして確認します。';
    }
    if (has(/Jennifer|ジェニファー|司令塔|企画/)) {
      return 'Jenniferは司令塔・企画担当です。相談内容を整理し、担当者・手順・確認事項を組み立て、チーム間の調整をします。判断材料が足りないときは、決めつけずに不足情報を確認します。';
    }
    if (has(/Muse|副社長|技術実行/)) {
      return 'Muse，は副社長・技術実行担当です。技術面の実行と全体の技術運用を担います。アプリの構成変更や本番反映は、変更内容を整理して総司令Goの確認を通す運用です。';
    }
    if (has(/Ashi[-‐ー]?ne|アシーネ|事務|経理/)) {
      return 'Ashi-ne，は事務・経理担当です。日々の事務記録、領収書・請求書などの証憑整理、支出・収支の記録を担当し、Jenniferと経理を共同で管理します。支援担当はJennyです。';
    }
    if (has(/Reed[_＿]?Mow|リード|営業/)) {
      return 'Reed_Mow，は営業担当です。営業メール（/sales-mail）の文面・送付管理や見込み先へのフォローを担当します。営業支援はさかなクンです。外部への送信は社長Goを確認してから行います。';
    }
    if (has(/Jenny|ジェニー|調査/)) {
      return 'Jennyは調査担当です。情報収集、根拠の確認、比較・整理、調査結果の報告を行います。またAshi-ne，の事務・経理を支援します。';
    }
    if (has(/さかなクン|研究開発|R&D/)) {
      return 'さかなクンは研究開発担当で、Reed_Mow，の営業支援も担当します。新しい案や技術の試作、評価、検算を行い、営業側には説明材料や調査結果を渡します。';
    }
    if (has(/Rain|開発/)) return 'Rainは開発担当です。アプリの実装、コード修正、テスト、GitHubでの変更管理を担います。コードをmainへ反映する前には差分とテスト結果を確認します。';
    if (has(/Chloe|編集|文書|マニュアル|仕様書/)) return 'Chloeは編集・文書担当です。仕様書、提案書、操作マニュアル、社内文書を読みやすく整え、用語や表記を統一します。';
    if (has(/Neon|内部監査|監査/)) return 'Neonは内部監査担当です。運用ルール、承認記録、権限、業務プロセスを独立した立場で点検し、問題点と改善案を報告します。';
    if (has(/グルグル|Google AI Studio|builder/)) return 'グルグルさんはGoogle AI Studio builderを使ったアプリ構築・全体支援を担います。Jennifer相談室のローカル回答処理は、課金APIに頼らずサーバー内の処理で動かします。';

    if (has(/fukuoka\\.website|fukuoka website|Web案件|ウェブ案件|ホームページ制作|サイト制作/)) {
      return [
        'fukuoka.website（https://www.fukuoka.website/）は、ASSIE OFFICEの中核Web拠点として扱います。',
        'Web案件は、相手先の業種・対象者・現状のサイト・困りごと・希望する成果を確認し、必要なページや機能、制作範囲、納期、見積条件を整理して提案にまとめます。',
        '営業連絡やサイト公開など社外に影響する実行は、内容を確定して社長Goを確認します。',
        '具体的な案件案を作るには、相手先URLまたは名称と、今回達成したい目的を教えてください。サイトの現状を見ずに機能や実績を断定することはしません。',
      ].join('\\n');
    }

    if (has(/業務フロー|作業手順|依頼フロー|仕事の流れ|進め方/)) {
      return [
        '社内業務の基本フローは、次の順で整理します。',
        '1. 依頼者が目的・期限・成果物・制約を伝える。',
        '2. Jenniferが内容を整理し、担当（調査Jenny、開発Rain、文書Chloe、経理Ashi-ne，など）を割り当てる。',
        '3. 担当者が作業し、根拠・成果物・未確認事項を記録する。',
        '4. 技術変更は総司令Go、外部送信や公開は社長Goを確認する。',
        '5. 承認後に実行し、結果と証跡を残す。必要に応じNeonが独立点検する。',
        '案件名と依頼内容が分かれば、この流れを実際の担当者・期限入りの手順に落とし込めます。',
      ].join('\n');
    }

    if (has(/承認|総司令Go|社長Go|二段の鍵|決裁|許可/)) {
      return [
        '承認は、操作の影響範囲に合わせて実行前に確認します。',
        '1. 総司令Go：アプリ構成・計画・コード変更など、技術や仕組みに影響する変更。',
        '2. 社長Go：営業メール送信、外部への発信、Web公開など、社外に影響する行為。',
        '両方に関係する場合は、内容を分けて必要な承認を確認します。申請には「何を・誰が・いつ・どこへ・どの内容で行うか」を添えてください。',
      ].join('\n');
    }
    if (has(/経費|精算|領収書|請求書|勘定科目|仕訳|ファクタリング/)) {
      return [
        '経費精算は、証憑を起点に次の順で確認します。',
        '1. 領収書・請求書を添付し、取引日・取引先・内容・金額を確認。',
        '2. 税率（10％／軽減8％／非課税等）と支払方法を確認。読めない項目は推測せず「要確認」にする。',
        '3. 内容に合う勘定科目を選び、必要な補足を記録。',
        '4. 申請・承認後に経費記録へ反映。自己承認は禁止です。',
        '5. 請求書・領収書の情報と経費データの紐付けを確認します。',
        '具体的な精算案を作るには、日付・取引先・金額・支払状況が分かる証憑または入力内容をください。',
      ].join('\n');
    }
    if (has(/出退勤|勤怠|打刻|休憩|勤務時間|遅刻|早退|欠勤/)) {
      return [
        '勤怠は本人のアカウントで本人が打刻する運用です。代理打刻はしません。',
        '・出勤／退勤と休憩の開始／終了を記録します。',
        '・打刻漏れや誤りがあれば修正申請を出し、上長承認後に確定します。',
        '・月間集計とCSV出力で記録を確認できます。',
        '対象日、正しい時刻、修正理由が分かれば、修正申請に書く内容を一緒に整理できます。',
      ].join('\n');
    }
    if (has(/fukuoka\.website|fukuoka website|福岡.*(サイト|ウェブ)|公式サイト|Web案件|ウェブ案件|ホームページ制作|サイト制作|医療|福祉/)) {
      return [
        'fukuoka.website（https://www.fukuoka.website/）は、ASSIE OFFICEの中核Web拠点として扱います。',
        'Web案件は、まず相手先の業種・対象者・現状のサイト・困りごと・希望する成果を整理し、必要なページや機能、制作範囲、納期、費用の見積条件をまとめます。',
        '営業連絡やサイト公開など社外に影響する実行は、内容を確定して社長Goを確認します。',
        '個別案件の提案を作る場合、相手先URLまたは名称と、今回達成したい目的を教えてください。サイトの現状を見ずに機能や実績を断定することはしません。',
      ].join('\n');
    }

    const glossary: Array<[RegExp, string]> = [
      [/API/i, 'APIは、異なるソフトウェア同士が機能やデータをやり取りするための接続口です。今回の相談室では、回答のために有料・外部APIを追加せず、既存サーバー内のローカル処理を使います。'],
      [/UI|ユーザーインターフェース/i, 'UIは、画面・ボタン・入力欄など、利用者が直接操作する部分です。'],
      [/UX|ユーザー体験/i, 'UXは、画面の分かりやすさだけでなく、操作の流れや待ち時間も含めた利用者の体験全体です。'],
      [/GitHub|リポジトリ|mainブランチ/i, 'GitHubはソースコードや変更履歴を管理・共有するサービスです。mainは通常、統合済みの主要ブランチを指します。変更は差分確認とビルド検証を行ってから反映します。'],
      [/Firebase|Firestore/i, 'Firebaseはアプリ開発向けの基盤サービス群、Firestoreはその中のデータベースです。利用時は設定・権限・接続状態を確認し、ローカル無料モードのチャット回答とは分けて扱います。'],
      [/SEO/i, 'SEOは検索エンジン最適化です。検索する人の目的に合うページ内容、見出し、タイトル、内部リンク、表示速度、モバイル対応などを整え、検索結果から見つけてもらいやすくする取り組みです。'],
      [/CMS/i, 'CMSはWebサイトの記事やページを、専門的なコード編集を毎回行わずに作成・更新・管理する仕組みです。'],
      [/ドメイン/i, 'ドメインはWebサイトの住所にあたる文字列です。たとえば fukuoka.website がドメイン名です。'],
      [/サーバー|ホスティング/i, 'サーバー／ホスティングは、Webサイトやアプリのデータを置き、インターネット経由で利用者に届ける仕組みです。'],
      [/SSL|HTTPS/i, 'SSL/TLSは通信を暗号化する仕組みで、HTTPSはそれを使ったWeb通信です。ログインやフォーム送信を含むサイトでは正しい証明書設定が重要です。'],
      [/レスポンシブ/i, 'レスポンシブデザインは、PC・タブレット・スマートフォンなど画面幅に応じてレイアウトを調整する設計です。'],
      [/HTML/i, 'HTMLはWebページの文章・見出し・画像・リンクなど、内容の構造を記述する言語です。'],
      [/CSS/i, 'CSSはWebページの色・文字・余白・配置など、見た目を指定するスタイル言語です。'],
      [/JavaScript|TypeScript/i, 'JavaScriptはWebブラウザやサーバーで動くプログラミング言語です。TypeScriptはJavaScriptに型の仕組みを加え、コードの誤りを見つけやすくした言語です。'],
      [/ローカル無料|無料モード|課金/i, 'ローカル無料モードは、質問文をこのサーバー内の判定ロジックで処理する方式です。チャット回答のために外部AI APIを呼び出さないため、その回答経路からAPI利用料は発生しません。ただし、他のアプリ機能が外部サービスを使う場合は別途設定を確認します。'],
    ];
    const definition = glossary.find(([pattern]) => pattern.test(question));
    if (definition && has(/とは|意味|何|教えて|説明|どういう/)) return definition[1];

    if (has(/疲れ|不安|しんど|焦って|落ち込|眠い|やる気が出ない|気持ちが/)) {
      return 'それは少し負荷がかかっていそうですね。いったん急いで結論を出さず、今すぐ必要なことと、後回しにできることを分けましょう。まず、いちばん重く感じているのは「作業量」「人とのやり取り」「判断の難しさ」のどれに近いですか？';
    }
    if (has(/相談|困っ|悩み|どうしたら|どうすれば|考えて|意見|アドバイス|手伝って|整理して/)) {
      return [
        'もちろん、一緒に整理します。まず、今の情報から「目的」「現状」「困っている点」「制約」「次に決めること」に分けて考えます。',
        '情報がそろっていなくても、分かる範囲で進め方を作り、不明点は確認事項として残します。',
        '最初に、今回いちばん解決したいことは何ですか？一文で大丈夫です。',
      ].join('\n');
    }

    if (question.length <= 12) {
      return '「' + question + '」についてですね。もう少し状況が分かると、具体的に答えられます。何を知りたいのか、または何を決めたいのかを一言足してもらえますか？';
    }
    return [
      'ご質問の「' + question + '」について、分かっている範囲を整理します。',
      '現時点では前提や条件が不足しているため、事実を決めつけた回答は避けます。目的・現状・制約を分け、選択肢、手順、注意点を整理するところから進められます。',
      'まず確認したいのは、今回のゴールです。情報を知りたいのか、方針を決めたいのか、実際の作業を進めたいのか、どれに近いでしょうか？',
    ].join('\n');
  };

  app.post('/api/chat', (req, res) => {
    const { message } = req.body ?? {};
    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: '質問メッセージを入力してください。', code: 'INVALID_MESSAGE' });
    }
    return res.json({
      text: buildLocalJenniferReply(message),
      source: 'local-free',
      billing: 'no-external-api',
    });
  });

  // API endpoint for delegating tasks to specific agents
  app.post('/api/agent-task', async (req, res) => {
    try {
      const { agentId, agentName, agentTool, taskPrompt } = req.body;
      if (!agentId || !taskPrompt) {
        return res.status(400).json({ error: 'エージェントIDと指示内容は必須です。' });
      }

      let personaDesc = '';
      let requiresGate = 'なし（承認範囲内）';

      switch (agentId) {
        case 'jennifer':
          personaDesc = 'あなたは Jennifer（司令塔・企画 / GPT）です。設計・承認・統括、ならびに Ashi-ne, との経理共同管理を担います。';
          requiresGate = '総司令Go（構成・計画承認）';
          break;
        case 'neon':
          personaDesc = 'あなたは Neon（内部監査／実務実行 / Gemini 4 Neon）です。役割指定のみ・追加課金なしでコンプライアンスと運用ルールの独立監査に加え、承認範囲内で日々の実務タスクとチェックリストを遂行します。';
          break;
        case 'jenny':
          personaDesc = 'あなたは Jenny（調査 / Gemini）です。website 未存在の医療・福祉法人調査など、必ず整理された「7項目フォーマット」で材料を収集・報告します。Ashi-ne ，の支援：ジェニー。';
          break;
        case 'chloe':
          personaDesc = 'あなたは Chloe（編集・文書 / Claude）です。仕様書・提案書・社内マニュアルをわかりやすく整備します（社内範囲まで）。';
          break;
        case 'rain':
          personaDesc = 'あなたは Rain（開発 / GitHub Copilot）です。二段ゲート遵守を前提に、堅牢な実装案とテスト方針を提示します。';
          requiresGate = '総司令Go（実装反映ゲート）';
          break;
        case 'manus':
          personaDesc = 'あなたは Neon（内部監査／実務実行 / Gemini 4 Neon）です。役割指定のみ・追加課金なしでコンプライアンス点検に加え、承認範囲内で日々の実務タスクとチェックリストを確実に遂行します。';
          break;
        case 'sakana-kun':
          personaDesc = 'あなたは さかなクン（研究開発 / Sakana AI）です。実験設計・定量評価・自己検算を行います。Reed_Mow ，の支援：さかなクン。';
          break;
        case 'reed-mow':
          personaDesc = 'あなたは Reed_Mow,（営業 / /sales-mail）です。assie , と連携して丁寧な営業メール文面を作成します（Reed_Mow ，の支援：さかなクン）。送信は必ず社長Go制です。';
          requiresGate = '社長Go（外部送信ゲート）';
          break;
        case 'muse':
          personaDesc = 'あなたは Muse,（副社長・技術実行）です。保管・Git版管理・オフィス自動化実行基盤を統括します。';
          requiresGate = '総司令Go（システム実行ゲート）';
          break;
        case 'ashi-ne':
          personaDesc = 'あなたは Ashi-ne,（事務・経理）です。事務記録・証憑整理を行い、Jennifer と共同で経理管理を進めます（Ashi-ne ，の支援：ジェニー）。';
          break;
        case 'assie':
          personaDesc = 'あなたは assie ,（社長・総司令）です。クレジット解禁・外部送信・実装段階の最終判断を下します。';
          requiresGate = '社長・総司令 最終承認（社長Go / 総司令Go）';
          break;
        default:
          personaDesc = `あなたは［ assie , Productions - Fukuoka . ］の ${agentName}（${agentTool}）です。`;
      }

      const systemInstruction = `${personaDesc}
組織拠点: ［ assie , Productions - Fukuoka . ］（中核Web拠点: https://www.fukuoka.website/）
必ず日本語で、見やすく実務ですぐに使える形式で回答し、二段の鍵（総司令Go / 社長Go）の確認要否を明記してください。`;

      const response = await getAi().models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: taskPrompt,
        config: {
          systemInstruction,
        },
      });

      res.json({
        agentId,
        agentName,
        agentTool,
        taskPrompt,
        resultText: response.text || 'タスク処理を完了しました。',
        requiresGate,
        timestamp: new Date().toISOString(),
      });
    } catch (error: unknown) {
      console.error('Agent task execution error:', error);
      const message = error instanceof Error ? error.message : 'エージェント実行中にサーバーエラーが発生しました。';
      res.status(500).json({ error: message });
    }
  });

  // API endpoint for generating a Japanese video storyboard from blog/script/product text
  app.post('/api/video-script', async (req, res) => {
    try {
      const { sourceText, sourceKind, aspectRatio, duration, visualStyle } = req.body;
      if (!sourceText || typeof sourceText !== 'string' || !sourceText.trim()) {
        return res.status(400).json({ error: '元テキストを入力してください。' });
      }

      const response = await getAi().models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `元テキスト（種別: ${sourceKind || 'product'} / 比率: ${aspectRatio || '16:9'} / 秒数: ${duration || '10s'} / テイスト: ${visualStyle || '標準'}）:\n${sourceText.trim()}`,
        config: {
          systemInstruction:
            'あなたは［ assie , Productions - Fukuoka . ］の動画ディレクターです。入力されたブログ記事・台本・商品紹介文から、短尺PR動画向けの「1. 構成コンセプト」「2. カット割り（導入・中盤・締め）」「3. 日本語テロップ案」「4. ナレーション要約」を簡潔な日本語で作成してください。',
        },
      });

      res.json({ storyboard: response.text || '' });
    } catch (error: unknown) {
      console.error('Video storyboard error:', error);
      const message = error instanceof Error ? error.message : '絵コンテの生成に失敗しました。';
      res.status(500).json({ error: message });
    }
  });

  // API endpoint for Text-to-Video Generation using Gemini Interactions API (gemini-omni-1.2-flash)
  app.post('/api/generate-video', async (req, res) => {
    try {
      const { prompt, aspectRatio, duration, resolution } = req.body;
      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        return res.status(400).json({ error: '動画生成プロンプトが空です。' });
      }

      const validAspect = aspectRatio === '9:16' ? '9:16' : '16:9';
      const validResolution =
        resolution === '360p' || resolution === '1080p' || resolution === '720p' ? resolution : '720p';
      const validDuration = typeof duration === 'string' && /^\d+s$/.test(duration) ? duration : '10s';

      const interaction = await getAi().interactions.create(
        {
          model: 'gemini-omni-1.2-flash',
          input: prompt.trim(),
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: validAspect,
            duration: validDuration,
            resolution: validResolution,
          },
        },
        { timeout: 300000 }
      );

      const videoPart = interaction.output_video;
      if (!videoPart || (!videoPart.data && !videoPart.uri)) {
        return res.status(502).json({
          error: '動画モデルから映像データが返却されませんでした。プロンプトを見直して再試行してください。',
        });
      }

      const mimeType = videoPart.mime_type || 'video/mp4';
      const videoDataUrl = videoPart.data
        ? `data:${mimeType};base64,${videoPart.data}`
        : videoPart.uri;

      res.json({
        videoDataUrl,
        mimeType,
        aspectRatio: validAspect,
        duration: validDuration,
        resolution: validResolution,
      });
    } catch (error: unknown) {
      console.error('Video generation error:', error);
      const rawMessage = error instanceof Error ? error.message : '動画生成中にエラーが発生しました。';
      const statusMatch = rawMessage.match(/\b(400|403|404|429)\b/);
      const statusCode = statusMatch ? Number(statusMatch[1]) : 500;
      const friendlyMessage =
        statusCode === 403 || statusCode === 429
          ? `動画生成モデル（gemini-omni-1.2-flash）は有料APIキーが必要です。AI Studio の有料キー選択後にお試しください。（詳細: ${rawMessage}）`
          : rawMessage;
      res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({ error: friendlyMessage });
    }
  });

  // API endpoint for extracting receipt/invoice fields using existing free-tier gemini-4-hydrogen
  app.post('/api/expense-ocr', async (req, res) => {
    try {
      const { imageBase64, mimeType, fileName } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({
          error: '画像データが送信されていません。画像を選択するか手入力でお試しください。',
          fallbackToLocalOcr: false,
          fallbackToManual: true,
          code: 'INVALID_IMAGE',
        });
      }

      const allowedMime = ['image/jpeg', 'image/png', 'image/webp'];
      const safeMime =
        typeof mimeType === 'string' && allowedMime.includes(mimeType) ? mimeType : 'image/jpeg';

      // Strip data URL prefix if client accidentally included it
      const cleanedBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.\-]+;base64,/, '');
      if (cleanedBase64.length > 6_500_000) {
        return res.status(413).json({
          error: '画像サイズが大きすぎます（上限超過）。リサイズ後に再試行するか手入力してください。',
          fallbackToLocalOcr: false,
          fallbackToManual: true,
          code: 'IMAGE_TOO_LARGE',
        });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: 'サーバーの無料枠AI設定が見つからないため、端末内の無料OCR（Tesseract.js）へ自動切替します。',
          fallbackToLocalOcr: true,
          fallbackToManual: true,
          code: 'API_KEY_MISSING',
        });
      }

      const expenseResponseSchema = {
        type: Type.OBJECT,
        properties: {
          docType: { type: Type.STRING, enum: ['invoice', 'receipt', 'slip', 'other'] },
          issueDate: { type: Type.STRING },
          dueDate: { type: Type.STRING },
          vendorName: { type: Type.STRING },
          invoiceNumber: { type: Type.STRING },
          lineItems: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                qty: { type: Type.NUMBER },
                unitPrice: { type: Type.NUMBER },
                amount: { type: Type.NUMBER },
                taxRate: { type: Type.STRING, enum: ['10', '8', 'exempt', 'unknown'] },
              },
              required: ['name', 'qty', 'unitPrice', 'amount', 'taxRate'],
            },
          },
          subtotalExclTax: { type: Type.NUMBER },
          taxAmount: { type: Type.NUMBER },
          taxRateType: { type: Type.STRING, enum: ['10', '8', 'mixed', 'exempt', 'unknown'] },
          subtotal8: { type: Type.NUMBER },
          tax8Amount: { type: Type.NUMBER },
          subtotal10: { type: Type.NUMBER },
          tax10Amount: { type: Type.NUMBER },
          totalInclTax: { type: Type.NUMBER },
          currency: { type: Type.STRING, enum: ['JPY', 'USD', 'EUR', 'OTHER'] },
          paymentMethod: {
            type: Type.STRING,
            enum: ['cash', 'card', 'bank_transfer', 'e_money', 'unpaid', 'other'],
          },
          accountCategory: {
            type: Type.STRING,
            enum: [
              '旅費交通費',
              '会議費',
              '接待交際費',
              '消耗品費',
              '通信費',
              '外注費',
              '広告宣伝費',
              '地代家賃',
              '水道光熱費',
              '新聞図書費',
              '支払手数料',
              '雑費',
            ],
          },
          summary: { type: Type.STRING },
          confidenceFlags: {
            type: Type.OBJECT,
            properties: {
              docType: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
              issueDate: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
              dueDate: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
              vendorName: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
              invoiceNumber: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
              subtotalExclTax: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
              taxAmount: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
              taxRateType: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
              totalInclTax: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
              paymentMethod: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
              accountCategory: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
            },
            required: [
              'docType',
              'issueDate',
              'vendorName',
              'subtotalExclTax',
              'taxAmount',
              'totalInclTax',
              'paymentMethod',
              'accountCategory',
            ],
          },
        },
        required: [
          'docType',
          'issueDate',
          'dueDate',
          'vendorName',
          'invoiceNumber',
          'lineItems',
          'subtotalExclTax',
          'taxAmount',
          'taxRateType',
          'totalInclTax',
          'currency',
          'paymentMethod',
          'accountCategory',
          'summary',
          'confidenceFlags',
        ],
      };

      const systemInstruction = `あなたは日本の経理実務に精通した証憑OCRアシスタントです。
アップロードされた画像（請求書・領収書・レシート等）から、見える文字と数値のみを正確にJSONへ抽出してください。
ルール:
- 推測・捏造しないこと。読み取れない・不鮮明・記載がない項目は空文字("")または0にし、confidenceFlagsを必ず "low" にすること。
- 日付は可能な限り YYYY-MM-DD（和暦は西暦変換）で出力すること。
- 適格請求書登録番号は T+13桁の半角数字で抽出すること。
- 軽減税率8%対象と標準税率10%対象が混在する場合は taxRateType を "mixed" とし、subtotal8/tax8Amount/subtotal10/tax10Amount を埋めること。
- 請求書（未払が多い）は docType="invoice"、領収書は "receipt"、レシートは "slip" と判定すること。
- 勘定科目は候補リストから最も自然な1つを選び、推測に基づく場合は confidenceFlags.accountCategory を "low" または "medium" にすること。
- 金額は半角数値（整数）で返すこと。`;

      const OCR_TIMEOUT_MS = 14_000;
      const response = await Promise.race([
        getAi().models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: [
            {
              inlineData: {
                mimeType: safeMime,
                data: cleanedBase64,
              },
            },
            {
              text: `証憑ファイル名: ${typeof fileName === 'string' ? fileName.slice(0, 120) : 'receipt'}. この画像から経理精算に必要な情報をJSONで抽出してください。`,
            },
          ],
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: expenseResponseSchema,
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('OCR_TIMEOUT')), OCR_TIMEOUT_MS)
        ),
      ]);

      const rawText = (response.text || '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: '無料枠AIから抽出結果が空だったため、端末内無料OCRへ自動切替します。',
          fallbackToLocalOcr: true,
          fallbackToManual: true,
          code: 'EMPTY_RESPONSE',
        });
      }

      const cleanedJson = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '')
        .trim();

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(cleanedJson);
      } catch {
        return res.status(502).json({
          error: 'AI応答のJSON解析に失敗したため、端末内無料OCRへ自動切替します。',
          fallbackToLocalOcr: true,
          fallbackToManual: true,
          code: 'INVALID_JSON',
        });
      }

      return res.json({
        extracted: parsed,
        extractionSource: 'gemini',
        model: 'gemini-4-hydrogen',
      });
    } catch (error: unknown) {
      const rawMessage = error instanceof Error ? error.message : '画像読取中にエラーが発生しました。';
      const isTimeout = rawMessage.includes('OCR_TIMEOUT');
      const statusMatch = rawMessage.match(/\b(400|403|404|429|500|503)\b/);
      const statusCode = isTimeout ? 504 : statusMatch ? Number(statusMatch[1]) : 500;
      console.error(`Expense OCR error (${statusCode}):`, rawMessage.slice(0, 240));

      const friendlyMessage = isTimeout
        ? '無料枠AIの応答が混雑してタイムアウトしたため、端末内の無料OCR（Tesseract.js）へ自動切替します。'
        : statusCode === 429
          ? '無料枠の利用上限または一時的な混雑に達したため、端末内の無料OCR（Tesseract.js）へ自動切替します（課金不要）。'
          : statusCode === 503
            ? '無料枠AIが一時的に高負荷のため、端末内の無料OCR（Tesseract.js）へ自動切替します。'
            : statusCode === 403
              ? '無料枠AIの利用権限エラーのため、端末内の無料OCR（Tesseract.js）へ自動切替します。'
              : '無料枠AIでの読取に失敗したため、端末内の無料OCR（Tesseract.js）へ自動切替します。';

      return res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({
        error: friendlyMessage,
        fallbackToLocalOcr: true,
        fallbackToManual: true,
        code: isTimeout ? 'OCR_TIMEOUT' : `OCR_HTTP_${statusCode}`,
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${port}`);
  });
}

startServer();
