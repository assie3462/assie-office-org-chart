import test from 'node:test';
import assert from 'node:assert/strict';
import { translateJaToEn } from './domI18n';
import { JA_TO_EN } from './domI18nDict';

const JP = /[\u3040-\u30ff\u3400-\u9fff]/;

test('dictionary values contain no Japanese', () => {
  for (const [ja, en] of Object.entries(JA_TO_EN)) {
    assert.equal(JP.test(en), false, `value for ${ja} still contains Japanese: ${en}`);
  }
});

test('every dictionary key translates to Japanese-free English', () => {
  for (const ja of Object.keys(JA_TO_EN)) {
    assert.equal(JP.test(translateJaToEn(ja)), false, `key not fully translated: ${ja}`);
  }
});

test('composed labels with interpolated counts leave no Japanese', () => {
  for (const sample of [
    '本日の打刻履歴 (3件)',
    '修正申請（0）',
    '統括センター [福岡拠点］ Office Org Chart',
    '毎月の売上目標：20万円 達成率275%',
    '承認待ち（自分宛） 0',
    'こんにちは、あっしぃ , 社長',
  ]) {
    assert.equal(JP.test(translateJaToEn(sample)), false, sample);
  }
});

test('English text is never corrupted by short dictionary entries', () => {
  assert.equal(translateJaToEn('Office Org Chart'), 'Office Org Chart');
  assert.equal(translateJaToEn('Monthly Revenue Target: ¥200,000'), 'Monthly Revenue Target: ¥200,000');
});
