import { describe, test } from 'vitest'
import assert from 'assert';

import IndexRange from './IndexRange';

describe('IndexRange', () => {
  test('Increments an IndexRange', () => {
    const range = new IndexRange();

    assert.strictEqual(range.increment(), range);
    assert.strictEqual(range.nextIndex(), 1);
  });

  test('Creates and increments child from an IndexRange', () => {
    const range = new IndexRange();
    range.increment();
    const child = range.createChild()
    child.increment();

    assert.strictEqual(child.startIndex, 1);
    assert.strictEqual(child.nextIndex(), 2);
  });

  test('Updates children of an IndexRange', () => {
    const range = new IndexRange();
    range.increment();
    const child = range.createChild();
    child.increment();
    const grandchild = child.createChild();
    grandchild.increment();

    assert.strictEqual(child.startIndex, 1);
    assert.strictEqual(child.nextIndex(), 2);
    assert.strictEqual(grandchild.startIndex, 2);
    assert.strictEqual(grandchild.nextIndex(), 3);

    range.increment();
    range.updateChildren();

    assert.strictEqual(range.startIndex, 0);
    assert.strictEqual(range.nextIndex(), 2);
    assert.strictEqual(child.startIndex, 2);
    assert.strictEqual(child.nextIndex(), 3);
    assert.strictEqual(grandchild.startIndex, 3);
    assert.strictEqual(grandchild.nextIndex(), 4);
  });

  test('Sets a child and updates children of an IndexRange', () => {
    const range1 = new IndexRange();
    range1.increment();
    const range2 = new IndexRange();

    assert.strictEqual(range2.startIndex, 0);
    assert.strictEqual(range2.nextIndex(), 0);

    range1.setChild(range2);
    range1.updateChildren();

    assert.strictEqual(range2.startIndex, 1);
    assert.strictEqual(range2.nextIndex(), 1);
  });
});
