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


  '（社内業務専用）': '(Internal business use only)',
  '全体ロール「システム管理者（admin）」を確認しました。管理者専用コンソールを表示します。': 'Verified the global role “System Administrator (admin)”. The administrator console is now available.',
  'ローカル検証モード（実データ非接続）': 'Local preview mode (not connected to live data)',
  '認証状態を確認しています...': 'Checking authentication...',
  '社内メンバー専用ログインゲート': 'Internal Members Login Gate',
  '実データ（書類承認・組織図・Web案件・経費精算・監査ログ）は未ログイン状態では表示されません。メール確認済みの社内アカウントでログインしてください。': 'Live data (document approvals, org chart, web projects, expenses, and audit logs) is hidden until you sign in with an email-verified internal account.',
  'ご利用ルール': 'Usage Rules',
  '• 外部販売・有料プラン・課金機能は廃止済です。': '• External sales, paid plans, and billing features have been discontinued.',
  '• 新規アカウントは全体ロール「閲覧者（viewer）」で開始します。': '• New accounts start with the global role “Viewer”.',
  '• Firebase Spark無料範囲内のみで運用します。': '• The app operates within the Firebase Spark free tier only.',
  '社内アカウントでログイン': 'Sign in with internal account',
  'ローカル検証モードで開く（実データ非接続）': 'Open local preview mode (not connected to live data)',
  '● 勤務中': '● Working', '☕ 休憩中': '☕ On break', '✓ 退勤済': '✓ Clocked out',
  '退勤済み（本日の業務終了）': 'Clocked out (work finished for today)',
  '未出勤': 'Not started',
  '本日の打刻履歴 ({myTodayPunches.length}件)': "Today's punch history ({myTodayPunches.length})",
  'メモ:': 'Note:',
  '生体/カメラ認証': 'Biometric / camera verification',
  '対象年月:': 'Month:',
  '勤務表CSV出力': 'Export timesheet CSV',
  '出勤日数': 'Days worked',
  '総実働時間': 'Total work time',
  '総休憩時間': 'Total break time',
  '残業時間目安': 'Estimated overtime',
  '出勤時刻': 'Clock-in',
  '退勤時刻': 'Clock-out',
  '休憩時間': 'Break time',
  '実働時間': 'Work time',
  '残業': 'Overtime',
  'この月の打刻データはありません。': 'No punch records for this month.',
  '打刻修正申請の一覧': 'Punch Correction Requests',
  '新規修正申請': 'New Correction Request',
  '打刻修正申請は現在ありません。': 'There are no punch correction requests.',
  '申請者': 'Requester',
  '対象日': 'Date',
  '申請種別 / 時刻': 'Request type / time',
  '理由': 'Reason',
  '操作': 'Actions',
  '自己承認不可': 'Self-approval not allowed',
  '本日 ({todayIso}) のメンバー出勤・打刻状況': "Today's team attendance and punch status ({todayIso})",
  '対象日付': 'Date',
  '打刻種別': 'Punch type',
  '修正希望時刻': 'Requested corrected time',
  '申請理由': 'Request reason',
  '押し忘れ、直行直帰など具体的な理由を入力してください': 'Enter a specific reason, such as a missed punch or direct travel to/from a client.',
  '申請を提出': 'Submit request',
  '判定理由（必須）': 'Decision reason (required)',
  '端末の生体認証（WebAuthn）で本人確認を完了しました（テンプレートは保存されません）。': 'Identity verified with device biometrics (WebAuthn). No biometric template is stored.',
  'この端末では生体認証が未設定のため、ログイン認証で打刻しました。': 'Biometrics are not configured on this device, so the punch was recorded using login verification.',
  'WebAuthn非対応環境のため、ログイン認証で打刻しました。': 'This environment does not support WebAuthn, so the punch was recorded using login verification.',
  '端末生体認証をスキップし、ログイン認証として打刻を記録しました。': 'Device biometrics were skipped and the punch was recorded using login verification.',
  '端末カメラによる本人確認を実施しました（顔画像は保存・送信されず即時破棄されました）。': 'Identity was verified using the device camera. The face image was immediately discarded and was not stored or transmitted.',
  '本人確認カメラ照合（画像は保存されません）': 'Camera identity check (images are not stored)',
  '申請理由を入力してください。': 'Please enter a reason for the request.',
  'ログイン認証': 'Login verification',
  '端末生体認証': 'Device biometrics',
  '端末内カメラ照合': 'On-device camera verification',
  '固定中': 'Pinned',
  '並替': 'Reorder',
  '初期順に戻す': 'Reset order',
  'メニュー（全機能）': 'Menu (all features)',
  'メニュー': 'Menu',

  'システム管理者': 'System Administrator', '社内業務専用': 'For internal business use only',
  '社内利用規程': 'Internal Use Policy', 'プライバシー': 'Privacy', '社内窓口': 'Internal Support',
  'こんにちは、あっしぃ , 社長。私はJenniferです。組織図の役割分担、医療・福祉Web案件の進め方、社内業務の相談など、何でも尋ねてくださいね。': 'Hello, President Assie. I am Jennifer. Feel free to ask about organizational roles, healthcare and welfare web projects, or internal operations.',
  'こんにちは、あっしぃ , 社長': 'Hello, President Assie',
  '社内タイムカード & 勤怠集計': 'Internal Time Clock & Attendance',
  '出退勤管理': 'Attendance Management',
  '社内アカウントによる厳格な本人確認打刻、休憩・残業の自動計算、勤務表出力、打刻修正ワークフローを提供します。': 'Secure clock-in/out with internal account verification, automatic break and overtime calculations, timesheet export, and punch correction workflows.',
  '打刻修正を申請': 'Request Punch Correction',
  'プライバシー・本人確認の安心設計': 'Privacy & Identity Verification',
  '顔認証・生体認証を利用する場合も、': 'Even when face or biometric authentication is used, ',
  '顔画像や生体テンプレートデータはサーバー（Firestore）に一切保存・送信されません': 'face images and biometric templates are never stored or transmitted to the server (Firestore)',
  '（端末内処理・WebAuthn標準のみ）。位置情報もユーザーの明示的な同意がない限り取得しません（初期状態オフ）。': '(processing stays on the device and uses WebAuthn only). Location is not collected without explicit user consent (off by default).',
  'タイムカード打刻': 'Time Clock',
  '月間勤務表': 'Monthly Timesheet',
  '修正申請': 'Correction Requests',
  '全員の出勤状況（管理者）': 'Team Attendance (Admin)',
  'こんにちは、': 'Hello, ',
  '現在のステータス:': 'Current status:',
  '勤務中': 'Working',
  '休憩中': 'On break',
  '退勤済': 'Clocked out',
  '出勤': 'Clock in',
  '退勤': 'Clock out',
  '休憩開始': 'Start break',
  '休憩終了': 'End break',
  '本人確認の方式:': 'Verification method:',
  'ログイン認証（社内アカウント本人）': 'Login verification (internal account owner)',
  '端末生体認証（Face ID / 指紋）': 'Device biometrics (Face ID / fingerprint)',
  '端末内カメラ照合（保存なし）': 'On-device camera verification (not stored)',
  '打刻時の位置情報を記録する（任意・初期値オフ）': 'Record location when punching (optional, off by default)',
  '備考・外出先メモ等（任意）': 'Notes / off-site location (optional)',
  '本日の打刻履歴': "Today's punch history",
  '本日の打刻はまだありません。': 'No punches recorded today.',
  '打刻修正申請を提出しました。管理者の承認をお待ちください。': 'Punch correction request submitted. Please wait for administrator approval.',
  '承認・却下の理由を入力してください（必須）。': 'Enter a reason for approval or rejection (required).',
  '確認結果や理由を入力してください': 'Enter the verification result or reason',
  '承認する': 'Approve',
  '却下する': 'Reject',
  '承認待ち': 'Pending approval',
  '承認済': 'Approved',
  'Firebase Spark無料範囲': 'Firebase Spark free tier',
  '勤務表をダウンロード': 'Download timesheet',
  '時間': 'h',
  '分': 'm', '社内利用専用': 'For internal use only',
  '統括センター [福岡拠点］ Office Org Chart': 'Operations Center [Fukuoka Office] Office Org Chart',
  'こんにちは！［ assie , Productions - Fukuoka . ］の司令塔・企画担当「Jennifer」です。組織図の役割分担、fukuoka.website を核とした医療・福祉Web案件の獲得フロー、または二段の鍵（総司令Go / 社長Go）についてなど、何でも尋ねくださいね.': 'Hello! I am Jennifer, Strategy and Planning Lead at [ assie , Productions - Fukuoka . ]. Ask me about organizational roles, healthcare and welfare web project workflows centered on fukuoka.website, or the two-key approval process (Commander Go / President Go).',
  'こんにちは！［ assie , Productions - Fukuoka . ］の司令塔・企画担当「Jennifer」です。組織図の役割分担、fukuoka.website を核とした医療・福祉Web案件の獲得フロー、または二段の鍵（総司令Go / 社長Go）についてなど、何でも尋ねくださいね。': 'Hello! I am Jennifer, Strategy and Planning Lead at [ assie , Productions - Fukuoka . ]. Ask me about organizational roles, healthcare and welfare web project workflows centered on fukuoka.website, or the two-key approval process (Commander Go / President Go).',
  'こんにちは！': 'Hello!', 'についてなど、何でも尋ねくださいね。': ' Feel free to ask about these topics.',
};
const EN_TO_JA = Object.fromEntries(Object.entries(JA_TO_EN).map(([ja, en]) => [en, ja]));
const ATTRS = ['placeholder', 'title', 'aria-label', 'aria-description'];
function translateValue(value: string, language: 'ja' | 'en') {
  const trimmed = value.trim();
  if (language === 'en') {
    const correctionTab = trimmed.match(/^修正申請\\s*\\((\\d+)\\)$/);
    if (correctionTab) return value.replace(trimmed, `Correction Requests (${correctionTab[1]})`);
    const todayPunches = trimmed.match(/^本日の打刻履歴\\s*\\((\\d+)件\\)$/);
    if (todayPunches) return value.replace(trimmed, `Today's punch history (${todayPunches[1]})`);
  }
  const dictionary = language === 'en' ? JA_TO_EN : EN_TO_JA;
  const exact = dictionary[trimmed];
  if (exact) return value.replace(trimmed, exact);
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
