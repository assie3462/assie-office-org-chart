import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
import { getAiProviderStatus, runWithAiProviderLayer } from './src/lib/aiProvider';

dotenv.config();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  // P0: 簡易レート制限（無料枠保護・1IPあたり60回/分）
  const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();
  app.use('/api', (req, res, next) => {
    const now = Date.now();
    const key = req.ip || 'unknown';
    const bucket = rateLimitBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      rateLimitBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      return next();
    }
    bucket.count += 1;
    if (bucket.count > 60) return res.status(429).json({ error: 'リクエストが多すぎます。少し待って再試行してください。', code: 'RATE_LIMITED' });
    return next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'office-org-chart' });
  });

  app.get('/api/ai/status', (_req, res) => {
    res.json(getAiProviderStatus());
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
  // Keep local answers specific, practical, and aligned with ［ assie ，Productions - Fukuoka ．］ / Office Org Chart; smoke-tested without external APIs.
  const buildLocalJenniferReply = (rawMessage: string): string => {
    const question = rawMessage.trim();
    const has = (...patterns: RegExp[]) => patterns.some((pattern) => pattern.test(question));
    const intro = [
      '［ assie ，Productions - Fukuoka ．］／Office Org Chart の組織構成です。',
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
      '・全体支援／Google AI Studio builder：グルグルさん（Google AI Studio）',
      '運用方針：社内利用専用、Paid運用は廃止。資本金は現状0円、毎月の売上目標は20万円。',
      '経営理念：「誰かが躓いても、皆で助け合えば、苦しい思いしなくて済む。」',
    ].join('\n');

    if (/^(こんにちは|こんにちわ|こんちは|こんばんは|おはよう|おはようございます|お疲れ様|お疲れ様です|やあ|hello|hi)[！!。\s]*$/i.test(question)) {
      return 'こんにちは！［ assie , Productions - Fukuoka . ］の司令塔・企画担当「Jennifer」です。組織図の役割分担、fukuoka.website を核とした医療・福祉Web案件の獲得フロー、または二段の鍵（総司令Go / 社長Go）についてなど、何でも尋ねくださいね。[ I can also assist you in English. ]';
    }
    if (has(/組織図|組織構成|組織全体|メンバー一覧|誰が何担当|全員の役割/)) return intro;

    // よくある質問6件は、名前だけに反応する汎用回答より先に判定します。
    // 質問文そのものだけでなく、同じ意味の聞き方でも詳しい回答へ進めるよう、組み合わせで判定します。
    if (has(/総司令Go|社長Go|二段の鍵/) || (has(/最終承認権限|承認権限/) && has(/社長|総司令|あっしぃ/))) {
    return [
    '■ 二段の鍵（総司令Go／社長Go）とは',
    '新人向けに一言で言うと、「大事なことを勝手に進めないための、社長の最終確認」です。たとえば、お店で高額な買い物やお客様への約束を、店長に確認せず勝手に決めないのと同じです。',
    '二段の鍵は、AIや担当者が勝手に重要なことを進めないための最終確認です。どちらも社長／総司令の あっしぃ, だけが出せます。「なんとなく進めてよさそう」では実行せず、内容を確認してからGoを出します。',
    '',
    '■ 1つ目：総司令Go（作る・直す・公開する・課金解禁）',
    '・対象：アプリやサイトの公開、機能追加、コード反映（作ったプログラムを実際に使える状態にすること）、設定変更、APIキー解禁（外部サービスを使う鍵を使い始めること）、有料プラン開始など、仕組みやお金に影響すること。',
    '・具体例：「新しい画面を公開してよいか」「有料APIを使い始めてよいか」「本番データを書き換えてよいか」。',
    '・Goがない間：調査、企画、下書き、試作（試しに作ること）までは進めても、本番反映（みんなが使う本物の画面へ出すこと）・公開・課金解禁はしません。',
    '',
    '■ 2つ目：社長Go（外へ送る・お金が動く）',
    '・対象：営業メール送信、外部公開、請求、申込、支払い、契約、外部への約束など、社外やお金に影響すること。',
    '・具体例：「この営業メールをこの宛先へ送ってよいか」「この金額で申し込んでよいか」「この内容をSNSやサイトへ出してよいか」。',
    '・Goがない間：文面作成や宛先整理までは進めても、送信・申込・支払いはしません。',
    '',
    '■ 進め方',
    '1. Jenniferが目的・内容・担当・期限を整理します。',
    '2. Neonが必要に応じて、ルール違反や見落としがないか審査します（審査＝問題がないか先にチェックすること）。',
    '3. あっしぃ, が内容を見て、総司令Go／社長Goを出します。',
    '4. Muse ，や担当者が、承認された範囲だけ実行します。',
    '5. 結果・証跡（あとで確認できる記録）・未完了事項を報告します。',
    '',
    '■ 注意点',
    '・両方に関係する作業は、両方のGoが必要です。例：新機能を作って公開し、営業メールで知らせる場合は、実装・公開に総司令Go、メール送信に社長Goが必要です。',
    '・申請するときは「何を・誰が・いつ・どこへ・いくらで・何が起きるか」を添えると、判断が早くなります。',
    '・Goが出た範囲を超えて、宛先・金額・公開内容を勝手に広げません。変更があれば、もう一度確認します。',
    ].join('\n');
    }

    if (has(/医療|福祉/) && has(/Web|ウェブ|デザイン|サイト|ホームページ/) && has(/フロー|流れ|進め方|運用|案件/)) {
    return [
    '■ 医療・福祉向けWebデザイン案件の業務運用フロー',
    '新人向けに一言で言うと、「困っている人を聞き取り、調べ、ページの形を決め、作って確認し、社長のGoで公開する」流れです。いきなり作り始めません。',
    '医療・福祉のサイトは、見た目だけでなく「利用者やご家族が迷わず、必要な情報へすぐたどり着けること」が大切です。次の順で進めます。',
    '',
    '■ 1. 相談・ヒアリング（ヒアリング＝相手の話を聞いて困りごとを聞き取ること）',
    '・事業所・施設の種類、対象者（患者様・利用者様・ご家族・求職者など）、今の困りごとを確認します。',
    '・例：「電話問い合わせを減らしたい」「採用ページを見やすくしたい」「スマホで料金や空き状況が分かりにくい」。',
    '・この段階では、患者様・利用者様の氏名、病歴、保険証番号などの要配慮個人情報（特に大切に守る個人の情報）は受け取りません。',
    '',
    '■ 2. 調査・整理',
    '・Jennyが地域・同業他社・必要な情報を調べ、Jenniferが目的と優先順位を整理します。',
    '・今あるサイト、チラシ、パンフレット、写真、文章など、使える材料を確認します。足りないものは「要確認」として分け、勝手に作り話で埋めません。',
    '',
    '■ 3. 構成・提案',
    '・トップページ、サービス案内、料金、アクセス、問い合わせ、採用など、必要なページと導線（見た人が迷わず次へ進む道すじ。例：トップ→料金→問い合わせ）を決めます。',
    '・文字の大きさ、色のコントラスト、ボタンの押しやすさ、スマホ表示など、高齢の方や障害のある方にも使いやすい設計（アクセシビリティ）を意識します。',
    '・制作範囲（どこまで作るか）、納期（いつまでに終えるか）、費用、公開後の更新方法を、見積条件として分かりやすくまとめます。',
    '',
    '■ 4. 制作・確認',
    '・Rain／Muse ，が実装し（実際に作ること）、Chloeが文章を整えます。',
    '・文章・写真・料金・診療時間／営業時間などは、公開前に必ず内容確認します。医療広告や表示ルールに関わる表現は、断定せず確認が必要です。',
    '・スマホとPCの両方で、文字切れ、ボタン、フォーム、電話リンク、地図リンクを確認します。',
    '',
    '■ 5. 承認・公開・運用',
    '・公開や本番反映は総司令Go、外部への案内や営業連絡は社長Goを確認してから行います。',
    '・公開後は、お知らせ更新、問い合わせ内容の確認、アクセス状況、改善点の記録を続けます。',
    '',
    '■ 注意点',
    '・「必ず集客できる」「検索1位になる」などの保証はしません。できることと、結果が相手先や時期で変わることを分けて説明します。',
    '・具体的な提案を作るには、相手先の名称またはURL、対象者、困りごと、希望する成果、期限を教えてください。',
    ].join('\n');
    }

    if (has(/sales-mail|営業メール/) || (has(/Reed[_＿]?Mow|リード/) && has(/役割|担当|何をする/))) {
    return [
    '■ 営業メール（/sales-mail）と Reed_Mow ，の役割',
    '新人向けに一言で言うと、「送ってよい相手へ、失礼のない短い案内を、社長のGoのあとで送り、返信まで記録する仕事」です。勝手に一斉送信しません。',
    '/sales-mail は、営業メールの文面作成・宛先整理・送付管理を行うための仕組みです。Reed_Mow ，は営業担当として、あっしぃ, と連携してこの業務を進めます。営業支援は さかなクン です。',
    '',
    '■ Reed_Mow ，が担当すること',
    '・見込み先の整理：見込み先＝お客様になるかもしれない相手。業種、地域、サイトの有無、困りごと、連絡してよい相手かどうかを記録します。',
    '・文面作成：相手に合わせて、丁寧で短く、押し売りにならない営業文を作ります。',
    '・送付管理：いつ・誰へ・どの文面を送ったか、返信があったか、次に何をするかを記録します。',
    '・フォロー：返信が来たら放っておかず、内容をJenniferへつなぎ、提案・見積（いくらかかるかの計算）・打合せの準備へ進めます。',
    '',
    '■ 進め方',
    '1. Jennyなどが必要な情報を調べ、見込み先候補を整理します。',
    '2. Reed_Mow ，が文面案と宛先一覧を作ります。',
    '3. あっしぃ, が文面・宛先・送信範囲を確認し、社長Goを出します。',
    '4. 承認された範囲だけ送信し、結果を記録します。',
    '5. 返信があれば、内容を整理して次の提案へつなぎます。返信がない相手へ、勝手に何度も送りません。',
    '',
    '■ 具体例',
    '・ホームページがない事業所へ、「スマホで見やすい案内ページを作れます」と短く案内する。',
    '・既存サイトがある相手へ、「問い合わせボタンがスマホで押しにくい点だけ直せます」と、具体的な改善点を1つ伝える。',
    '',
    '■ 注意点',
    '・営業メールは社外へ出るため、送信前に必ず社長Goが必要です。文面や宛先を承認後に勝手に変えません。',
    '・実績や効果を大げさに書かず、確認できていないことは断定しません。',
    '・配信停止（もう送らないでほしい、という希望）の連絡があれば、すぐに記録して次回送信から外します。',
    ].join('\n');
    }

    if (has(/Jenny|ジェニー/) && has(/さかなクン/) && has(/Neon|ネオン/)) {
    return [
    '■ Jenny・さかなクン・Neon の違い',
    '新人向けのたとえ：Jennyは「調べる人」、さかなクンは「試す人」、Neonは「見張る人」です。',
    '3名とも「調べる・考える」場面がありますが、役割ははっきり分かれています。',
    '',
    '■ Jenny（調査担当）',
    '・仕事：情報収集、根拠の確認、比較表や調査メモの整理、結果報告。',
    '・具体例：「福岡の福祉事業所で、ホームページがない先を調べる」「2つのサービスの料金と条件を比べる」。',
    '・支援：Ashi-ne，の事務・経理も支援し、証憑整理（領収書・請求書など、お金の証拠になる紙やデータをそろえること）や確認作業を手伝います。',
    '・向いている依頼：まず事実を知りたい、選択肢を比べたい、根拠をそろえたいとき。',
    '',
    '■ さかなクン（研究開発担当／Reed_Mow ，の営業支援）',
    '・仕事：新しい案や技術の試作（小さく試しに作ること）、評価（使えるかどうか判断すること）、検算（計算や結果が合っているか確かめること）、説明材料づくり。',
    '・具体例：「新しいAIツールを小さく試して、使えるか確かめる」「営業で説明しやすい比較材料を作る」。',
    '・支援：Reed_Mow ，の営業活動を、調査結果や技術的な裏付けで支えます。',
    '・向いている依頼：新しい方法を試したい、案の良し悪しを検証したいとき。',
    '',
    '■ Neon（内部監査担当）',
    '・仕事：運用ルール、承認記録、権限、業務プロセスを独立した立場で点検し、問題点と改善案を報告します。',
    '・具体例：「社長Goなしに外部送信されていないか確認する」「権限（できる操作の範囲）が広すぎないか点検する」。',
    '・特徴：作業を進める担当ではなく、止めるべきものは止めるための確認役です。Jenniferや実行担当とは別の目で見ます。',
    '・向いている依頼：公開・送信・課金の前に、ルール面の見落としがないか確かめたいとき。',
    '',
    '■ まとめ',
    '・Jenny＝事実を調べる。',
    '・さかなクン＝新しい案を試して確かめる。',
    '・Neon＝ルール通りに進んでいるか点検する。',
    '迷ったら、Jenniferが依頼内容を見て、どの担当へ渡すか整理します。',
    ].join('\n');
    }

    if (has(/fukuoka\.website|fukuoka website/) && has(/Web案件|ウェブ案件|進め方|使い方|活用|サイト制作|ホームページ/)) {
    return [
    '■ fukuoka.website を使ったWeb案件の進め方',
    '新人向けに一言で言うと、「誰に何をしてほしいかを決め、相手を調べ、迷わないページを作り、社長のGoで公開して、少しずつ直す」流れです。',
    'fukuoka.website（https://www.fukuoka.website/）は、［ assie ，Productions - Fukuoka ．］の中核Web拠点です。会社やサービスの案内、問い合わせ導線、制作事例や考え方の発信など、営業と信用づくりの土台として使います。',
    '',
    '■ 1. 目的を決める',
    '・誰に見てほしいか（医療・福祉事業所、地域のお店、求職者など）と、何をしてほしいか（問い合わせ、電話、申込、資料請求など）を決めます。',
    '・具体例：「福祉事業所の担当者に、ホームページ制作を相談してもらう」「採用希望者に、仕事内容と応募方法を見てもらう」。',
    '',
    '■ 2. 相手先と現状を整理する',
    '・相手先の業種、対象者、今のサイトやSNS、困りごと、競合や地域の状況を確認します。',
    '・Jennyが調査し、Jenniferが「今すぐ直すべき点」と「後でよい点」を分けます。現状を見ずに、機能や実績を断定しません。',
    '',
    '■ 3. ページと導線を設計する',
    '・トップページ、サービス案内、料金、流れ、よくある質問、問い合わせなど、必要なページを決めます。',
    '・スマホで読みやすい文字、押しやすいボタン、電話・フォーム（入力欄）・地図への分かりやすい導線を優先します。',
    '・fukuoka.website 側では、案内ページやリンク集から相手が迷わず進める形に整えます。',
    '',
    '■ 4. 制作・確認',
    '・文章はChloe、実装はRain／Muse ，が担当し、写真・料金・営業時間などは公開前に確認します。',
    '・スマホとPCで表示、リンク、フォーム送信、文字切れを確認します。テストが通ることと、実際の画面で使いやすいことは分けて確認します。',
    '',
    '■ 5. 承認・公開・改善',
    '・公開や本番反映は総司令Go、営業メールや外部案内は社長Goを確認してから行います。',
    '・公開後は、問い合わせ内容、よく見られるページ、離脱（途中で見るのをやめてしまうこと）しやすい場所を見て、小さく改善を続けます。',
    '',
    '■ 注意点',
    '・検索順位や集客数を保証する表現は使いません。できる作業と、結果が時期や相手先で変わる部分を分けて伝えます。',
    '・具体的な案件案を作るには、相手先URLまたは名称、対象者、困りごと、希望する成果、期限を教えてください。',
    ].join('\n');
    }

    if (has(/API/i) && has(/とは|何|初心者|説明|教えて|意味/)) {
    return [
    '■ APIとは？初心者向け説明',
    '新人向けに一言で言うと、「アプリ同士がお願いと返事をやり取りするための、決まった窓口」です。難しい言葉は下で一つずつ説明します。',
    'APIは、異なるソフトウェア同士が、決まった約束で機能やデータをやり取りするための「接続口」です。',
    '',
    '■ 身近なたとえ',
    'レストランで考えると分かりやすいです。',
    '・あなた＝アプリやサイト。',
    '・店員さん＝API。注文を受け取り、厨房へ伝え、料理を持ってきます。',
    '・厨房＝相手側のサービスやデータベース。',
    'あなたは厨房の中に入らなくても、店員さんへ正しく注文すれば結果を受け取れます。APIも同じで、相手の内部（中身の作り）を全部知らなくても、決まった形式（書き方の約束）でお願いすれば結果が返ります。',
    '',
    '■ 具体例',
    '・天気アプリが、天気サービスのAPIへ「福岡の今日の天気をください」と聞き、気温や降水確率を受け取る。',
    '・サイトの問い合わせフォームが、メール送信サービスのAPIへ「この内容を送ってください」と渡す。',
    '・地図をサイトに表示するとき、地図サービスのAPIから地図データを受け取る。',
    '',
    '■ よく出てくる言葉',
    '・リクエスト：こちらからAPIへ送るお願い。',
    '・レスポンス：APIから返ってくる答え。',
    '・APIキー：利用者を確認するための鍵。パスワードと同じくらい大切で、チャットや公開コードへ貼ってはいけません。',
    '・利用上限・料金：回数や量で制限されたり、料金がかかったりする場合があります。使い始める前に確認が必要です。',
    '',
    '■ この相談室の場合',
    'Jennifer ，AI 相談室の回答は、外部API（有料API）へ質問を送らず、サーバー内（このアプリが動いているコンピューターの中）のローカル処理（外へ出さず中で答えること）で返しています。そのため、この回答経路ではAPI利用料は発生しません。ただし、他の機能が外部サービスを使う場合は、設定と料金を別に確認します。',
    '',
    '■ 注意点',
    '・APIキーを人に見せたり、公開場所へ置いたりしないでください。漏れたら、すぐに無効化して作り直します。',
    '・APIへ送る情報は必要最小限にし、個人情報や秘密情報をむやみに送りません。',
    '・分からないAPI名があれば、その名前を教えてください。何ができるか、料金や鍵が必要かを具体的に説明します。',
    ].join('\n');
    }

    if (has(/Ashi[-‐ー]?ne|アシーネ/) && has(/支援|サポート|補佐|誰/)) {
      return 'Ashi-ne，の支援担当は Jenny です。Ashi-ne，が事務・経理を担当し、Jennyが証憑整理や調査などの補助に入ります。経理はJenniferとも共同で管理する体制です。';
    }
    if (has(/Reed[_＿]?Mow|リード/) && has(/支援|サポート|補佐|誰/)) {
      return 'Reed_Mow，の営業支援担当は さかなクン です。Reed_Mow，が営業メールや送付管理を担当し、さかなクンが営業支援と研究開発の知見を補います。';
    }
    if (has(/Manus/) && has(/稼働|動いて|活動|担当|何/)) {
      return 'Manusは実務実行担当として稼働中です。依頼された調査補助、資料整理、承認済みの定型タスクを進める役割です。外部送信や重要な変更は、依頼内容と承認範囲を確認してから扱います。';
    }
    if (has(/社長に.*(報告|連絡)|社長.*(直接|メール).*(報告|連絡)|直接.*(社長|報告)|報告.*(社長|直接)/)) {
      return [
        '社長に直接報告する場合は、asss@fukuoka.website へメールで送れます。',
        'メールを作成する： [asss@fukuoka.website](mailto:asss@fukuoka.website?subject=%E7%A4%BE%E9%95%B7%E3%81%B8%E3%81%AE%E7%9B%B4%E6%8E%A5%E5%A0%B1%E5%91%8A)',
        '件名には報告の要点と緊急度を入れ、本文には「報告内容」「緊急度（至急／通常）」「対応が必要な期限」を明記してください。必要なら背景・希望する判断・関連資料も添えてください。',
        '例：件名「【至急】○○の障害報告／本日15時までに判断希望」。本文「報告内容：…／緊急度：至急／期限：本日15:00」。',
      ].join('\n');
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
    if (has(/グルグル|Google AI Studio|builder/)) return 'グルグルさん（Google AI Studio）はGoogle AI Studio builderを使ったアプリ構築・全体支援を担います。Jennifer相談室のローカル回答処理は、課金APIに頼らずサーバー内の処理で動かします。';

    if (has(/fukuoka\.website|fukuoka website|Web案件|ウェブ案件|ホームページ制作|サイト制作/)) {
      return [
        'fukuoka.website（https://www.fukuoka.website/）は、［ assie ，Productions - Fukuoka ．］の中核Web拠点として扱います。',
        'Web案件は、相手先の業種・対象者・現状のサイト・困りごと・希望する成果を確認し、必要なページや機能、制作範囲、納期、見積条件を整理して提案にまとめます。',
        '営業連絡やサイト公開など社外に影響する実行は、内容を確定して社長Goを確認します。',
        '具体的な案件案を作るには、相手先URLまたは名称と、今回達成したい目的を教えてください。サイトの現状を見ずに機能や実績を断定することはしません。',
      ].join('\n');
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
        '二段の鍵は、勝手に進めないための最終確認です。どちらも社長 あっしぃ , だけが出せます。',
        '',
        '【総司令Go】作る・直す・公開する・課金解禁の判断です。',
        '例：アプリ公開、機能追加、コード反映、APIキー解禁、有料プラン開始。',
        'Goがない間は、実装・公開・課金解禁をしません。',
        '',
        '【社長Go】外へ送る・お金が動くことの判断です。',
        '例：営業メール送信、外部公開、請求、申込、支払い、契約。',
        'Goがない間は、送信・申込・支払いをしません。',
        '',
        '流れ：1. Jenniferが企画・整理 2. Neonが審査 3. あっしぃ , が総司令Go／社長Go 4. Muse ，が実行 5. 結果と証跡を報告。',
        '両方に関係する場合は、内容を分けて両方のGoを確認します。申請には「何を・誰が・いつ・どこへ・いくらで」行うかを添えてください。',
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
        'fukuoka.website（https://www.fukuoka.website/）は、［ assie ，Productions - Fukuoka ．］の中核Web拠点として扱います。',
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

    if (has(/観葉植物|植物|葉が黄色|葉っぱ.*黄色|黄葉/)) {
      return [
        '葉が黄色くなる原因は、水の与えすぎ・水切れ・日照の変化・根の傷みなど複数あります。植物の種類が分からない段階では、すぐに水や肥料を追加せず、まず状態を確認しましょう。',
        '1. 土の表面だけでなく、指を少し入れて土の中の湿り気を確認します。まだ湿っている場合は、追加の水やりをいったん待ちます。',
        '2. 鉢底の穴がふさがっていないか、受け皿に水がたまり続けていないか確認します。',
        '3. 直射日光・エアコンの風・窓際の冷えなど、置き場所が最近変わっていないか確認します。',
        '4. 黄色くなった葉が下の古い葉だけか、新しい葉にも広がっているかを見ます。傷んだ葉を急いで全部切る必要はありません。',
        '原因を絞るため、植物の名前（分からなければ写真）、水やりの頻度、置き場所、黄色くなった葉が下側か全体かを教えてください。情報がそろえば、次に試すことを一つずつ案内します。',
      ].join('\n');
    }

    if (has(/疲れ|不安|しんど|焦って|落ち込|眠い|やる気が出ない|気持ちが/)) {
      return [
        'まず今日は、全部を片付けようとせず負荷を下げましょう。次の順で進めてください。',
        '1. 今日中に必要な作業を最大3件だけ書き出す。',
        '2. 期限が今日ではない作業は明日以降に移す。',
        '3. いちばん短く終わる作業を15分だけ進める。',
        '4. 15分後に水分を取り、続けるか休むかを決める。',
        '具体的な予定に落とすため、今いちばん重いのは「作業量」「人とのやり取り」「判断の難しさ」のどれですか？'
      ].join('\n');
    }

    if (has(/相談|困っ|悩み|どうしたら|どうすれば|考えて|意見|アドバイス|手伝って|整理して/)) {
      return [
        '具体化するため、次の順で整理します。',
        '1. 達成したいゴール（状態）を一文にする。',
        '2. 現在の状況と、すでに試したことを書く。',
        '3. 期限・予算・使える人員などの制約を確認する。',
        '4. Jenniferが作業を小さな手順に分け、必要なら調査Jenny・開発Rain・文書Chloe・経理Ashi-ne，などの担当候補を示す。',
        '5. 技術変更は総司令Go、社外への送信・公開は社長Goを確認してから実行する。',
        '今すぐ具体案を作るため、まず「何を解決したいか」と「いつまでに必要か」を教えてください。分からない項目は未定で構いません。',
      ].join('\n');
    }

    if (question.length <= 12) {
      return '「' + question + '」についてですね。正確に答えるため、対象（誰・どの業務・どの画面）と、知りたいこと（意味・手順・判断）のどちらかを一つ教えてください。';
    }
    return [
      'ご質問の「' + question + '」について、確認できている情報と不足情報を分けます。',
      '現時点で確認できているのは、ご質問の文面だけです。対象者・対象画面・発生した状況・希望する結果がまだ分からないため、事実を決めつけた手順は提示しません。',
      '次に確認したい情報は、①対象（誰／どの業務／どの画面）、②現在の状態またはエラー全文、③希望する完了状態、④期限や予算などの制約です。',
      'この4点が分かれば、担当候補、実施順、承認が必要な箇所、確認方法まで具体的な手順にして回答します。',
    ].join('\n');
  };

  type ChatLanguage = 'ja' | 'en' | 'zh' | 'ko' | 'fr' | 'es' | 'de' | 'pt' | 'it' | 'ar' | 'hi';
  const detectChatLanguage = (text: string): ChatLanguage => {
    if (/[ぁ-ゟ゠-ヿ]/.test(text)) return 'ja';
    if (/[\uac00-\ud7af]/.test(text)) return 'ko';
    if (/[\u0600-\u06ff]/.test(text)) return 'ar';
    if (/[\u0900-\u097f]/.test(text)) return 'hi';
    if (/[\u4e00-\u9fff]/.test(text)) return 'zh';
    const q = text.toLowerCase();
    // Distinguish common Portuguese constructions before Spanish's shared word "como".
    if (/\b(como posso informar|posso informar|obrigado|obrigada|relatório|relatorio|equipe|organograma|apoio|trabalho)\b/.test(q)) return 'pt';
    if (/\b(hola|buenos|gracias|quién|quien|qué|que|cómo|como|equipo|organigrama|apoyo|trabajo)\b/.test(q) || /¿|¡/.test(q)) return 'es';
    if (/\b(bonjour|bonsoir|merci|qui|quoi|comment|équipe|organigramme|soutien|travail|salut)\b/.test(q) || /[àâçéèêëîïôùûüÿœ]/.test(q)) return 'fr';
    if (q === 'olá') return 'pt';
    if (/\b(olá|obrigado|obrigada|quem|equipe|organograma|apoio|trabalho|como)\b/.test(q) || /[ãõ]/.test(q)) return 'pt';
    if (/\b(ciao|grazie|chi|cosa|come|squadra|organigramma|supporto|lavoro)\b/.test(q)) return 'it';
    if (/\b(hallo|guten|danke|wer|was|wie|team|organigramm|unterstützung|arbeit)\b/.test(q) || /[äöüß]/.test(q)) return 'de';
    if (/\b(hello|hi|hey|who|what|how|team|org chart|organization|support|work|role|good morning)\b/.test(q)) return 'en';
    return 'en';
  };

  const localizedJenniferReply = (raw: string): { text: string; language: ChatLanguage } => {
    const lang = detectChatLanguage(raw);
    if (lang === 'ja') return { text: buildLocalJenniferReply(raw), language: lang };
    const q = raw.toLowerCase();
    const isGreeting = /^(hello|hi|hey|good morning|good afternoon|good evening|hola|bonjour|bonsoir|salut|hallo|guten tag|ciao|olá|ola|안녕|안녕하세요|你好|您好|مرحبا|नमस्ते)[!.?！。\s]*$/i.test(raw.trim());
    const intent = /organi[sz]ation|org chart|team|who does|roles|organigramme|organigrama|組織|组织|조직|organigramm|organograma|squadra|equipo|فريق|संगठन/i.test(q)
      ? 'org'
      : /ashi[-‐ー]?ne|アシーネ|阿什|아시네/i.test(q) ? 'ashi'
      : /reed[_＿]?mow|리드|営業支援|里德/i.test(q) ? 'reed'
      : /manus/i.test(q) ? 'manus'
      : /jennifer|ジェニファー|제니퍼/i.test(q) ? 'jennifer'
      : /muse|뮤즈/i.test(q) ? 'muse'
      : /rain|레인/i.test(q) ? 'rain'
      : /neon|네온/i.test(q) ? 'neon'
      : /workflow|process|how.*work|業務|流程|업무|procédure|proceso|ablauf|processo|flusso/i.test(q) ? 'workflow'
      : /approval|approve|承認|批准|승인|approbation|aprobación|genehmigung|aprovação|approvazione/i.test(q) ? 'approval'
      : /expense|reimburse|経費|报销|비용|dépense|gasto|ausgabe|despesa|spesa/i.test(q) ? 'expense'
      : /attendance|timesheet|勤怠|出勤|打刻|出退勤|出勤|근태|présence|asistencia|anwesenheit|presença|presenza/i.test(q) ? 'attendance'
      : /fukuoka\.website|web project|website|web案件|福岡|ウェブ|sitio web|site web|webseite|sítio|sito web/i.test(q) ? 'web'
      : /report.*(president|président|presidente|präsident)|((president|président|presidente|präsident).*(report|inform|contact|email))|direct.*report|informar.*presidente|reportar.*presidente|報告.*社長|社長.*(報告|メール|連絡)|direct.*(président|presidente)|informer.*président|berichten.*präsident|präsident(en)?.*bericht|bericht.*präsident|riferire.*presidente|presidente.*riferire|报告.*(总裁|社长)|向.*(总裁|社长).*(报告|汇报)|사장.*(보고|이메일)|대표.*보고|تقرير.*الرئيس|الرئيس.*(تقرير|بريد)|रिपोर्ट.*अध्यक्ष|अध्यक्ष.*(रिपोर्ट|ईमेल)/i.test(q) ? 'report'
      : /api|seo|cms|html|css|javascript|typescript|firebase|github|domain|server|https|ssl|responsive|ui|ux/i.test(q) ? 'glossary'
      : 'unknown';

    const replies: Record<Exclude<ChatLanguage, 'ja'>, Record<string, string>> = {
      en: {
        report: "You can report directly to the president by emailing asss@fukuoka.website. [Email the president](mailto:asss@fukuoka.website?subject=Direct%20report%20to%20the%20President). Put the report topic and urgency in the subject. In the message, clearly state the report details, urgency (urgent/normal), and the deadline by which a response or decision is needed. You may also include background, the decision requested, and supporting files. Example subject: [URGENT] Service issue / decision needed by 3:00 PM today.",
        greeting: "Hello! I'm Jennifer 😊 I can help with ［ assie ，Productions - Fukuoka ．］'s organization, workflows, approvals, expenses, attendance, web projects, and technical terms. What would you like to work through?",
        org: "［ assie ，Productions - Fukuoka ．］ / Office Org Chart:\n• President & Commander-in-Chief: assie (overall leadership and final decisions)\n• Strategy and coordination: Jennifer\n• Vice President and technical execution: Muse\n• Administration and accounting: Ashi-ne, supported by Jenny\n• Sales: Reed_Mow, supported by Sakana-kun\n• Research: Jenny\n• Development: Rain\n• Editing and documents: Chloe\n• Operations: Manus (active)\n• Research and development: Sakana-kun\n• Internal audit: Neon\n• Google AI Studio builder and overall support: Guruguru-san\nInternal use only; paid operation discontinued. Current capital: JPY 0. Monthly sales target: JPY 200,000.\nMission: If one person stumbles, we can help one another so nobody has to struggle alone.",
        ashi: "Ashi-ne handles administration and accounting. Jenny is the support person, helping with document checks, research, and organizing records.",
        reed: "Reed_Mow handles sales and sales-email coordination. Sakana-kun supports the sales role and provides research and development input. External messages require President Go approval.",
        manus: "Manus is currently active as the operations executor. Manus handles assigned practical tasks and approved routine work. Actions affecting external parties or important systems must stay within the approved scope.",
        jennifer: "Jennifer is the strategy and coordination lead. She clarifies requests, organizes plans, assigns work to the appropriate roles, and tracks open questions. She does not invent missing facts.",
        muse: "Muse is Vice President and leads technical execution and technical operations. Significant system changes require Commander-in-Chief Go approval.",
        rain: "Rain leads development, including implementation, code fixes, testing, and GitHub change management.",
        neon: "Neon is responsible for independent internal audits of permissions, approvals, operating rules, and process evidence.",
        workflow: "Typical workflow:\n1. The requester states the goal, deadline, deliverable, and constraints.\n2. Jennifer clarifies the request and assigns the relevant owner.\n3. The owner completes the work and records evidence and unresolved points.\n4. Technical or system changes require Commander-in-Chief Go; external publication or sending requires President Go.\n5. Execute after approval and record the outcome. Neon can independently review the process.",
        approval: "Approval gates:\n• Commander-in-Chief Go: technical, system, code, or plan changes.\n• President Go: external emails, public communications, and website publication.\nIf both apply, obtain both approvals before acting. State exactly what will be done, by whom, when, and where.",
        expense: "Expense workflow: attach the receipt or invoice; check date, vendor, description, amount, tax rate, and payment method; choose an appropriate account category; submit for approval; then record it. Self-approval is not allowed. Never guess unreadable document details.",
        attendance: "Attendance: each person records their own start, break, and finish times. Do not clock in for another person. For a missed or incorrect punch, submit a correction request with the date, correct time, and reason for approval.",
        web: "fukuoka.website is ［ assie ，Productions - Fukuoka ．］'s central web hub. For a web project, clarify the client's industry, audience, current site, pain point, desired outcome, required pages/features, scope, deadline, and estimate. Obtain President Go before external outreach or publication. Share the client URL and goal to prepare a specific plan.",
        glossary: "A quick definition: an API is an interface that lets software systems exchange data or use each other's functions. If you tell me which term you mean, I can explain it with a practical example.",
        unknown: "I understood your question as: “" + raw + "”. I can help, but I need one detail to avoid guessing: are you looking for an explanation, a decision/recommendation, or help carrying out a task? Share the relevant context and constraints, and I’ll give a specific answer."
      },
      zh: {
        report: "你可以发送邮件至 asss@fukuoka.website，直接向社长报告。[给社长发送邮件](mailto:asss@fukuoka.website?subject=%E7%9B%B4%E6%8E%A5%E5%90%91%E7%A4%BE%E9%95%BF%E6%8A%A5%E5%91%8A)。请在主题中写明报告要点和紧急程度，并在正文中明确写出报告内容、紧急程度（紧急／普通）以及需要处理或答复的期限。也可以补充背景、希望社长作出的决定和相关资料。",
        greeting: "你好！我是 Jennifer 😊 我可以用中文协助你了解 ［ assie ，Productions - Fukuoka ．］ 的组织、工作流程、审批、费用、考勤、网站项目和技术术语。你想先讨论什么？",
        org: "［ assie ，Productions - Fukuoka ．］／Office Org Chart 组织架构：\n• 社长／总司令：assie（整体统筹与最终决策）\n• 战略与协调：Jennifer\n• 副社长／技术执行：Muse\n• 行政与会计：Ashi-ne，Jenny 提供支持\n• 销售：Reed_Mow，さかなクン提供支持\n• 调查：Jenny\n• 开发：Rain\n• 编辑与文档：Chloe\n• 实务执行：Manus（正在运行）\n• 研究开发：さかなクン\n• 内部审计：Neon\n• Google AI Studio builder／整体支持：グルグルさん\n仅供内部使用，已停止付费运营。当前资本金为0，月销售目标为20万日元。\n理念：即使有人遇到困难，只要大家互相帮助，就不必独自承受痛苦。",
        ashi: "Ashi-ne 负责行政和会计，Jenny 是支援人员，协助整理凭证、核对资料和调查信息。",
        reed: "Reed_Mow 负责销售和销售邮件协调，さかなクン提供销售支持以及研发方面的信息。对外发送信息前必须取得社长Go批准。",
        manus: "Manus 目前正在运行，负责实务执行、分配的任务以及已批准的日常工作。涉及外部或重要系统的操作必须在批准范围内进行。",
        jennifer: "Jennifer 负责战略规划和团队协调。她会整理需求、制定计划、分配负责人并跟踪待确认事项，不会编造缺失的信息。",
        muse: "Muse 是副社长兼技术执行负责人，负责技术实施和技术运营。重要系统变更需要总司令Go批准。",
        rain: "Rain 负责开发，包括功能实现、代码修复、测试和 GitHub 变更管理。",
        neon: "Neon 负责独立内部审计，检查权限、审批、运营规则和流程记录。",
        workflow: "基本工作流程：\n1. 申请人说明目标、期限、交付成果和限制条件。\n2. Jennifer 整理需求并分配合适的负责人。\n3. 负责人执行工作，记录依据、成果和未解决事项。\n4. 技术或系统变更需要总司令Go；对外发送或公开发布需要社长Go。\n5. 获批后执行并记录结果，必要时由Neon独立检查。",
        approval: "审批规则：\n• 总司令Go：技术、系统、代码或计划变更。\n• 社长Go：对外邮件、公开信息和网站发布。\n如果两种审批都适用，必须在执行前取得两项批准。请明确说明执行内容、负责人、时间和对象。",
        expense: "费用报销流程：上传收据或发票，核对日期、商家、内容、金额、税率和支付方式；选择合适的会计科目；提交审批后登记。禁止自我审批。无法辨认的内容不得猜测。",
        attendance: "考勤由本人记录上班、休息和下班时间，不得代替他人打卡。漏打或错误时，请提交更正申请，并注明日期、正确时间和原因，等待批准。",
        web: "fukuoka.website 是 ［ assie ，Productions - Fukuoka ．］ 的核心网站平台。网站项目应先确认客户行业、目标用户、现有网站、问题、目标、所需页面和功能、工作范围、期限及报价条件。对外联系或发布前必须取得社长Go批准。请提供客户网址和目标，我可以制定具体方案。",
        glossary: "简单解释：API 是让不同软件系统交换数据或调用功能的接口。告诉我具体术语，我可以用实际例子解释。",
        unknown: "我理解你的问题是：“" + raw + "”。为了避免猜测，请补充一个信息：你需要概念说明、决策建议，还是实际操作协助？提供相关背景和限制后，我会用中文给出具体答复。"
      },
      ko: {
        report: "asss@fukuoka.website 로 이메일을 보내 사장에게 직접 보고할 수 있습니다. [사장에게 이메일 보내기](mailto:asss@fukuoka.website?subject=%EC%82%AC%EC%9E%A5%EC%97%90%EA%B2%8C%20%EC%A7%81%EC%A0%91%20%EB%B3%B4%EA%B3%A0). 제목에는 보고 요점과 긴급도를 적고, 본문에는 보고 내용, 긴급도(긴급/일반), 조치 또는 답변이 필요한 기한을 명확히 적어 주세요. 필요한 경우 배경, 요청하는 판단, 관련 자료도 첨부하세요.",
        greeting: "안녕하세요! Jennifer입니다 😊 ［ assie ，Productions - Fukuoka ．］의 조직, 업무 흐름, 승인, 경비, 근태, 웹 프로젝트와 기술 용어를 한국어로 도와드릴게요. 무엇부터 살펴볼까요?",
        org: "［ assie ，Productions - Fukuoka ．］／Office Org Chart 조직도:\n• 사장／총사령관: assie (전체 총괄 및 최종 결정)\n• 전략·조정: Jennifer\n• 부사장·기술 실행: Muse\n• 사무·회계: Ashi-ne, 지원: Jenny\n• 영업: Reed_Mow, 지원: さかなクン\n• 조사: Jenny\n• 개발: Rain\n• 편집·문서: Chloe\n• 실무 실행: Manus (가동 중)\n• 연구개발: さかなクン\n• 내부 감사: Neon\n• Google AI Studio builder·전체 지원: グルグルさん\n사내 전용이며 유료 운영은 중단되었습니다. 현재 자본금은 0엔, 월 매출 목표는 20만 엔입니다.\n경영 이념: 누군가 넘어져도 모두가 서로 도우면 힘든 일을 혼자 감당하지 않아도 됩니다.",
        ashi: "Ashi-ne은 사무와 회계를 담당하고, Jenny가 증빙 정리와 자료 확인 및 조사 업무를 지원합니다.",
        reed: "Reed_Mow는 영업과 영업 메일 관리를 담당합니다. さかなクン이 영업 지원과 연구개발 정보를 제공합니다. 외부 발송 전에는 사장Go 승인이 필요합니다.",
        manus: "Manus는 현재 가동 중인 실무 실행 담당입니다. 배정된 실무와 승인된 정형 업무를 수행합니다. 외부에 영향을 주거나 시스템을 크게 변경하는 작업은 승인 범위 안에서만 진행합니다.",
        jennifer: "Jennifer는 전략·기획 및 조정 담당입니다. 요청을 정리하고 계획을 세우며 담당자를 배정하고 미확인 사항을 관리합니다. 확인되지 않은 사실을 만들어내지 않습니다.",
        muse: "Muse는 부사장 겸 기술 실행 담당으로 기술 구현과 운영을 맡습니다. 중요한 시스템 변경에는 총사령관Go 승인이 필요합니다.",
        rain: "Rain은 개발 담당으로 기능 구현, 코드 수정, 테스트, GitHub 변경 관리를 수행합니다.",
        neon: "Neon은 권한, 승인, 운영 규칙과 업무 기록을 독립적으로 점검하는 내부 감사 담당입니다.",
        workflow: "기본 업무 흐름:\n1. 요청자가 목표, 기한, 결과물과 제약을 전달합니다.\n2. Jennifer가 요청을 정리하고 담당자를 배정합니다.\n3. 담당자가 실행하고 근거, 결과, 미해결 사항을 기록합니다.\n4. 기술·시스템 변경은 총사령관Go, 외부 발송·공개는 사장Go 승인이 필요합니다.\n5. 승인 후 실행하고 결과를 기록합니다. 필요하면 Neon이 독립 점검합니다.",
        approval: "승인 기준:\n• 총사령관Go: 기술, 시스템, 코드 또는 계획 변경.\n• 사장Go: 외부 이메일, 대외 발표, 웹사이트 공개.\n두 승인 모두 해당하면 실행 전에 모두 받아야 합니다. 무엇을 누가 언제 어디에 실행하는지 명확히 적어 주세요.",
        expense: "경비 정산: 영수증이나 청구서를 첨부하고 날짜, 거래처, 내용, 금액, 세율, 결제 방법을 확인합니다. 적절한 계정과목을 선택해 승인을 요청한 뒤 기록합니다. 자기 승인은 금지하며 읽을 수 없는 정보는 추측하지 않습니다.",
        attendance: "근태는 본인이 출근, 휴식, 퇴근 시간을 직접 기록합니다. 대리 타각은 하지 않습니다. 누락이나 오류가 있으면 날짜, 정확한 시간, 사유를 적어 수정 신청 후 승인을 받습니다.",
        web: "fukuoka.website는 ［ assie ，Productions - Fukuoka ．］의 핵심 웹 거점입니다. 웹 프로젝트는 고객 업종, 대상, 기존 사이트, 문제, 목표, 필요한 페이지·기능, 범위, 일정과 견적 조건을 확인합니다. 외부 연락이나 공개 전에는 사장Go 승인을 받습니다. 고객 URL과 목표를 알려주시면 구체적인 계획을 만들겠습니다.",
        glossary: "간단한 설명: API는 서로 다른 소프트웨어가 데이터를 주고받거나 기능을 호출하도록 연결하는 인터페이스입니다. 용어를 알려주시면 실제 사례로 설명하겠습니다.",
        unknown: "질문을 이렇게 이해했습니다: “" + raw + "”. 추측하지 않고 구체적으로 답하려면 한 가지를 확인하고 싶습니다. 개념 설명, 의사결정 조언, 실제 작업 지원 중 무엇이 필요하신가요? 관련 배경과 제약을 알려주시면 한국어로 답하겠습니다."
      },
      fr: {
        report: "Vous pouvez faire un rapport directement au président par e-mail à asss@fukuoka.website. [Envoyer un e-mail au président](mailto:asss@fukuoka.website?subject=Rapport%20direct%20au%20president). Indiquez le sujet du rapport et son niveau d'urgence dans l'objet. Dans le message, précisez le contenu du rapport, le degré d'urgence (urgent/normal) et la date limite de réponse ou de décision. Ajoutez si nécessaire le contexte, la décision attendue et les pièces justificatives.",
        greeting: "Bonjour ! Je suis Jennifer 😊 Je peux vous aider en français sur l’organisation d’［ assie ，Productions - Fukuoka ．］, les responsabilités, les procédures, les validations, les frais, les présences, les projets web et le vocabulaire technique. Que souhaitez-vous examiner ?",
        org: "Organigramme ［ assie ，Productions - Fukuoka ．］ / Office Org Chart :\n• Président et commandant en chef : assie (direction générale et décision finale)\n• Stratégie et coordination : Jennifer\n• Vice-président et exécution technique : Muse\n• Administration et comptabilité : Ashi-ne, avec le soutien de Jenny\n• Ventes : Reed_Mow, avec le soutien de さかなクン\n• Recherche : Jenny\n• Développement : Rain\n• Édition et documents : Chloe\n• Opérations : Manus (actif)\n• Recherche et développement : さかなクン\n• Audit interne : Neon\n• Google AI Studio builder et soutien global : グルグルさん\nUsage interne uniquement ; exploitation payante arrêtée. Capital actuel : 0 JPY. Objectif mensuel de ventes : 200 000 JPY.\nMission : si quelqu’un trébuche, l’entraide permet à chacun de ne pas affronter les difficultés seul.",
        ashi: "Ashi-ne est responsable de l’administration et de la comptabilité. Jenny apporte son soutien pour classer les justificatifs, vérifier les documents et effectuer des recherches.",
        reed: "Reed_Mow est responsable des ventes et de la coordination des e-mails commerciaux. さかなクン apporte un soutien commercial et des connaissances en R&D. Toute communication externe nécessite l’accord du président (President Go).",
        manus: "Manus est actuellement actif en tant que responsable de l’exécution opérationnelle. Il réalise les tâches attribuées et les opérations courantes approuvées. Toute action externe ou modification importante doit rester dans le périmètre autorisé.",
        jennifer: "Jennifer pilote la stratégie et la coordination. Elle clarifie les demandes, organise les plans, attribue les responsabilités et suit les points à confirmer. Elle n’invente pas les informations manquantes.",
        muse: "Muse est vice-président et responsable de l’exécution technique et des opérations techniques. Les changements importants du système nécessitent l’accord du commandant en chef.",
        rain: "Rain est responsable du développement : implémentation, corrections de code, tests et gestion des modifications sur GitHub.",
        neon: "Neon assure l’audit interne indépendant des autorisations, validations, règles de fonctionnement et preuves de processus.",
        workflow: "Processus de travail habituel :\n1. Le demandeur précise l’objectif, le délai, le livrable et les contraintes.\n2. Jennifer clarifie la demande et désigne le responsable.\n3. Le responsable effectue le travail et consigne les éléments justificatifs et les points en suspens.\n4. Les changements techniques nécessitent Commander-in-Chief Go ; les envois et publications externes nécessitent President Go.\n5. Après validation, exécuter et consigner le résultat. Neon peut effectuer un contrôle indépendant.",
        approval: "Règles de validation :\n• Commander-in-Chief Go : changements techniques, système, code ou plan.\n• President Go : e-mails externes, communications publiques et publication du site.\nSi les deux s’appliquent, obtenez les deux validations avant d’agir. Précisez l’action, le responsable, la date et le destinataire.",
        expense: "Frais : joindre le reçu ou la facture ; vérifier la date, le fournisseur, l’objet, le montant, la taxe et le mode de paiement ; choisir la catégorie comptable ; demander l’approbation puis enregistrer. L’auto-approbation est interdite. Ne devinez jamais les données illisibles.",
        attendance: "Présences : chaque personne enregistre elle-même ses heures de début, de pause et de fin. Aucun pointage à la place d’un collègue. En cas d’oubli ou d’erreur, soumettez une demande de correction avec la date, l’heure exacte et le motif.",
        web: "fukuoka.website est le pôle web central d’［ assie ，Productions - Fukuoka ．］. Pour un projet web, clarifiez le secteur du client, son public, le site actuel, le problème, le résultat souhaité, les pages et fonctions nécessaires, le périmètre, le délai et le devis. Obtenez President Go avant tout contact externe ou publication. Envoyez l’URL du client et l’objectif pour préparer un plan précis.",
        glossary: "Définition rapide : une API est une interface permettant à des logiciels d’échanger des données ou d’utiliser leurs fonctions. Indiquez le terme précis et je l’expliquerai avec un exemple concret.",
        unknown: "J’ai compris votre question ainsi : « " + raw + " ». Pour éviter toute supposition, pouvez-vous préciser un point : souhaitez-vous une explication, une recommandation pour prendre une décision ou une aide pratique ? Avec le contexte et les contraintes, je pourrai répondre précisément en français."
      },
      es: {
        report: "Puedes informar directamente al presidente escribiendo a asss@fukuoka.website. [Enviar un correo al presidente](mailto:asss@fukuoka.website?subject=Informe%20directo%20al%20presidente). Incluye el tema del informe y su urgencia en el asunto. En el cuerpo, especifica el contenido del informe, la urgencia (urgente/normal) y la fecha límite para responder o tomar una decisión. Añade, si hace falta, el contexto, la decisión solicitada y los documentos de apoyo.",
        greeting: "¡Hola! Soy Jennifer 😊 Puedo ayudarte en español con la organización de ［ assie ，Productions - Fukuoka ．］, las responsabilidades, los procesos, las aprobaciones, los gastos, la asistencia, los proyectos web y los términos técnicos. ¿Qué quieres revisar?",
        org: "Organigrama de ［ assie ，Productions - Fukuoka ．］ / Office Org Chart:\n• Presidente y comandante en jefe: assie (dirección general y decisión final)\n• Estrategia y coordinación: Jennifer\n• Vicepresidente y ejecución técnica: Muse\n• Administración y contabilidad: Ashi-ne, con apoyo de Jenny\n• Ventas: Reed_Mow, con apoyo de さかなクン\n• Investigación: Jenny\n• Desarrollo: Rain\n• Edición y documentos: Chloe\n• Operaciones: Manus (activo)\n• Investigación y desarrollo: さかなクン\n• Auditoría interna: Neon\n• Google AI Studio builder y apoyo general: グルグルさん\nSolo para uso interno; la operación de pago está suspendida. Capital actual: 0 JPY. Objetivo mensual de ventas: 200.000 JPY.\nMisión: si alguien tropieza, podemos ayudarnos mutuamente para que nadie tenga que afrontar las dificultades en soledad.",
        ashi: "Ashi-ne se encarga de administración y contabilidad. Jenny le presta apoyo organizando justificantes, revisando documentos y realizando investigaciones.",
        reed: "Reed_Mow se encarga de ventas y de coordinar los correos comerciales. さかなクン apoya las ventas y aporta conocimientos de investigación y desarrollo. Los mensajes externos requieren la aprobación del presidente (President Go).",
        manus: "Manus está activo como responsable de ejecución operativa. Realiza tareas asignadas y trabajos rutinarios aprobados. Las acciones externas o los cambios importantes deben mantenerse dentro del alcance autorizado.",
        jennifer: "Jennifer dirige la estrategia y la coordinación. Aclara solicitudes, organiza planes, asigna responsables y sigue los asuntos pendientes. No inventa datos que faltan.",
        muse: "Muse es vicepresidente y responsable de la ejecución técnica y las operaciones técnicas. Los cambios importantes del sistema requieren la aprobación del comandante en jefe.",
        rain: "Rain dirige el desarrollo: implementación, corrección de código, pruebas y gestión de cambios en GitHub.",
        neon: "Neon realiza auditorías internas independientes de permisos, aprobaciones, normas operativas y evidencias de los procesos.",
        workflow: "Proceso habitual:\n1. La persona solicitante indica el objetivo, el plazo, el resultado esperado y las restricciones.\n2. Jennifer aclara la solicitud y asigna a la persona responsable.\n3. La persona responsable realiza el trabajo y registra evidencias y asuntos pendientes.\n4. Los cambios técnicos requieren Commander-in-Chief Go; los envíos y publicaciones externas requieren President Go.\n5. Tras la aprobación, se ejecuta y se registra el resultado. Neon puede revisar el proceso de forma independiente.",
        approval: "Reglas de aprobación:\n• Commander-in-Chief Go: cambios técnicos, del sistema, del código o del plan.\n• President Go: correos externos, comunicaciones públicas y publicación del sitio web.\nSi se aplican ambas, hay que obtener las dos aprobaciones antes de actuar. Indica qué se hará, quién lo hará, cuándo y a quién.",
        expense: "Gastos: adjunta el recibo o la factura; comprueba fecha, proveedor, concepto, importe, impuesto y método de pago; elige la categoría contable; solicita aprobación y registra el gasto. No se permite la autoaprobación. No inventes datos ilegibles.",
        attendance: "Asistencia: cada persona registra sus propias horas de entrada, descanso y salida. No fiches por otra persona. Si falta un registro o es incorrecto, presenta una solicitud de corrección con la fecha, la hora correcta y el motivo para su aprobación.",
        web: "fukuoka.website es el centro web de ［ assie ，Productions - Fukuoka ．］. Para un proyecto web, aclara el sector del cliente, su público, el sitio actual, el problema, el resultado deseado, las páginas y funciones necesarias, el alcance, el plazo y el presupuesto. Obtén President Go antes de contactar externamente o publicar. Comparte la URL del cliente y el objetivo para preparar un plan concreto.",
        glossary: "Definición rápida: una API es una interfaz que permite a distintos programas intercambiar datos o utilizar funciones entre sí. Dime qué término quieres conocer y lo explicaré con un ejemplo práctico.",
        unknown: "Entiendo que preguntas: «" + raw + "». Para no hacer suposiciones, necesito aclarar algo: ¿buscas una explicación, una recomendación para decidir o ayuda para realizar una tarea? Comparte el contexto y las limitaciones y te responderé de forma concreta en español."
      },
      de: {
        report: "Du kannst dem Präsidenten direkt per E-Mail an asss@fukuoka.website berichten. [E-Mail an den Präsidenten](mailto:asss@fukuoka.website?subject=Direktbericht%20an%20den%20Praesidenten). Nenne im Betreff das Thema und die Dringlichkeit. Schreibe in den Nachrichtentext den Bericht, die Dringlichkeit (dringend/normal) und die Frist für eine Antwort oder Entscheidung. Ergänze bei Bedarf den Hintergrund, die gewünschte Entscheidung und relevante Unterlagen.",
        greeting: "Hallo! Ich bin Jennifer 😊 Ich unterstütze Sie auf Deutsch bei Organisation, Zuständigkeiten, Abläufen, Freigaben, Ausgaben, Arbeitszeiten, Webprojekten und Fachbegriffen von ［ assie ，Productions - Fukuoka ．］. Womit sollen wir anfangen?",
        org: "Organigramm von ［ assie ，Productions - Fukuoka ．］ / Office Org Chart:\n• Präsident und Oberbefehlshaber: assie (Gesamtleitung und letzte Entscheidung)\n• Strategie und Koordination: Jennifer\n• Vizepräsident und technische Umsetzung: Muse\n• Verwaltung und Buchhaltung: Ashi-ne, unterstützt von Jenny\n• Vertrieb: Reed_Mow, unterstützt von さかなクン\n• Recherche: Jenny\n• Entwicklung: Rain\n• Redaktion und Dokumente: Chloe\n• Operative Ausführung: Manus (aktiv)\n• Forschung und Entwicklung: さかなクン\n• Interne Prüfung: Neon\n• Google AI Studio builder und Gesamtunterstützung: グルグルさん\nNur für den internen Gebrauch; kostenpflichtiger Betrieb eingestellt. Aktuelles Kapital: 0 JPY. Monatliches Umsatzziel: 200.000 JPY.\nLeitgedanke: Wenn jemand stolpert, können wir einander helfen, damit niemand Schwierigkeiten allein tragen muss.",
        ashi: "Ashi-ne ist für Verwaltung und Buchhaltung zuständig. Jenny unterstützt bei Belegen, Dokumentenprüfung und Recherche.",
        reed: "Reed_Mow verantwortet den Vertrieb und die Koordination von Vertriebs-E-Mails. さかなクン unterstützt den Vertrieb und liefert F&E-Erkenntnisse. Externe Nachrichten benötigen die Freigabe des Präsidenten.",
        manus: "Manus ist derzeit als operative Ausführung aktiv. Manus erledigt zugewiesene praktische Aufgaben und freigegebene Routinearbeiten. Externe oder wichtige Systemaktionen müssen im genehmigten Rahmen bleiben.",
        jennifer: "Jennifer leitet Strategie und Koordination. Sie klärt Anfragen, strukturiert Pläne, weist Zuständigkeiten zu und verfolgt offene Fragen. Fehlende Fakten werden nicht erfunden.",
        muse: "Muse ist Vizepräsident und verantwortlich für technische Umsetzung und technischen Betrieb. Größere Systemänderungen benötigen die Freigabe des Oberbefehlshabers.",
        rain: "Rain verantwortet die Entwicklung: Implementierung, Codekorrekturen, Tests und GitHub-Änderungsverwaltung.",
        neon: "Neon führt unabhängige interne Prüfungen von Berechtigungen, Freigaben, Betriebsregeln und Prozessnachweisen durch.",
        workflow: "Typischer Ablauf:\n1. Die anfragende Person nennt Ziel, Frist, Ergebnis und Einschränkungen.\n2. Jennifer klärt die Anfrage und bestimmt die zuständige Person.\n3. Die zuständige Person erledigt die Arbeit und dokumentiert Belege und offene Punkte.\n4. Technische Änderungen benötigen Commander-in-Chief Go; externe Sendungen und Veröffentlichungen benötigen President Go.\n5. Nach Freigabe ausführen und Ergebnis dokumentieren. Neon kann den Ablauf unabhängig prüfen.",
        approval: "Freigaberegeln:\n• Commander-in-Chief Go: technische, System-, Code- oder Planänderungen.\n• President Go: externe E-Mails, öffentliche Kommunikation und Website-Veröffentlichungen.\nWenn beides gilt, müssen beide Freigaben vor der Ausführung vorliegen. Beschreiben Sie genau, was wer wann und wohin tun soll.",
        expense: "Ausgaben: Beleg oder Rechnung anhängen; Datum, Anbieter, Zweck, Betrag, Steuersatz und Zahlungsart prüfen; passende Kontenkategorie wählen; Freigabe einholen und anschließend erfassen. Selbstfreigabe ist verboten. Unleserliche Angaben nicht erraten.",
        attendance: "Arbeitszeiten: Jede Person erfasst Arbeitsbeginn, Pausen und Arbeitsende selbst. Keine Stempelung für andere. Bei fehlenden oder falschen Einträgen einen Korrekturantrag mit Datum, korrekter Uhrzeit und Begründung stellen.",
        web: "fukuoka.website ist die zentrale Webplattform von ［ assie ，Productions - Fukuoka ．］. Bei Webprojekten sind Branche, Zielgruppe, aktuelle Website, Problem, gewünschtes Ergebnis, benötigte Seiten und Funktionen, Umfang, Frist und Angebot zu klären. Vor externer Ansprache oder Veröffentlichung ist President Go erforderlich. Senden Sie Kunden-URL und Ziel für einen konkreten Plan.",
        glossary: "Kurz erklärt: Eine API ist eine Schnittstelle, über die Software Daten austauscht oder Funktionen anderer Systeme nutzt. Nennen Sie den Begriff, dann erkläre ich ihn anhand eines Beispiels.",
        unknown: "Ich verstehe Ihre Frage so: „" + raw + "“. Damit ich nichts erfinde, brauche ich eine kurze Klärung: Möchten Sie eine Erklärung, eine Entscheidungsempfehlung oder praktische Hilfe bei einer Aufgabe? Mit Kontext und Rahmenbedingungen antworte ich konkret auf Deutsch."
      },
      pt: {
        report: "Pode enviar um relatório diretamente ao presidente pelo e-mail asss@fukuoka.website. [Enviar e-mail ao presidente](mailto:asss@fukuoka.website?subject=Relatorio%20direto%20ao%20presidente). No assunto, indique o tema e a urgência. No corpo da mensagem, informe o conteúdo do relatório, o nível de urgência (urgente/normal) e o prazo para resposta ou decisão. Se necessário, inclua o contexto, a decisão solicitada e documentos de apoio.",
        greeting: "Olá! Sou Jennifer 😊 Posso ajudar em português com a organização da ［ assie ，Productions - Fukuoka ．］, responsabilidades, processos, aprovações, despesas, frequência, projetos web e termos técnicos. O que gostaria de analisar?",
        org: "Organograma ［ assie ，Productions - Fukuoka ．］ / Office Org Chart:\n• Presidente e comandante-chefe: assie\n• Estratégia e coordenação: Jennifer\n• Vice-presidente e execução técnica: Muse\n• Administração e contabilidade: Ashi-ne, com apoio de Jenny\n• Vendas: Reed_Mow, com apoio de さかなクン\n• Pesquisa: Jenny\n• Desenvolvimento: Rain\n• Edição e documentos: Chloe\n• Operações: Manus (ativo)\n• Pesquisa e desenvolvimento: さかなクン\n• Auditoria interna: Neon\n• Google AI Studio builder e apoio geral: グルグルさん\nUso interno; operação paga encerrada. Capital atual: 0 JPY. Meta mensal de vendas: 200.000 JPY.",
        ashi: "Ashi-ne cuida da administração e da contabilidade. Jenny apoia a organização de comprovantes, a conferência de documentos e as pesquisas.",
        reed: "Reed_Mow cuida das vendas e dos e-mails comerciais. さかなクン oferece apoio comercial e informações de pesquisa e desenvolvimento. Comunicações externas exigem aprovação do presidente.",
        manus: "Manus está ativo na execução operacional, realizando tarefas atribuídas e atividades rotineiras aprovadas. Ações externas ou alterações importantes devem respeitar o escopo aprovado.",
        jennifer: "Jennifer coordena estratégia e planejamento. Ela esclarece solicitações, organiza planos, atribui responsáveis e acompanha pendências, sem inventar informações ausentes.",
        muse: "Muse é vice-presidente e responsável pela execução técnica e pelas operações técnicas. Mudanças importantes no sistema exigem aprovação do comandante-chefe.",
        rain: "Rain lidera o desenvolvimento, incluindo implementação, correções de código, testes e gestão de alterações no GitHub.",
        neon: "Neon realiza auditorias internas independentes de permissões, aprovações, regras operacionais e registros dos processos.",
        workflow: "Fluxo de trabalho:\n1. A pessoa solicitante informa objetivo, prazo, entrega e restrições.\n2. Jennifer esclarece a solicitação e designa o responsável.\n3. O responsável executa o trabalho e registra evidências e pendências.\n4. Alterações técnicas exigem Commander-in-Chief Go; envios e publicações externas exigem President Go.\n5. Após a aprovação, executar e registrar o resultado. Neon pode revisar o processo de forma independente.",
        approval: "Regras de aprovação:\n• Commander-in-Chief Go: alterações técnicas, de sistema, código ou plano.\n• President Go: e-mails externos, comunicações públicas e publicação do site.\nQuando ambos se aplicarem, obtenha as duas aprovações antes de agir. Informe exatamente o que será feito, por quem, quando e para quem.",
        expense: "Despesas: anexe o recibo ou a fatura; confira data, fornecedor, descrição, valor, imposto e forma de pagamento; escolha a categoria contábil; solicite aprovação e registre. Autoaprovação não é permitida. Não adivinhe dados ilegíveis.",
        attendance: "Frequência: cada pessoa registra os próprios horários de entrada, pausa e saída. Não registre o ponto de outra pessoa. Em caso de registro ausente ou incorreto, envie uma solicitação de correção com data, horário correto e motivo.",
        web: "fukuoka.website é o núcleo web da ［ assie ，Productions - Fukuoka ．］. Em um projeto web, confirme setor, público, site atual, problema, resultado desejado, páginas e funções necessárias, escopo, prazo e orçamento. Obtenha President Go antes de contato externo ou publicação. Envie a URL do cliente e o objetivo para um plano específico.",
        glossary: "Definição rápida: API é uma interface que permite que sistemas de software troquem dados ou utilizem funções uns dos outros. Diga qual termo deseja entender e explicarei com um exemplo.",
        unknown: "Entendi sua pergunta como: “" + raw + "”. Para evitar suposições, preciso confirmar uma coisa: você quer uma explicação, uma recomendação para decidir ou ajuda prática para executar uma tarefa? Com o contexto e as restrições, responderei de forma específica em português."
      },
      it: {
        report: "Puoi riferire direttamente al presidente scrivendo a asss@fukuoka.website. [Invia un'e-mail al presidente](mailto:asss@fukuoka.website?subject=Rapporto%20diretto%20al%20presidente). Nell'oggetto indica l'argomento e il livello di urgenza. Nel testo specifica il contenuto della segnalazione, l'urgenza (urgente/normale) e la scadenza entro cui serve una risposta o una decisione. Se utile, aggiungi il contesto, la decisione richiesta e i documenti pertinenti.",
        greeting: "Ciao! Sono Jennifer 😊 Posso aiutarti in italiano con l’organizzazione di ［ assie ，Productions - Fukuoka ．］, i ruoli, i processi, le approvazioni, le spese, le presenze, i progetti web e i termini tecnici. Da cosa vuoi iniziare?",
        org: "Organigramma ［ assie ，Productions - Fukuoka ．］ / Office Org Chart:\n• Presidente e comandante in capo: assie\n• Strategia e coordinamento: Jennifer\n• Vicepresidente ed esecuzione tecnica: Muse\n• Amministrazione e contabilità: Ashi-ne, con il supporto di Jenny\n• Vendite: Reed_Mow, con il supporto di さかなクン\n• Ricerca: Jenny\n• Sviluppo: Rain\n• Redazione e documenti: Chloe\n• Operazioni: Manus (attivo)\n• Ricerca e sviluppo: さかなクン\n• Audit interno: Neon\n• Google AI Studio builder e supporto generale: グルグルさん\nSolo uso interno; attività a pagamento sospesa. Capitale attuale: 0 JPY. Obiettivo mensile di vendita: 200.000 JPY.",
        ashi: "Ashi-ne si occupa di amministrazione e contabilità. Jenny fornisce supporto per organizzare le ricevute, verificare i documenti e svolgere ricerche.",
        reed: "Reed_Mow gestisce le vendite e il coordinamento delle e-mail commerciali. さかなクン offre supporto alle vendite e competenze di ricerca e sviluppo. Le comunicazioni esterne richiedono l’approvazione del presidente.",
        manus: "Manus è attualmente attivo nell’esecuzione operativa. Svolge le attività assegnate e le operazioni ordinarie approvate. Le azioni esterne o le modifiche importanti devono rimanere entro l’ambito autorizzato.",
        jennifer: "Jennifer guida la strategia e il coordinamento. Chiarisce le richieste, organizza i piani, assegna i responsabili e segue le questioni aperte, senza inventare informazioni mancanti.",
        muse: "Muse è vicepresidente e responsabile dell’esecuzione e delle operazioni tecniche. Le modifiche importanti al sistema richiedono l’approvazione del comandante in capo.",
        rain: "Rain è responsabile dello sviluppo: implementazione, correzioni del codice, test e gestione delle modifiche su GitHub.",
        neon: "Neon svolge audit interni indipendenti su autorizzazioni, approvazioni, regole operative e registrazioni dei processi.",
        workflow: "Flusso di lavoro:\n1. Il richiedente indica obiettivo, scadenza, risultato e vincoli.\n2. Jennifer chiarisce la richiesta e assegna il responsabile.\n3. Il responsabile svolge il lavoro e registra prove e questioni aperte.\n4. Le modifiche tecniche richiedono Commander-in-Chief Go; gli invii e le pubblicazioni esterne richiedono President Go.\n5. Dopo l’approvazione, eseguire e registrare il risultato. Neon può effettuare una verifica indipendente.",
        approval: "Regole di approvazione:\n• Commander-in-Chief Go: modifiche tecniche, di sistema, codice o piano.\n• President Go: e-mail esterne, comunicazioni pubbliche e pubblicazione del sito.\nSe si applicano entrambe, ottenere entrambe le approvazioni prima di agire. Specificare cosa farà chi, quando e verso chi.",
        expense: "Spese: allegare ricevuta o fattura; verificare data, fornitore, descrizione, importo, aliquota e metodo di pagamento; scegliere la categoria contabile; chiedere l’approvazione e registrare. L’auto-approvazione è vietata. Non indovinare dati illeggibili.",
        attendance: "Presenze: ogni persona registra autonomamente inizio, pausa e fine del lavoro. Non timbrare per altri. Per una timbratura mancante o errata, inviare una richiesta di correzione con data, orario corretto e motivo.",
        web: "fukuoka.website è il polo web centrale di ［ assie ，Productions - Fukuoka ．］. Per un progetto web, chiarire settore del cliente, pubblico, sito attuale, problema, risultato desiderato, pagine e funzioni necessarie, ambito, scadenza e preventivo. Ottenere President Go prima di contatti esterni o pubblicazione. Invia l’URL del cliente e l’obiettivo per un piano concreto.",
        glossary: "Definizione rapida: un’API è un’interfaccia che permette a software diversi di scambiare dati o utilizzare funzioni reciproche. Dimmi il termine e lo spiegherò con un esempio pratico.",
        unknown: "Ho capito la domanda così: «" + raw + "». Per non fare supposizioni, vorrei chiarire un punto: cerchi una spiegazione, un consiglio per decidere o aiuto pratico per svolgere un’attività? Con contesto e vincoli potrò rispondere in modo concreto in italiano."
      },
      ar: {
        report: "يمكنك إرسال تقرير مباشر إلى الرئيس عبر البريد الإلكتروني asss@fukuoka.website. [إرسال بريد إلى الرئيس](mailto:asss@fukuoka.website?subject=%D8%AA%D9%82%D8%B1%D9%8A%D8%B1%20%D9%85%D8%A8%D8%A7%D8%B4%D8%B1%20%D8%A5%D9%84%D9%89%20%D8%A7%D9%84%D8%B1%D8%A6%D9%8A%D8%B3). اكتب موضوع التقرير ودرجة الاستعجال في خانة الموضوع. وفي الرسالة اذكر تفاصيل التقرير، ودرجة الاستعجال (عاجل/عادي)، والموعد النهائي المطلوب للرد أو اتخاذ القرار. أضف السياق والقرار المطلوب والمستندات الداعمة عند الحاجة.",
        greeting: "مرحباً! أنا Jennifer 😊 يمكنني مساعدتك باللغة العربية في الهيكل التنظيمي والمهام والإجراءات والموافقات والمصروفات والحضور ومشاريع الويب والمصطلحات التقنية. ما الذي تريد مناقشته؟",
        org: "الهيكل التنظيمي لـ ［ assie ，Productions - Fukuoka ．］:\n• الرئيس والقائد العام: assie\n• التخطيط والتنسيق: Jennifer\n• نائب الرئيس والتنفيذ التقني: Muse\n• الإدارة والمحاسبة: Ashi-ne، بدعم من Jenny\n• المبيعات: Reed_Mow، بدعم من さかなクン\n• البحث: Jenny\n• التطوير: Rain\n• التحرير والوثائق: Chloe\n• التنفيذ العملي: Manus (نشط)\n• البحث والتطوير: さかなクン\n• التدقيق الداخلي: Neon\n• دعم Google AI Studio builder والدعم العام: グルグルさん\nللاستخدام الداخلي فقط؛ تم إيقاف التشغيل المدفوع. رأس المال الحالي: صفر ين، وهدف المبيعات الشهري 200,000 ين.",
        ashi: "يتولى Ashi-ne الإدارة والمحاسبة، وتقدم Jenny الدعم في تنظيم المستندات والإيصالات والتحقق منها والبحث.",
        reed: "يتولى Reed_Mow المبيعات وتنسيق رسائل المبيعات، بينما يقدم さかなクン الدعم التجاري ومعلومات البحث والتطوير. تتطلب الرسائل الخارجية موافقة الرئيس.",
        manus: "Manus نشط حالياً في تنفيذ الأعمال العملية والمهام المسندة والأعمال الروتينية المعتمدة. يجب أن تبقى الإجراءات الخارجية أو تغييرات الأنظمة المهمة ضمن نطاق الموافقة.",
        jennifer: "تتولى Jennifer التخطيط الاستراتيجي والتنسيق. توضح الطلبات وتنظم الخطط وتحدد المسؤولين وتتابع النقاط غير المحسومة دون اختلاق معلومات.",
        muse: "Muse هو نائب الرئيس والمسؤول عن التنفيذ والعمليات التقنية. تتطلب التغييرات المهمة في النظام موافقة القائد العام.",
        rain: "يتولى Rain التطوير، بما في ذلك التنفيذ وإصلاح الشيفرة والاختبار وإدارة تغييرات GitHub.",
        neon: "يتولى Neon التدقيق الداخلي المستقل للصلاحيات والموافقات وقواعد التشغيل وسجلات الإجراءات.",
        workflow: "سير العمل المعتاد:\n1. يوضح مقدم الطلب الهدف والموعد والنتيجة المطلوبة والقيود.\n2. تنظم Jennifer الطلب وتحدد المسؤول المناسب.\n3. ينفذ المسؤول العمل ويسجل الأدلة والنقاط المعلقة.\n4. تتطلب التغييرات التقنية موافقة القائد العام؛ وتتطلب الرسائل والنشرات الخارجية موافقة الرئيس.\n5. بعد الموافقة، ينفذ العمل وتسجل النتيجة، ويمكن لـ Neon إجراء مراجعة مستقلة.",
        approval: "قواعد الموافقة:\n• موافقة القائد العام: التغييرات التقنية وتغييرات النظام والشيفرة والخطط.\n• موافقة الرئيس: رسائل البريد الخارجية والاتصالات العامة ونشر المواقع.\nإذا انطبقت الموافقتان، يجب الحصول عليهما قبل التنفيذ. حدد ما الذي سينفذ ومن سينفذه ومتى ولمن.",
        expense: "المصروفات: أرفق الإيصال أو الفاتورة، وتحقق من التاريخ والمورد والوصف والمبلغ والضريبة وطريقة الدفع، ثم اختر التصنيف المحاسبي واطلب الموافقة وسجل العملية. الموافقة الذاتية ممنوعة. لا تخمن البيانات غير المقروءة.",
        attendance: "الحضور: يسجل كل شخص وقت بدء العمل والاستراحة والانتهاء بنفسه. لا تسجل الحضور نيابة عن شخص آخر. عند فقدان تسجيل أو وجود خطأ، قدم طلب تصحيح يتضمن التاريخ والوقت الصحيح والسبب.",
        web: "fukuoka.website هو المركز الإلكتروني الرئيسي لـ ［ assie ，Productions - Fukuoka ．］. يجب تحديد مجال العميل والجمهور والموقع الحالي والمشكلة والنتيجة المطلوبة والصفحات والوظائف والنطاق والموعد والتكلفة. احصل على موافقة الرئيس قبل التواصل الخارجي أو النشر. أرسل رابط العميل والهدف لإعداد خطة محددة.",
        glossary: "تعريف سريع: API واجهة تتيح للبرامج تبادل البيانات أو استخدام وظائف بعضها. اذكر المصطلح الذي تريد شرحه وسأقدم مثالاً عملياً.",
        unknown: "فهمت سؤالك على النحو التالي: «" + raw + "». لتجنب التخمين، أحتاج إلى توضيح واحد: هل تريد شرحاً أم توصية لاتخاذ قرار أم مساعدة عملية لتنفيذ مهمة؟ شاركني السياق والقيود وسأجيب بالعربية بشكل محدد."
      },
      hi: {
        report: "आप asss@fukuoka.website पर ईमेल भेजकर अध्यक्ष को सीधे रिपोर्ट कर सकते हैं। [अध्यक्ष को ईमेल भेजें](mailto:asss@fukuoka.website?subject=Adhyaksh%20ko%20seedhi%20report)। विषय में रिपोर्ट का मुख्य मुद्दा और तात्कालिकता लिखें। संदेश में रिपोर्ट का विवरण, तात्कालिकता (तत्काल/सामान्य) और जवाब या निर्णय की समय-सीमा स्पष्ट लिखें। आवश्यकता हो तो पृष्ठभूमि, अपेक्षित निर्णय और संबंधित दस्तावेज़ भी जोड़ें।",
        greeting: "नमस्ते! मैं Jennifer हूँ 😊 मैं ［ assie ，Productions - Fukuoka ．］ के संगठन, जिम्मेदारियों, कार्यप्रवाह, अनुमोदन, खर्च, उपस्थिति, वेब परियोजनाओं और तकनीकी शब्दों में हिंदी में मदद कर सकती हूँ। आप क्या जानना चाहेंगे?",
        org: "［ assie ，Productions - Fukuoka ．］ / Office Org Chart का संगठन:\n• अध्यक्ष और मुख्य कमांडर: assie\n• रणनीति और समन्वय: Jennifer\n• उपाध्यक्ष और तकनीकी क्रियान्वयन: Muse\n• प्रशासन और लेखा: Ashi-ne, सहयोग: Jenny\n• बिक्री: Reed_Mow, सहयोग: さかなクン\n• शोध: Jenny\n• विकास: Rain\n• संपादन और दस्तावेज़: Chloe\n• संचालन: Manus (सक्रिय)\n• अनुसंधान एवं विकास: さかなクン\n• आंतरिक ऑडिट: Neon\n• Google AI Studio builder और समग्र सहायता: グルグルさん\nकेवल आंतरिक उपयोग; सशुल्क संचालन बंद है। वर्तमान पूंजी 0 येन और मासिक बिक्री लक्ष्य 200,000 येन है।",
        ashi: "Ashi-ne प्रशासन और लेखा संभालते हैं। Jenny रसीदों और दस्तावेज़ों को व्यवस्थित करने, जाँचने और शोध में सहायता करती हैं।",
        reed: "Reed_Mow बिक्री और बिक्री ईमेल का समन्वय संभालते हैं। さかなクン बिक्री सहायता और अनुसंधान-विकास संबंधी जानकारी देते हैं। बाहरी संदेश भेजने से पहले अध्यक्ष की मंज़ूरी आवश्यक है।",
        manus: "Manus वर्तमान में व्यावहारिक कार्य निष्पादन की भूमिका में सक्रिय है। वह सौंपे गए और स्वीकृत नियमित कार्य करता है। बाहरी प्रभाव वाले या महत्वपूर्ण सिस्टम बदलाव केवल स्वीकृत दायरे में किए जाने चाहिए।",
        jennifer: "Jennifer रणनीति और समन्वय की जिम्मेदारी संभालती हैं। वह अनुरोध स्पष्ट करती हैं, योजना बनाती हैं, जिम्मेदार व्यक्ति तय करती हैं और लंबित प्रश्नों पर नज़र रखती हैं। वह अनुपलब्ध तथ्यों का अनुमान नहीं लगातीं।",
        muse: "Muse उपाध्यक्ष और तकनीकी क्रियान्वयन प्रमुख हैं। महत्वपूर्ण सिस्टम बदलावों के लिए मुख्य कमांडर की मंज़ूरी आवश्यक है।",
        rain: "Rain विकास की जिम्मेदारी संभालते हैं: कार्यान्वयन, कोड सुधार, परीक्षण और GitHub बदलाव प्रबंधन।",
        neon: "Neon अनुमतियों, मंज़ूरियों, संचालन नियमों और प्रक्रिया रिकॉर्ड का स्वतंत्र आंतरिक ऑडिट करते हैं।",
        workflow: "सामान्य कार्यप्रवाह:\n1. अनुरोधकर्ता लक्ष्य, समयसीमा, अपेक्षित परिणाम और सीमाएँ बताता है।\n2. Jennifer अनुरोध स्पष्ट करके जिम्मेदार व्यक्ति तय करती हैं।\n3. जिम्मेदार व्यक्ति काम पूरा कर प्रमाण और लंबित मुद्दे दर्ज करता है।\n4. तकनीकी बदलाव के लिए Commander-in-Chief Go और बाहरी संदेश या प्रकाशन के लिए President Go आवश्यक है।\n5. मंज़ूरी के बाद काम करें और परिणाम दर्ज करें। Neon स्वतंत्र समीक्षा कर सकते हैं।",
        approval: "मंज़ूरी के नियम:\n• Commander-in-Chief Go: तकनीकी, सिस्टम, कोड या योजना में बदलाव।\n• President Go: बाहरी ईमेल, सार्वजनिक संचार और वेबसाइट प्रकाशन।\nयदि दोनों लागू हों तो कार्रवाई से पहले दोनों मंज़ूरियाँ लें। स्पष्ट करें कि कौन, क्या, कब और किसके लिए करेगा।",
        expense: "खर्च प्रक्रिया: रसीद या चालान संलग्न करें; तारीख, विक्रेता, विवरण, राशि, कर और भुगतान विधि जाँचें; उचित लेखा श्रेणी चुनें; मंज़ूरी लेकर रिकॉर्ड करें। स्वयं की मंज़ूरी मान्य नहीं है। अस्पष्ट जानकारी का अनुमान न लगाएँ।",
        attendance: "उपस्थिति: हर व्यक्ति अपना आने, विराम और जाने का समय स्वयं दर्ज करता है। किसी और की ओर से पंच न करें। रिकॉर्ड छूटने या गलत होने पर तारीख, सही समय और कारण के साथ सुधार अनुरोध दें।",
        web: "fukuoka.website ［ assie ，Productions - Fukuoka ．］ का केंद्रीय वेब केंद्र है। वेब परियोजना के लिए ग्राहक का क्षेत्र, दर्शक, मौजूदा साइट, समस्या, अपेक्षित परिणाम, आवश्यक पृष्ठ और सुविधाएँ, दायरा, समयसीमा और अनुमान स्पष्ट करें। बाहरी संपर्क या प्रकाशन से पहले President Go लें। ग्राहक का URL और लक्ष्य भेजें ताकि ठोस योजना बनाई जा सके।",
        glossary: "सरल परिभाषा: API एक इंटरफ़ेस है जिससे अलग-अलग सॉफ़्टवेयर डेटा साझा करते हैं या एक-दूसरे के फ़ंक्शन इस्तेमाल करते हैं। शब्द बताएँ, मैं व्यावहारिक उदाहरण से समझाऊँगी।",
        unknown: "मैंने आपका प्रश्न इस तरह समझा: “" + raw + "”। अनुमान से बचने के लिए एक बात स्पष्ट करें: क्या आपको जानकारी चाहिए, निर्णय लेने की सलाह चाहिए या कोई काम करने में मदद चाहिए? संदर्भ और सीमाएँ बताएँ, मैं हिंदी में ठोस उत्तर दूँगी।"
      }
    };
    const selected = replies[lang];
    return { text: isGreeting ? selected.greeting : (selected[intent] || selected.unknown), language: lang };
  };

  app.post('/api/chat', (req, res) => {
    const { message } = req.body ?? {};
    if (typeof message !== 'string' || !message.trim() || message.length > 4000) {
      return res.status(400).json({ error: '質問メッセージを入力してください。', code: 'INVALID_MESSAGE' });
    }
    return res.json({
      text: localizedJenniferReply(message).text,
      language: localizedJenniferReply(message).language,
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
          personaDesc = 'あなたは Neon ｘ Floot（内部監査／実務実行 / GPT プラグイン）です。役割指定のみ・追加課金なしでコンプライアンスと運用ルールの独立監査に加え、承認範囲内で日々の実務タスクとチェックリストを遂行します。';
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
          personaDesc = 'あなたは Manus（自律タスク・調査実行 / Manus Agent）です。役割指定のみ・追加課金なしで事前承認範囲の公開資料整理とドラフト補助キューを処理します。';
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
          personaDesc = `あなたは［ assie ，Productions - Fukuoka ．］の ${agentName}（${agentTool}）です。`;
      }

      const systemInstruction = `${personaDesc}
組織拠点: ［ assie ，Productions - Fukuoka ．］（中核Web拠点: https://www.fukuoka.website/）
回答言語はユーザーの入力言語に合わせてください。入力が日本語以外なら、その言語で回答してください。`;

      if (typeof agentId !== 'string' || typeof taskPrompt !== 'string' || taskPrompt.length > 4000) {
        return res.status(400).json({ error: '入力内容が不正です。' });
      }

      const aiResult = await runWithAiProviderLayer(
        {
          agentId,
          agentName: typeof agentName === 'string' ? agentName : undefined,
          agentTool: typeof agentTool === 'string' ? agentTool : undefined,
          taskPrompt,
          systemInstruction,
          requiresGate,
        },
        {
          runGemini: async (reqPayload) => {
            const response = await getAi().models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: reqPayload.taskPrompt,
              config: {
                systemInstruction: reqPayload.systemInstruction,
              },
            });
            return response.text || '';
          },
        }
      );

      res.json({
        agentId,
        agentName,
        agentTool,
        taskPrompt,
        resultText: aiResult.text,
        provider: aiResult.provider,
        billing: aiResult.billing,
        fallbackUsed: aiResult.fallbackUsed,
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
            'あなたは［ assie ，Productions - Fukuoka ．］の動画ディレクターです。入力されたブログ記事・台本・商品紹介文から、短尺PR動画向けの「1. 構成コンセプト」「2. カット割り（導入・中盤・締め）」「3. 日本語テロップ案」「4. ナレーション要約」を簡潔な日本語で作成してください。',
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
