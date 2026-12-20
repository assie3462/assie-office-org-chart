import test from 'node:test';
import assert from 'node:assert/strict';
import { ORG_MEMBERS } from '../data/orgChartData';
import {
  MEMBER_EN_ALL,
  MEMBER_EN_IDS,
  memberDisplayDetails,
  memberDisplayModelOrTool,
  memberDisplayPermissions,
  memberDisplaySummary,
  memberDisplayTitle,
} from './memberI18n';

// Japanese kana/kanji plus fullwidth punctuation/symbols (、。 （） ， ： ／ ・ 「」 etc.)
const JP_OR_FULLWIDTH = /[\u3000-\u303f\u3040-\u30ff\u3400-\u9fff\uff00-\uffef]/;

function assertCleanEnglish(text: string, label: string) {
  assert.equal(JP_OR_FULLWIDTH.test(text), false, `${label}: ${text}`);
  assert.ok(text.trim().length > 0, label);
}

test('every English member string is halfwidth-only with no Japanese', () => {
  for (const [id, en] of Object.entries(MEMBER_EN_ALL)) {
    assertCleanEnglish(en.title, `${id} title`);
    assertCleanEnglish(en.summary, `${id} summary`);
    assertCleanEnglish(en.modelOrTool, `${id} modelOrTool`);
    en.details.forEach((d, i) => assertCleanEnglish(d, `${id} details[${i}]`));
    en.permissions.forEach((p, i) => assertCleanEnglish(p, `${id} permissions[${i}]`));
  }
});

test('every org member renders clean English title/summary/model/details/permissions', () => {
  assert.equal(MEMBER_EN_IDS.length, ORG_MEMBERS.length);
  for (const member of ORG_MEMBERS) {
    assertCleanEnglish(memberDisplayTitle(member, 'en'), `${member.id} title`);
    assertCleanEnglish(memberDisplaySummary(member, 'en'), `${member.id} summary`);
    assertCleanEnglish(memberDisplayModelOrTool(member, 'en'), `${member.id} modelOrTool`);
    memberDisplayDetails(member, 'en').forEach((d) => assertCleanEnglish(d, `${member.id} detail`));
    memberDisplayPermissions(member, 'en').forEach((p) => assertCleanEnglish(p, `${member.id} permission`));
  }
});

test('JA shows the original saved text', () => {
  for (const member of ORG_MEMBERS) {
    assert.equal(memberDisplayTitle(member, 'ja'), member.title);
    assert.equal(memberDisplaySummary(member, 'ja'), member.summary);
    assert.equal(memberDisplayModelOrTool(member, 'ja'), member.modelOrTool);
    assert.deepEqual(memberDisplayDetails(member, 'ja'), member.details);
    assert.deepEqual(memberDisplayPermissions(member, 'ja'), member.permissions);
  }
});

