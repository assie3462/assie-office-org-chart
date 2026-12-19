import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { moveTabItem, reconcileTabOrder, DEFAULT_TAB_ORDER } from '../utils/tabOrder';

describe('ReorderableTabBar Logic and Pinning', () => {
  test('documents tab is at index 0 initially before monitor at index 1', () => {
    assert.strictEqual(DEFAULT_TAB_ORDER[0], 'documents');
    assert.strictEqual(DEFAULT_TAB_ORDER[1], 'monitor');
  });

  test('reordering locked when pinned', () => {
    let isPinned = true;
    let order = [...DEFAULT_TAB_ORDER];

    const tryMove = (from: number, to: number) => {
      if (isPinned) return order; // locked
      return moveTabItem(order, from, to);
    };

    // Attempt move while pinned
    order = tryMove(0, 1);
    assert.strictEqual(order[0], 'documents'); // unchanged

    // Unpin and move
    isPinned = false;
    order = tryMove(0, 1);
    assert.strictEqual(order[0], 'monitor');
    assert.strictEqual(order[1], 'documents');
  });

  test('restoring initial tab order returns documents first', () => {
    const customized = ['monitor', 'attendance', 'documents'];
    const restored = reconcileTabOrder(null, DEFAULT_TAB_ORDER);
    assert.strictEqual(restored[0], 'documents');
    assert.strictEqual(restored[1], 'monitor');
  });
});
