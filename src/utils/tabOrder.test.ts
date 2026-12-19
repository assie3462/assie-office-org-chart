import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TAB_ORDER,
  reconcileTabOrder,
  moveTabItem,
  type ActiveTab,
} from './tabOrder';

describe('Tab Order and Pinning Utilities', () => {
  test('default tab order has documents immediately before monitor', () => {
    assert.strictEqual(DEFAULT_TAB_ORDER[0], 'documents');
    assert.strictEqual(DEFAULT_TAB_ORDER[1], 'monitor');
  });

  test('reconcileTabOrder preserves saved order and appends newly added tabs to end', () => {
    const saved = ['attendance', 'documents', 'monitor'];
    const valid: ActiveTab[] = ['documents', 'monitor', 'attendance', 'accounting', 'org-chart'];

    const reconciled = reconcileTabOrder(saved, valid);
    // Preserves saved order
    assert.strictEqual(reconciled[0], 'attendance');
    assert.strictEqual(reconciled[1], 'documents');
    assert.strictEqual(reconciled[2], 'monitor');
    // Appends new tabs
    assert.strictEqual(reconciled[3], 'accounting');
    assert.strictEqual(reconciled[4], 'org-chart');
  });

  test('reconcileTabOrder discards obsolete or removed tabs (workflow/ledger) without error', () => {
    const saved = ['documents', 'workflow', 'ledger', 'non_existent_tab', 'monitor'];
    const valid: ActiveTab[] = ['documents', 'monitor', 'attendance'];

    const reconciled = reconcileTabOrder(saved, valid);
    assert.strictEqual(reconciled.includes('workflow' as ActiveTab), false);
    assert.strictEqual(reconciled.includes('ledger' as ActiveTab), false);
    assert.strictEqual(reconciled.includes('non_existent_tab' as ActiveTab), false);
    assert.strictEqual(reconciled[0], 'documents');
    assert.strictEqual(reconciled[1], 'monitor');
    assert.strictEqual(reconciled[2], 'attendance');
  });

  test('moveTabItem moves tab element accurately', () => {
    const initial: ActiveTab[] = ['documents', 'monitor', 'attendance'];
    // Move attendance from index 2 to index 0
    const moved = moveTabItem(initial, 2, 0);
    assert.deepStrictEqual(moved, ['attendance', 'documents', 'monitor']);

    // Invalid index returns unchanged array
    const unchanged = moveTabItem(initial, 0, 99);
    assert.deepStrictEqual(unchanged, initial);
  });
});
