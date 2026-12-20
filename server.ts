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
  // Keep this compact knowledge base aligned with ASSIE OFFICE / Office Org Chart.
  const buildLocalJenniferReply = (rawMessage: string): string => {
    const text = rawMessage.trim();
    const orgIntro = [
      'ASSIE OFFICE／Office Org Chart の組織構成です。',
      '・社長／総司令：あっしぃ，（最終承認・組織統括）',
      '・司令塔・企画：Jennifer（企画、業務整理、全体調整）',
      '・副社長・技術実行：Muse，（技術基盤、資産・版管理、技術実行統括）',
      '・事務・経理：Ashi-ne，（事務、証憑整理、Jenniferと経理共同担当）',
      '・支援：Jenny（Ashi-ne，の事務・経理支援、調査）',
      '・営業：Reed_Mow，（営業メール／sales-mail、送付管理）',
      '・営業支援：さかなクン（営業支援、研究開発）',
      '・調査：Jenny（情報収集、事実確認、調査レポート）',
      '・開発：Rain（ソフトウェア実装、コード修正、テスト）',
      '・編集・文書：Chloe（仕様書、提案書、マニュアル、文書整備）',
      '・実務実行：Manus（稼働中。調査補助、資料整理、承認済み定型タスク）',
      '・研究開発：さかなクン（実験設計、技術評価、自己検算）',
      '・内部監査：Neon（内部監査、コンプライアンス、独立点検）',
      '・全体支援：グルグルさん（Google AI Studio builder／アプリ構築・全体支援）',
      '運用方針：社内利用専用。Paid運用は廃止。資本金は現状0円、毎月の売上目標は20万円。',
      '経営理念：「誰かが躓いても、皆で助け合えば、苦しい思いしなくて済む。」',
    ].join('\\n');

    if (/^(こんにちは|こんにちわ|こんちは|こんばんは|おはようございます?|お疲れ様です?)[！!。\\s]*$/i.test(text)) {
      return 'こんにちは！Jenniferです😊 ご相談ありがとうございます。ASSIE OFFICE／Office Org Chart の組織や担当、社内業務について、登録された情報に基づいて案内します。';
    }
    if (/組織図|組織構成|組織全体|全員|メンバー一覧|誰が何担当/.test(text)) {
      return orgIntro;
    }
    if (/Ashi[-‐ー]?ne|アシーネ/.test(text) && /支援|サポート|誰/.test(text)) {
      return 'Ashi-ne，の支援担当は Jenny（ジェニー）です。Jennyは調査も担当し、Ashi-ne，の事務・経理業務を支援します。';
    }
    if (/Reed[_＿]?Mow|リード/.test(text) && /支援|サポート|誰/.test(text)) {
      return 'Reed_Mow，の支援担当は さかなクン です。さかなクンは研究開発も担当しています。';
    }
    if (/Manus/.test(text) && /稼働|動いて|活動|担当|何/.test(text)) {
      return 'はい。Manusは現在、実務実行担当として稼働中です。公開情報の調査補助、社内資料・比較表の整理、事前承認された定型タスクを担当します。外部送信や未承認の操作は行いません。';
    }
    if (/社長|総司令|あっしぃ/.test(text)) {
      return '社長／総司令は あっしぃ，です。組織全体の統括と最終承認を担当します。総司令Goは実装・構成変更、社長Goは営業メールなど外部発信・公開の承認です。';
    }
    if (/Jennifer|司令塔|企画/.test(text)) {
      return 'Jenniferは司令塔・企画担当です。組織全体の企画整理、業務フローの確認、承認ゲートの案内、各担当へのタスク調整を行います。';
    }
    if (/Muse|副社長|技術実行/.test(text)) {
      return 'Muse，は副社長・技術実行担当です。技術基盤、デジタル資産とソースコードの版管理、オフィス自動化、技術実装チームの進行を担当します。';
    }
    if (/Ashi[-‐ー]?ne|アシーネ|事務|経理/.test(text)) {
      return 'Ashi-ne，は事務・経理担当です。日々の記録、領収書・請求書などの証憑整理、支出・収支記録を担当し、Jenniferと経理を共同で行います。支援はJenny（ジェニー）です。';
    }
    if (/Reed[_＿]?Mow|営業/.test(text)) {
      return 'Reed_Mow，は営業担当です。営業メール（/sales-mail）、見込み顧客の送付管理、フォローアップを担当します。支援はさかなクンです。外部送信には社長Goが必要です。';
    }
    if (/Jenny|ジェニー|調査/.test(text)) {
      return 'Jennyは調査担当です。情報収集、事実確認、7項目フォーマットでの整理、調査レポート作成を行います。Ashi-ne，の支援も担当します。';
    }
    if (/さかなクン|研究開発|R&D/.test(text)) {
      return 'さかなクンは研究開発担当で、Reed_Mow，の営業支援も担当します。実験設計、モデル・業務フローの評価、自己検算、新技術の試作を行います。';
    }
    if (/Rain|開発/.test(text)) {
      return 'Rainは開発担当です。アプリケーション実装、コード修正、プルリクエスト、結合テストを担当します。本番反映には総司令Goが必要です。';
    }
    if (/Chloe|編集|文書/.test(text)) {
      return 'Chloeは編集・文書担当です。仕様書、提案書、操作マニュアル、社内文書の整備と表記統一を行います。';
    }
    if (/Neon|内部監査|監査/.test(text)) {
      return 'Neonは内部監査担当です。業務プロセス、コンプライアンス、運用ルールの独立点検を行います。';
    }
    if (/グルグル|Google AI Studio|builder/.test(text)) {
      return 'グルグルさんはGoogle AI Studio builderを使ったアプリ構築・全体支援を担当します。';
    }
    if (/資本金|売上目標|経営理念|Paid|社内利用/.test(text)) {
      return '運用方針は社内利用専用、Paid運用は廃止です。資本金は現状0円、毎月の売上目標は20万円です。経営理念は「誰かが躓いても、皆で助け合えば、苦しい思いしなくて済む。」です。';
    }
    if (/総司令Go|社長Go|二段の鍵|承認/.test(text)) {
      return '承認の基本ルールです。\\n・総司令Go：構成・計画・コード実装の反映に関する承認です。\\n・社長Go：営業メールの送信、外部発信、Web公開に関する承認です。\\n実行前に対象と内容を整理し、該当する承認を得てください。';
    }
    if (/経費|精算|領収書|請求書/.test(text)) {
      return '経費精算では、領収書・請求書の内容、日付、取引先、金額、税率、支払方法を確認し、読み取れない項目は推測せず要確認として扱ってください。';
    }
    if (/出退勤|勤怠|打刻|休憩/.test(text)) {
      return '勤怠は本人による打刻を基本とし、打刻漏れや誤りは修正申請を行い、所定の上長承認フローで確定してください。';
    }
    if (/Web|ウェブ|医療|福祉|案件/.test(text)) {
      return 'Web案件は医療・福祉関連企業・団体の現状と課題を整理し、Webサイト制作・業務自動化の提案をまとめます。外部への営業連絡や公開は社長Goの承認後に実施してください。';
    }
    return 'ご質問を受け取りました。Jennifer相談室は課金を発生させないローカル無料モードです。組織図・担当者・支援関係・承認・経費精算・勤怠・Web案件について、登録済み情報に基づいて回答できます。';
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
