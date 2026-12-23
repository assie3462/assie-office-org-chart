import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeAssigneeText,
  normalizeBrandText,
  normalizeOrgMembersForDisplay,
} from './brand';

test('normalizeBrandText standardizes the official organization name and preserves unrelated identifiers', () => {
  assert.equal(normalizeBrandText('ASSIE OFFICE'), '［ assie ，Productions - Fukuoka ．］');
  assert.equal(normalizeBrandText('ASSIE Productions - Fukuoka'), '［ assie ，Productions - Fukuoka ．］');
  assert.equal(normalizeBrandText('［ assie ，Productions - Fukuoka ．］'), '［ assie ，Productions - Fukuoka ．］');
  assert.equal(normalizeBrandText('assie, Productions'), 'assie , Productions');
  assert.equal(normalizeBrandText('総司令Go（assie,）'), '総司令Go（assie ,）');
  assert.equal(normalizeBrandText('Assie Office'), '［ assie ，Productions - Fukuoka ．］');
  assert.equal(normalizeBrandText('assie , Productions'), 'assie , Productions');
});

test('normalizeBrandText preserves URLs, emails, filenames, and identifiers', () => {
  assert.equal(normalizeBrandText('https://assie.example.com/path'), 'https://assie.example.com/path');
  assert.equal(normalizeBrandText('info@assie.example.com'), 'info@assie.example.com');
  assert.equal(normalizeBrandText('assie-video-123.mp4'), 'assie-video-123.mp4');
  assert.equal(normalizeBrandText('assie_web_leads_v1'), 'assie_web_leads_v1');
  assert.equal(normalizeBrandText(''), '');
});

test('normalizeAssigneeText keeps legacy text safe while normalizeOrgMembersForDisplay preserves both Neon and Manus', () => {
  assert.equal(normalizeAssigneeText('担当：Manus（実務実行）'), '担当：Neon（実務実行）');
  assert.equal(normalizeAssigneeText('マヌスが実行しました'), 'Neonが実行しました');
  assert.equal(normalizeAssigneeText('https://manus.example.com'), 'https://manus.example.com');

  const withRealManus = normalizeOrgMembersForDisplay([
    {
      id: 'neon',
      name: 'Neon',
      title: '内部監査',
      modelOrTool: 'GPT プラグイン',
      summary: '内部監査を担当します。',
      details: ['内部監査'],
    },
    {
      id: 'manus',
      name: 'Manus',
      title: '自律タスク・調査実行',
      modelOrTool: 'Manus Agent',
      summary: '公開情報のリサーチ補助を担当します。',
      details: ['リサーチ補助'],
    },
  ]);
  assert.equal(withRealManus.length, 2);
  assert.equal(withRealManus[0].id, 'neon');
  assert.equal(withRealManus[0].name, 'Neon');
  assert.equal(withRealManus[0].title, '内部監査／実務実行');
  assert.equal(withRealManus[1].id, 'manus');
  assert.equal(withRealManus[1].name, 'Manus');
  assert.equal(withRealManus[1].title, '自律タスク・調査実行');

  const withoutManus = normalizeOrgMembersForDisplay([
    {
      id: 'neon',
      name: 'Neon',
      title: '内部監査／実務実行',
      modelOrTool: 'Gemini 4 Neon',
      summary: 'Gemini 4 Neon を基盤に内部監査と実務タスクを担当します。',
      details: ['内部監査'],
    },
  ]);
  assert.equal(withoutManus.length, 2);
  assert.equal(withoutManus[0].id, 'neon');
  assert.equal(withoutManus[0].modelOrTool, 'GPT プラグイン');
  assert.equal(withoutManus[0].summary, 'GPT プラグイン を基盤に内部監査と実務タスクを担当します。');
  assert.equal(withoutManus[1].id, 'manus');
  assert.equal(withoutManus[1].name, 'Manus');
});
