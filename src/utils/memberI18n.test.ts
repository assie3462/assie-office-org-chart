import test from 'node:test';
import assert from 'node:assert/strict';
import { ORG_MEMBERS } from '../data/orgChartData';
import {
  MEMBER_EN_IDS,
  memberDisplayModelOrTool,
  memberDisplaySummary,
  memberDisplayTitle,
} from './memberI18n';

const JP = /[\u3040-\u30ff\u3400-\u9fff]/;

test('every org member has direct English title/summary/model with no Japanese', () => {
  assert.equal(MEMBER_EN_IDS.length, ORG_MEMBERS.length);
  for (const member of ORG_MEMBERS) {
    for (const text of [
      memberDisplayTitle(member, 'en'),
      memberDisplaySummary(member, 'en'),
      memberDisplayModelOrTool(member, 'en'),
    ]) {
      assert.equal(JP.test(text), false, `${member.id}: ${text}`);
      assert.notEqual(text, member.summary);
    }
  }
});

test('JA shows the original saved text', () => {
  for (const member of ORG_MEMBERS) {
    assert.equal(memberDisplayTitle(member, 'ja'), member.title);
    assert.equal(memberDisplaySummary(member, 'ja'), member.summary);
    assert.equal(memberDisplayModelOrTool(member, 'ja'), member.modelOrTool);
  }
});

test('saved copies with old wording and variant names still render English by id/name', () => {
  // Wording as seen on the public screen (Firestore/localStorage copies),
  // which the DOM dictionary failed to match.
  const saved = [
    { id: 'neon', name: 'Neon', title: '内部監査／実務実行', modelOrTool: 'Gemini 4 Neon', summary: 'Gemini 4 Neon を基盤に、Jennifer の企画・タスク指示に対して事前審査・承認・監査を行います。組織の実行監査を担い、Muse への最終実行権限の付与・制止を判断します。Muse の直属上司です。' },
    { id: 'ashi-ne', name: 'Ashi-ne，', title: '事務・経理', modelOrTool: '事務・証憑台帳', summary: '事務・証憑台帳を担い、請求・領収・支出管理を行います。Jenny が支援担当です。' },
    { id: 'reed-mow', name: 'Reed_Mow ，', title: '営業', modelOrTool: '営業メール連携 (/sales-mail)', summary: '営業メール連携 (/sales-mail) を担い、案件獲得の最前線で活動します。さかなクンが営業支援担当です。' },
    { id: 'jenny', name: 'Jenny', title: '調査', modelOrTool: 'Gemini', summary: 'Gemini を基盤に調査・情報収集を行い、Jennifer の企画を裏付けます。Ashi-ne，の事務・証憑台帳を支援します。' },
    { id: 'sakana-kun', name: 'さかなクン', title: '研究開発', modelOrTool: 'Sakana AI', summary: 'Sakana AI を基盤に研究開発・新技術検証を行います。Reed_Mow ，の営業活動を支援します。' },
    { id: 'manus', name: 'Manus', title: '実行エージェント', modelOrTool: 'Manus Agent', summary: '事前承認済みタスクの実務実行を担います。Muse の指揮下で、日々のタスクを着実に実行します。' },
    // Unknown id, resolved by name only.
    { id: 'member_123', name: 'Ashi-ne，', title: '事務・経理', modelOrTool: '事務・証憑台帳', summary: '旧文面' },
  ];
  for (const member of saved) {
    assert.equal(JP.test(memberDisplayTitle(member, 'en')), false, member.id);
    assert.equal(JP.test(memberDisplaySummary(member, 'en')), false, member.id);
    assert.equal(JP.test(memberDisplayModelOrTool(member, 'en')), false, member.id);
    assert.equal(memberDisplaySummary(member, 'ja'), member.summary);
  }
  assert.equal(memberDisplayTitle(saved[5], 'en'), 'Execution Agent');
});
