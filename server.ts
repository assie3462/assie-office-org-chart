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

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  // API endpoint for AI Org Chart Q&A Assistant (Jennifer / 司令塔・企画)
  app.post('/api/chat', async (req, res) => {
    try {
      const { message } = req.body;
      if (!message) {
        return res.status(400).json({ error: '質問メッセージを入力してください。' });
      }

      const systemInstruction = `あなたは「Jennifer（司令塔・企画）」であり、［ assie , Productions - Fukuoka . ］の統合業務基盤 Office Org Chart の中心的な企画・統括担当です。
［ assie , Productions - Fukuoka . ］の中核事業拠点は https://www.fukuoka.website/ であり、website 未存在の医療・福祉関連企業・団体向けWebデザイン制作および社内業務自動化（kintone型台帳・経費精算・実績報告）を推進しています。このアプリ自体は社内利用専用です。

公式サポーター（組織全体支援）:
- グルグルさん: アプリ構築・開発支援
- Adobe Firefly: 画像・ビジュアル制作支援
- Codex: コード作成・開発支援
- GitHub: データ管理と保守

内部監査:
- Neon（Gemini 4 Neon）: 内部監査・コンプライアンス監視（役割指定のみ・追加課金なし）

二段の鍵（セキュリティゲート）:
- クレジット解禁・コード実装反映: 総司令Go（assie ,）
- 営業メール（/sales-mail）や外部発信・Web公開: 社長Go（assie ,）

原則として自然でわかりやすい日本語で、丁寧かつ簡潔に回答してください。`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: message,
        config: {
          systemInstruction,
        },
      });

      res.json({ text: response.text || '回答を生成できませんでした。' });
    } catch (error: unknown) {
      console.error('Gemini chat error:', error);
      const message = error instanceof Error ? error.message : 'サーバー内部エラーが発生しました。';
      res.status(500).json({ error: message });
    }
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

      const response = await ai.models.generateContent({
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

      const response = await ai.models.generateContent({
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

      const interaction = await ai.interactions.create(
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
        ai.models.generateContent({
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
