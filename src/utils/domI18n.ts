const JA_TO_EN: Record<string, string> = {
  '組織図': 'Organization Chart', '書類添付・承認': 'Documents & Approval', '書類承認': 'Approval',
  '稼働モニター': 'Operations Monitor', '出退勤': 'Attendance', '決算・申告・資金': 'Accounting & Finance',
  'Web案件・医療福祉': 'Web & Healthcare Projects', 'Web案件': 'Web Projects',
  '経費精算・実績報告': 'Expenses & Reports', '経費精算': 'Expenses',
  '運用ロードマップ': 'Operations Roadmap', '動画・操作説明': 'Video & Guides',
  'AIタスク指示': 'AI Task Delegation', '二段の鍵': 'Two-Key Approval',
  'Jennifer相談室': 'Jennifer AI Desk', 'Jennifer ，AI 相談室': 'Jennifer AI Desk',
  'クラウド・権限': 'Cloud & Access', '仕様書': 'Specification', 'ログイン': 'Sign in',
  '統括センター': 'Operations Center', '福岡拠点': 'Fukuoka Office',
  'タブ固定': 'Pin tabs', '固定解除': 'Unpin tabs', '並び順をリセット': 'Reset order',
  '保存': 'Save', 'キャンセル': 'Cancel', '閉じる': 'Close', '戻る': 'Back',
  '追加': 'Add', '編集': 'Edit', '削除': 'Delete', '検索': 'Search',
  '送信': 'Send', '更新': 'Update', '確認': 'Confirm', '承認': 'Approve',
  '差し戻し': 'Send back', '却下': 'Reject', '申請': 'Submit request',
  '新規作成': 'Create new', '詳細': 'Details', '設定': 'Settings',
  '担当者': 'Person in charge', '氏名': 'Name', '役職': 'Role', '部署': 'Department',
  'ステータス': 'Status', '日付': 'Date', '期限': 'Due date', '金額': 'Amount',
  '内容': 'Description', 'メモ': 'Notes', 'コメント': 'Comments',
  'よくある質問:': 'Frequently asked questions:', 'よくある質問': 'Frequently asked questions',
  '司令塔・企画': 'Strategy & Planning', '司令塔・企画担当': 'Strategy & Planning Lead',
  '一時チャット': 'Temporary chat', '履歴を削除': 'Clear chat history',
  '仕事の質問、用語解説、ちょっとした相談もどうぞ...': 'Ask about work, terms, or everyday questions...',
  'Jennifer が回答を作成しています...': 'Jennifer is preparing an answer...',
  '組織・業務・用語解説・日常の相談 など': 'Organization, operations, terminology, everyday questions, and more',
  'こんにちは！［ assie , Productions - Fukuoka . ］の司令塔・企画担当「Jennifer」です。組織図の役割分担、fukuoka.website を核とした医療・福祉Web案件の獲得フロー、または二段の鍵（総司令Go / 社長Go）についてなど、何でも尋ねくださいね。[ I can also assist you in English. ]':
    'Hello! I am Jennifer, Strategy and Planning Lead at [ assie , Productions - Fukuoka . ]. Feel free to ask about organizational roles, healthcare and welfare web project workflows centered on fukuoka.website, or the two-key approval process (Commander Go / President Go).',
  '社長 あっしぃ , の最終承認権限（総司令Go / 社長Go）とは？': 'What are President Assie’s final approval authorities (Commander Go / President Go)?',
  '医療・福祉向けWebデザイン案件の業務運用フローを教えて': 'Explain the workflow for healthcare and welfare web design projects.',
  '営業メール（/sales-mail）と Reed_Mow, の役割は？': 'What are the roles of sales email (/sales-mail) and Reed_Mow?',
  'Jenny と さかなクン、Neon の担当業務の違いは？': 'What are the responsibilities of Jenny, Sakana-kun, and Neon?',
  'fukuoka.website を使ったWeb案件の進め方は？': 'How do we manage web projects using fukuoka.website?',
  'APIとは何？初心者向けに説明して': 'What is an API? Explain it for beginners.',
  '個人情報・機密書類・APIキーは送信しないでください。': 'Do not submit personal information, confidential documents, or API keys.',
  'AIの回答は参考情報であり、重要な判断は必ず人が確認してください。': 'AI responses are for reference. A person must verify important decisions.',
  '読み込み中...': 'Loading...', 'データを読み込んでいます...': 'Loading data...',
  '未設定': 'Not set', '未承認': 'Pending approval', '承認済み': 'Approved',
  '処理中': 'Processing', '完了': 'Completed', 'エラー': 'Error',
  '社内業務専用': 'For internal business use only', '社内利用専用': 'For internal use only',
  '統括センター [福岡拠点］ Office Org Chart': 'Operations Center [Fukuoka Office] Office Org Chart',
  'こんにちは！［ assie , Productions - Fukuoka . ］の司令塔・企画担当「Jennifer」です。組織図の役割分担、fukuoka.website を核とした医療・福祉Web案件の獲得フロー、または二段の鍵（総司令Go / 社長Go）についてなど、何でも尋ねくださいね.': 'Hello! I am Jennifer, Strategy and Planning Lead at [ assie , Productions - Fukuoka . ]. Ask me about organizational roles, healthcare and welfare web project workflows centered on fukuoka.website, or the two-key approval process (Commander Go / President Go).',
  'こんにちは！［ assie , Productions - Fukuoka . ］の司令塔・企画担当「Jennifer」です。組織図の役割分担、fukuoka.website を核とした医療・福祉Web案件の獲得フロー、または二段の鍵（総司令Go / 社長Go）についてなど、何でも尋ねくださいね。': 'Hello! I am Jennifer, Strategy and Planning Lead at [ assie , Productions - Fukuoka . ]. Ask me about organizational roles, healthcare and welfare web project workflows centered on fukuoka.website, or the two-key approval process (Commander Go / President Go).',
  '組織・業務・用語解説・日常の相談 など': 'Organization, operations, terminology, everyday questions, and more',
  '司令塔・企画担当': 'Strategy & Planning Lead',
  'こんにちは！': 'Hello!', 'についてなど、何でも尋ねくださいね。': ' Feel free to ask about these topics.',
};
const EN_TO_JA = Object.fromEntries(Object.entries(JA_TO_EN).map(([ja, en]) => [en, ja]));
const ATTRS = ['placeholder', 'title', 'aria-label', 'aria-description'];
function translateValue(value: string, language: 'ja' | 'en') {
  const dictionary = language === 'en' ? JA_TO_EN : EN_TO_JA;
  const exact = dictionary[value.trim()];
  if (exact) return value.replace(value.trim(), exact);
  return value;
}
export function applyDomLanguage(root: HTMLElement, language: 'ja' | 'en') {
  const translate = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const value = node.nodeValue || '';
      const translated = translateValue(value, language);
      if (translated !== value) node.nodeValue = translated;
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    if (node.closest('[data-no-auto-translate]')) return;
    for (const attr of ATTRS) {
      const value = node.getAttribute(attr);
      if (value) {
        const translated = translateValue(value, language);
        if (translated !== value) node.setAttribute(attr, translated);
      }
    }
    for (const child of Array.from(node.childNodes)) translate(child);
  };
  translate(root);
}
export function observeDomLanguage(root: HTMLElement, language: 'ja' | 'en') {
  applyDomLanguage(root, language);
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'characterData' && record.target.parentElement) {
        applyDomLanguage(record.target.parentElement, language);
      }
      for (const node of Array.from(record.addedNodes)) applyDomLanguage(node as HTMLElement, language);
    }
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true });
  return () => observer.disconnect();
}
