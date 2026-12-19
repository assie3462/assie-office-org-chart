import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeAssigneeText,
  normalizeBrandText,
  normalizeOrgMembersForDisplay,
} from './brand';

test('normalizeBrandText unifies ASSIE, Assie, and assie, into assie ,', () => {
  assert.equal(normalizeBrandText('ASSIE Productions - Fukuoka'), 'assie , Productions - Fukuoka');
  assert.equal(normalizeBrandText('［ assie, Productions - Fukuoka . ］'), '［ assie , Productions - Fukuoka . ］');
  assert.equal(normalizeBrandText('assie, Productions'), 'assie , Productions');
  assert.equal(normalizeBrandText('総司令Go（assie,）'), '総司令Go（assie ,）');
  assert.equal(normalizeBrandText('Assie Office'), 'assie , Office');
  assert.equal(normalizeBrandText('assie , Productions'), 'assie , Productions');
});

test('normalizeBrandText preserves URLs, emails, filenames, and identifiers', () => {
  assert.equal(normalizeBrandText('https://assie.example.com/path'), 'https://assie.example.com/path');
  assert.equal(normalizeBrandText('info@assie.example.com'), 'info@assie.example.com');
  assert.equal(normalizeBrandText('assie-video-123.mp4'), 'assie-video-123.mp4');
  assert.equal(normalizeBrandText('assie_web_leads_v1'), 'assie_web_leads_v1');
  assert.equal(normalizeBrandText(''), '');
});

test('normalizeAssigneeText and normalizeOrgMembersForDisplay map legacy Manus to Neon without duplicates', () => {
  assert.equal(normalizeAssigneeText('担当：Manus（実務実行）'), '担当：Neon（実務実行）');
  assert.equal(normalizeAssigneeText('マヌスが実行しました'), 'Neonが実行しました');
  assert.equal(normalizeAssigneeText('https://manus.example.com'), 'https://manus.example.com');

  const normalized = normalizeOrgMembersForDisplay([
    {
      id: 'neon',
      name: 'Neon',
      title: '内部監査',
      modelOrTool: 'Gemini 4 Neon',
      summary: '内部監査を担当します。',
      details: ['内部監査'],
    },
    {
      id: 'manus',
      name: 'Manus',
      title: '実務実行',
      modelOrTool: '実行エージェント',
      summary: '定型実務タスクを実行します。',
      details: ['実務タスクの遂行'],
    },
  ]);
  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].id, 'neon');
  assert.equal(normalized[0].name, 'Neon');
  assert.equal(normalized[0].title, '内部監査／実務実行');
  assert.ok(normalized[0].summary.includes('実務タスク'));
});
