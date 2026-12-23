import test from 'node:test';
import assert from 'node:assert/strict';
import { formatJenniferNoticeMessage, type JenniferNotice } from './jenniferInbox';

test('formatJenniferNoticeMessage includes GO label, source, subject, actor, memo, and Jennifer reply', () => {
  const notice: JenniferNotice = {
    id: 'jn_1',
    kind: 'president_go',
    source: '承認ゲート管理台帳',
    title: '医療法人向け営業メール送信',
    actor: 'あっしぃ ,',
    detail: '宛先確認済み',
    createdAt: '2026-12-23T05:00:00.000Z',
    read: false,
  };
  const msg = formatJenniferNoticeMessage(notice);
  assert.match(msg, /社長GO（最終承認）/);
  assert.match(msg, /承認ゲート管理台帳/);
  assert.match(msg, /医療法人向け営業メール送信/);
  assert.match(msg, /あっしぃ/);
  assert.match(msg, /宛先確認済み/);
  assert.match(msg, /Jenniferからの応答/);
});
