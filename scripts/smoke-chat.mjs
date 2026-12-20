const origin = 'http://127.0.0.1:3000';

async function waitForServer() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(origin + '/api/health');
      if (response.ok) return;
    } catch {
      // The server may still be starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('Production server did not become healthy.');
}

const cases = [
  { question: '組織図を教えて', expected: ['［ assie ，Productions - Fukuoka ．］', '社長／総司令', 'Jennifer', 'Rain', 'Neon'] },
  { question: 'Ashi-neの支援担当は誰？', expected: ['Jenny', '事務・経理'] },
  { question: '社内の業務フローを教えて', expected: ['依頼者', 'Jennifer', '総司令Go'] },
  { question: '承認の違いを説明して', expected: ['総司令Go', '社長Go'] },
  { question: '経費精算の流れは？', expected: ['領収書・請求書', '自己承認は禁止'] },
  { question: '昨日の退勤打刻を忘れました', expected: ['代理打刻', '修正申請'] },
  { question: 'fukuoka.websiteを使ったWeb案件の進め方は？', expected: ['中核Web拠点', '社長Go'] },
  { question: 'APIとは何？', expected: ['接続口', '外部API'] },
  { question: 'こんにちは', expected: ['司令塔・企画担当「Jennifer」', '何でも尋ねくださいね', 'I can also assist you in English.'] },
  { question: '今日は疲れた', expected: ['負荷', '作業量', '15分', '今日中'] },
  { question: 'ちょっと困っているので相談したい', expected: ['具体化', 'Jennifer', '総司令Go', '社長Go', 'いつまで'] },
  { question: '自宅の観葉植物の葉が黄色くなっています。何を確認すればいい？', expected: ['水の与えすぎ', '土の表面', '鉢底', '水やりの頻度'] },
];

await waitForServer();
const answers = [];
for (const item of cases) {
  const response = await fetch(origin + '/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ message: item.question }),
  });
  if (!response.ok) throw new Error('Chat failed for: ' + item.question + ' (' + response.status + ')');
  const payload = await response.json();
  if (payload.source !== 'local-free' || payload.billing !== 'no-external-api') {
    throw new Error('Chat left the local-free path for: ' + item.question);
  }
  if (typeof payload.text !== 'string' || !payload.text.trim()) {
    throw new Error('Empty answer for: ' + item.question);
  }
  if (payload.text.includes(String.fromCharCode(92) + 'n')) {
    throw new Error('Answer contains a literal \\n instead of readable line breaks for: ' + item.question);
  }
  if (payload.text.includes('ご質問を受け取りました。現在のJennifer相談室は')) {
    throw new Error('Legacy canned fallback returned for: ' + item.question);
  }
  for (const phrase of item.expected) {
    if (!payload.text.includes(phrase)) {
      throw new Error('Expected phrase "' + phrase + '" missing for: ' + item.question + '\nActual: ' + payload.text);
    }
  }
  answers.push(payload.text);
}
if (new Set(answers).size < 9) {
  throw new Error('Too many questions returned identical answers.');
}
console.log('PASS: ' + cases.length + ' local chat scenarios returned distinct, topic-specific answers.');

const multilingualCases = [
  { question: 'Hello', language: 'en', expected: "Hello! I'm Jennifer" },
  { question: '你好', language: 'zh', expected: '你好！我是 Jennifer' },
  { question: '안녕하세요', language: 'ko', expected: '안녕하세요! Jennifer입니다' },
  { question: 'Bonjour', language: 'fr', expected: 'Bonjour ! Je suis Jennifer' },
  { question: 'Hola', language: 'es', expected: '¡Hola! Soy Jennifer' },
  { question: 'Hallo', language: 'de', expected: 'Hallo! Ich bin Jennifer' },
  { question: 'Olá', language: 'pt', expected: 'Olá! Sou Jennifer' },
  { question: 'Ciao', language: 'it', expected: 'Ciao! Sono Jennifer' },
  { question: 'مرحبا', language: 'ar', expected: 'مرحباً! أنا Jennifer' },
  { question: 'नमस्ते', language: 'hi', expected: 'नमस्ते! मैं Jennifer हूँ' },
  { question: 'Who is Ashi-ne and who supports her?', language: 'en', expected: 'Jenny is the support person' },
  { question: '¿Quién apoya a Ashi-ne?', language: 'es', expected: 'Jenny le presta apoyo' },
  { question: 'Qui soutient Ashi-ne ?', language: 'fr', expected: 'Jenny apporte son soutien' },
  { question: 'Ashi-neの支援担当は誰？', language: 'ja', expected: 'Jenny' },
  { question: '社長に直接報告する方法は？', language: 'ja', expected: 'asss@fukuoka.website' },
  { question: 'How can I report directly to the president?', language: 'en', expected: 'asss@fukuoka.website' },
  { question: '¿Cómo puedo informar directamente al presidente?', language: 'es', expected: 'asss@fukuoka.website' },
  { question: 'Comment faire un rapport directement au président ?', language: 'fr', expected: 'asss@fukuoka.website' },
  { question: 'Wie kann ich dem Präsidenten direkt berichten?', language: 'de', expected: 'asss@fukuoka.website' },
  { question: 'Como posso informar diretamente o presidente?', language: 'pt', expected: 'asss@fukuoka.website' },
  { question: 'Come posso riferire direttamente al presidente?', language: 'it', expected: 'asss@fukuoka.website' },
  { question: '如何直接向社长报告？', language: 'zh', expected: 'asss@fukuoka.website' },
  { question: '사장에게 직접 보고하려면 어떻게 하나요?', language: 'ko', expected: 'asss@fukuoka.website' },
  { question: 'كيف أرسل تقريراً مباشراً إلى الرئيس؟', language: 'ar', expected: 'asss@fukuoka.website' },
  { question: 'मैं अध्यक्ष को सीधे रिपोर्ट कैसे भेजूँ?', language: 'hi', expected: 'asss@fukuoka.website' },
];
for (const item of multilingualCases) {
  const response = await fetch(origin + '/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ message: item.question }),
  });
  if (!response.ok) throw new Error('Multilingual chat failed for: ' + item.question);
  const payload = await response.json();
  if (payload.language !== item.language) {
    throw new Error('Wrong language for "' + item.question + '": expected ' + item.language + ', got ' + payload.language);
  }
  if (!payload.text.includes(item.expected)) {
    throw new Error('Wrong-language or non-specific answer for "' + item.question + '": ' + payload.text);
  }
  if (item.question.includes('president') || item.question.includes('presidente') || item.question.includes('président') || item.question.includes('Präsident') || item.question.includes('社長') || item.question.includes('社长') || item.question.includes('사장') || item.question.includes('الرئيس') || item.question.includes('अध्यक्ष')) {
    if (!payload.text.includes('mailto:asss@fukuoka.website')) {
      throw new Error('Direct-report answer is missing its email link for: ' + item.question);
    }
  }
  if (payload.source !== 'local-free' || payload.billing !== 'no-external-api') {
    throw new Error('Multilingual response used an external billing path.');
  }
}
console.log('PASS: ' + multilingualCases.length + ' multilingual scenarios returned language-matched, topic-specific answers.');
