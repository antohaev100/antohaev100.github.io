import assert from 'node:assert/strict';
import test from 'node:test';
import { generateMatrixItem, serializeCell } from './matrixGenerator';
import { tierToBaseDifficulty } from './psychometrics';

test('procedural matrix generator produces valid, unique 8-option items across all 10 tiers', () => {
  for (let tier = 1; tier <= 10; tier++) {
    const baseB = tierToBaseDifficulty(tier);
    for (let sample = 0; sample < 15; sample++) {
      const seed = tier * 10000 + sample * 7919 + 42;
      const item = generateMatrixItem(baseB, seed);

      assert.equal(item.tier, tier, `Expected tier ${tier}, got ${item.tier}`);
      assert.equal(item.cells.length, 9, `Tier ${tier} seed ${seed}: must have 9 cells`);
      assert.equal(item.options.length, 8, `Tier ${tier} seed ${seed}: must have 8 options`);
      assert.ok(
        item.correctIndex >= 0 && item.correctIndex <= 7,
        `Tier ${tier} seed ${seed}: correctIndex out of range`
      );
      assert.ok(item.ruleSummary.length >= 1, `Tier ${tier} seed ${seed}: missing ruleSummary`);

      // Verify exact canonical match between target cell (index 8) and options[correctIndex]
      const targetKey = serializeCell(item.cells[8]);
      const correctOptionKey = serializeCell(item.options[item.correctIndex]);
      assert.equal(
        correctOptionKey,
        targetKey,
        `Tier ${tier} seed ${seed}: options[correctIndex] does not match cell 8`
      );

      // Verify all 8 options are strictly visually unique (no duplicate distractors!)
      const uniqueKeys = new Set(item.options.map(serializeCell));
      assert.equal(
        uniqueKeys.size,
        8,
        `Tier ${tier} seed ${seed}: found duplicate options (${uniqueKeys.size}/8 unique)`
      );
    }
  }
});

test('matrix generator is deterministic for a given seed and difficulty', () => {
  const a = generateMatrixItem(0.0, 123456);
  const b = generateMatrixItem(0.0, 123456);
  assert.deepEqual(a, b);
});