test('saved copies with old wording and variant names still render English by id/name', () => {
  // Wording as seen on the public screen (Firestore/localStorage copies),
  // which the DOM dictionary failed to match.
  const saved = [
    { id: 'neon', name: 'Neon', title: '内部監査／実務実行', modelOrTool: 'Gemini 4 Neon', summary: 'Gemini 4 Neon を基盤に、Jennifer の企画・タスク指示に対して事前審査・承認・監査を行います。組織の実行監査を担い、Muse への最終実行権限の付与・制止を判断します。Muse の直属上司です。', details: ['組織実行の監査'], permissions: ['内部監査'] },
    { id: 'ashi-ne', name: 'Ashi-ne，', title: '事務・経理', modelOrTool: '事務・証憑台帳', summary: '事務・証憑台帳を担い、請求・領収・支出管理を行います。Jenny が支援担当です。', details: ['事務処理'], permissions: ['証憑整理'] },
    { id: 'reed-mow', name: 'Reed_Mow ，', title: '営業', modelOrTool: '営業メール連携 (/sales-mail)', summary: '営業メール連携 (/sales-mail) を担い、案件獲得の最前線で活動します。さかなクンが営業支援担当です。', details: ['営業活動'], permissions: ['営業文面作成'] },
    { id: 'jenny', name: 'Jenny', title: '調査', modelOrTool: 'Gemini', summary: 'Gemini を基盤に調査・情報収集を行い、Jennifer の企画を裏付けます。Ashi-ne，の事務・証憑台帳を支援します。', details: ['調査・情報収集'], permissions: ['データ収集'] },
    { id: 'sakana-kun', name: 'さかなクン', title: '研究開発', modelOrTool: 'Sakana AI', summary: 'Sakana AI を基盤に研究開発・新技術検証を行います。Reed_Mow ，の営業活動を支援します。', details: ['研究開発'], permissions: ['実験設計'] },
    { id: 'manus', name: 'Manus', title: '実行エージェント', modelOrTool: 'Manus Agent', summary: '事前承認済みタスクの実務実行を担います。Muse の指揮下で、日々のタスクを着実に実行します。', details: ['実務実行'], permissions: ['タスク連携'] },
    // Unknown id, resolved by name only.
    { id: 'member_123', name: 'Ashi-ne，', title: '事務・経理', modelOrTool: '事務・証憑台帳', summary: '旧文面', details: [], permissions: [] },
  ];
  for (const member of saved) {
    assertCleanEnglish(memberDisplayTitle(member, 'en'), member.id);
    assertCleanEnglish(memberDisplaySummary(member, 'en'), member.id);
    assertCleanEnglish(memberDisplayModelOrTool(member, 'en'), member.id);
    memberDisplayDetails(member, 'en').forEach((d) => assertCleanEnglish(d, member.id));
    memberDisplayPermissions(member, 'en').forEach((p) => assertCleanEnglish(p, member.id));
    assert.equal(memberDisplaySummary(member, 'ja'), member.summary);
  }
  assert.equal(memberDisplayTitle(saved[5], 'en'), 'Execution Agent');
  // Neon second half must be English, not the saved Japanese tail.
  assert.match(memberDisplaySummary(saved[0], 'en'), /direct supervisor/);
});

test('Neon and Manus hit even with changed id and name (content markers)', () => {
  const variants = [
    // Renamed / re-id saved copies: only the Japanese content identifies them.
    { id: 'member_999', name: '監査担当', title: '内部監査／実務実行', modelOrTool: 'Gemini 4 Neon', summary: '組織の実行監査を担い、Muse への最終実行権限の付与・制止を判断します。Muse の直属上司です。', details: [], permissions: [] },
    { id: 'MANUS_AGENT', name: 'マヌス（実行）', title: '自律タスク・調査実行担当', modelOrTool: 'Manus Agent', summary: '事前承認済みタスクの実務実行を担います。', details: [], permissions: [] },
    { id: 'x1', name: 'Neon（監査）', title: '監査', modelOrTool: '', summary: '旧文面', details: [], permissions: [] },
    { id: 'x2', name: 'Manus ，', title: '実行エージェント', modelOrTool: '', summary: '旧文面', details: [], permissions: [] },
  ];
  assert.match(memberDisplaySummary(variants[0], 'en'), /direct supervisor/);
  assert.equal(memberDisplayTitle(variants[1], 'en'), 'Execution Agent');
  assert.match(memberDisplaySummary(variants[1], 'en'), /pre-approved tasks/);
  assert.match(memberDisplaySummary(variants[2], 'en'), /Gemini 4 Neon/);
  assert.equal(memberDisplayTitle(variants[3], 'en'), 'Execution Agent');
  for (const member of variants) {
    assertCleanEnglish(memberDisplayTitle(member, 'en'), member.id);
    assertCleanEnglish(memberDisplaySummary(member, 'en'), member.id);
    assertCleanEnglish(memberDisplayModelOrTool(member, 'en'), member.id);
  }
});

test('unknown custom member never leaks Japanese or fullwidth into EN', () => {
  const custom = {
    id: 'custom_1',
    name: '佐藤 健一',
    title: '業務改善リード（担当）',
    modelOrTool: '社内ツール',
    summary: '週次レポートの自動集計を担当します。',
    details: ['レポート作成、集計。'],
    permissions: ['閲覧（社内）'],
  };
  assertCleanEnglish(memberDisplayTitle(custom, 'en'), 'custom title');
  assertCleanEnglish(memberDisplaySummary(custom, 'en'), 'custom summary');
  assertCleanEnglish(memberDisplayModelOrTool(custom, 'en'), 'custom model');
  memberDisplayDetails(custom, 'en').forEach((d) => assertCleanEnglish(d, 'custom detail'));
  memberDisplayPermissions(custom, 'en').forEach((p) => assertCleanEnglish(p, 'custom permission'));
  // JA is untouched.
  assert.equal(memberDisplaySummary(custom, 'ja'), custom.summary);
});
