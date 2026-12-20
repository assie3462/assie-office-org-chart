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
  { question: '組織図を教えて', expected: ['社長／総司令', 'Jennifer', 'Rain', 'Neon'] },
  { question: 'Ashi-neの支援担当は誰？', expected: ['Jenny', '事務・経理'] },
  { question: '社内の業務フローを教えて', expected: ['依頼者', 'Jennifer', '総司令Go'] },
  { question: '承認の違いを説明して', expected: ['総司令Go', '社長Go'] },
  { question: '経費精算の流れは？', expected: ['領収書・請求書', '自己承認は禁止'] },
  { question: '昨日の退勤打刻を忘れました', expected: ['代理打刻', '修正申請'] },
  { question: 'fukuoka.websiteを使ったWeb案件の進め方は？', expected: ['中核Web拠点', '社長Go'] },
  { question: 'APIとは何？', expected: ['接続口', '外部API'] },
  { question: 'こんにちは', expected: ['Jenniferです', '一緒に整理'] },
  { question: '今日は疲れた', expected: ['負荷', '作業量'] },
  { question: '自宅の観葉植物の葉が黄色くなっています。何を確認すればいい？', expected: ['観葉植物', 'ゴール'] },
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
