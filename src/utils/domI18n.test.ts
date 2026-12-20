import test from 'node:test';
import assert from 'node:assert/strict';
import { observeDomLanguage, translateJaToEn } from './domI18n';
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

/* Minimal fake DOM: enough for observeDomLanguage tab-switch simulation. */
class FakeText {
  nodeType = 3;
  parentElement: FakeElement | null = null;
  constructor(public nodeValue: string) {}
}
class FakeElement {
  nodeType = 1;
  tagName = 'DIV';
  parentElement: FakeElement | null = null;
  childNodes: Array<FakeElement | FakeText> = [];
  private attrs = new Map<string, string>();
  appendChild<T extends FakeElement | FakeText>(child: T): T {
    child.parentElement = this;
    this.childNodes.push(child);
    return child;
  }
  closest(): null { return null; }
  getAttribute(name: string): string | null { return this.attrs.get(name) ?? null; }
  setAttribute(name: string, value: string): void { this.attrs.set(name, value); }
  text(): string {
    return this.childNodes.map((c) => (c instanceof FakeText ? c.nodeValue : c.text())).join('');
  }
}

function orgCard(): FakeElement {
  const card = new FakeElement();
  const summary = new FakeElement();
  summary.appendChild(new FakeText('クレジット解禁・外部送信・実装段階の最終判断と、組織全体の統治を司る最高責任者です。'));
  const footer = new FakeElement();
  footer.appendChild(new FakeText('報告先: '));
  footer.appendChild(new FakeText('あっしぃ ,'));
  const link = new FakeElement();
  link.appendChild(new FakeText('詳細を見る '));
  card.appendChild(summary);
  card.appendChild(footer);
  card.appendChild(link);
  return card;
}

test('tab-switch dynamic mount is translated in EN and restored in JA', () => {
  let observerCallback: ((records: unknown[]) => void) | null = null;
  const g = globalThis as Record<string, unknown>;
  const saved = { Node: g.Node, Element: g.Element, MutationObserver: g.MutationObserver };
  g.Node = { TEXT_NODE: 3 };
  g.Element = FakeElement;
  g.MutationObserver = class {
    constructor(cb: (records: unknown[]) => void) { observerCallback = cb; }
    observe(): void { /* fake */ }
    disconnect(): void { /* fake */ }
  };
  try {
    const root = new FakeElement();
    const stopEn = observeDomLanguage(root as never, 'en');
    // Simulate switching to the org-chart tab while EN is active: React
    // mounts the member cards after the observer was installed.
    const card = orgCard();
    root.appendChild(card);
    // Even if the addedNodes record is missed/coalesced, the observer
    // must still translate the newly mounted screen.
    observerCallback!([]);
    assert.equal(JP.test(card.text()), false, `EN card still Japanese: ${card.text()}`);
    assert.match(card.text(), /View Details/);
    assert.match(card.text(), /Reports to:/);
    stopEn();

    // Switching back to JA restores the exact original Japanese.
    const stopJa = observeDomLanguage(root as never, 'ja');
    assert.match(card.text(), /詳細を見る/);
    assert.match(card.text(), /報告先:/);
    assert.match(card.text(), /最高責任者です。/);
    stopJa();
  } finally {
    Object.assign(g, saved);
  }
});

test('stored-data variants (whitespace/punctuation/entity) translate fully', () => {
  for (const sample of [
    // Org-chart card / Overview summaries with punctuation variants
    'クレジット解禁・外部送信・実装段階の最終判断と、組織全体の統治を司る最高責任者です',
    'システム設計・承認・プロジェクト統括に加え、Ashi-ne，と共同で経理管理を担当します。',
    'デジタル資産の保管、Gitによる版管理、およびオフィス自動化の技術実行層を担います。',
    '一般事務・業務記録・証憑整理を担当し、Jenniferと共同で経理処理を行います（支援:ジェニー）。',
    'ソフトウェア実装とコード作成を担当します。本番反映は必ず二段ゲート承認後に行います',
    // normalizeOrgMembersForDisplay appended-clause variants
    '組織全体の内部監査とコンプライアンス点検に加え、事前承認された運用範囲内で日々の定型実務タスクとオペレーションを実行します。',
    '一般事務・業務記録・証憑整理を担当し、Jennifer と共同で経理処理を行います（Ashi-ne ，の支援：ジェニー）。',
    'あっしぃ , と一緒に営業メール送信代行を担当（/sales-mail 公開済み）。送信は必ず社長Go制です（Reed_Mow ，の支援：さかなクン）。',
    // Manus title variants
    '自律タスク・調査実行担当',
    '実務実行担当',
    // Add Member placeholders (incl. entity/newline variant)
    '例：佐藤　健一',
    '例: 週次レポートの自動集計\n部門間タスクの進行管理',
    '担当業務・責任範囲を簡潔に入力してください',
  ]) {
    assert.equal(JP.test(translateJaToEn(sample)), false, `${sample} => ${translateJaToEn(sample)}`);
  }
});
