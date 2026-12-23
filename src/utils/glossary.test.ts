import test from 'node:test';
import assert from 'node:assert/strict';
import { BROAD_GLOSSARY, lookupGlossaryAnswer } from './glossary';

test('broad glossary covers non-work everyday, finance, health, AI, and IT terms', () => {
  assert.ok(BROAD_GLOSSARY.length >= 45);
  const categories = new Set(BROAD_GLOSSARY.map((e) => e.category));
  assert.ok(categories.has('Web・IT'));
  assert.ok(categories.has('AI・データ'));
  assert.ok(categories.has('経理・税務'));
  assert.ok(categories.has('法律・契約・セキュリティ'));
  assert.ok(categories.has('医療・福祉'));
  assert.ok(categories.has('お金・暮らし・健康'));
});

test('lookupGlossaryAnswer answers bare terms and explicit questions', () => {
  const dns = lookupGlossaryAnswer('DNS');
  assert.ok(dns);
  assert.match(dns.text, /電話帳/);

  const compound = lookupGlossaryAnswer('複利とは？');
  assert.ok(compound);
  assert.match(compound.text, /72/);

  const health = lookupGlossaryAnswer('自律神経の意味を教えて');
  assert.ok(health);
  assert.match(health.text, /交感神経/);

  const hallucination = lookupGlossaryAnswer('ハルシネーションって何？');
  assert.ok(hallucination);
  assert.match(hallucination.text, /作り話/);

  const invoice = lookupGlossaryAnswer('インボイス');
  assert.ok(invoice);
  assert.match(invoice.text, /適格請求書/);
});

test('lookupGlossaryAnswer skips long unrelated sentences without question cues', () => {
  const longText = '今日は福岡で午前中に打合せをして、午後にDNS設定の確認をMuseにお願いする予定です。';
  assert.equal(lookupGlossaryAnswer(longText), null);
});
