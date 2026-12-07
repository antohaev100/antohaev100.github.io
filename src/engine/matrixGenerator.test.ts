import assert from 'node:assert/strict';
import test from 'node:test';
import { applyLogicOp, generateMatrixItem, serializeCell } from './matrixGenerator';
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

test('applyLogicOp evaluates all 6 boolean operators accurately', () => {
  const a = [true, true, false, false];
  const b = [true, false, true, false];

  assert.deepEqual(applyLogicOp(a, b, 'xor'), [false, true, true, false]);
  assert.deepEqual(applyLogicOp(a, b, 'xnor'), [true, false, false, true]);
  assert.deepEqual(applyLogicOp(a, b, 'or'), [true, true, true, false]);
  assert.deepEqual(applyLogicOp(a, b, 'and'), [true, false, false, false]);
  assert.deepEqual(applyLogicOp(a, b, 'diff'), [false, true, false, false]);
  assert.deepEqual(applyLogicOp(a, b, 'rdiff'), [false, false, true, false]);
});

test('logic tiers generate mixed axes, operand orders, and expanded operators', () => {
  const summaries: string[] = [];
  for (const tier of [6, 8, 9, 10]) {
    const baseB = tierToBaseDifficulty(tier);
    for (let sample = 0; sample < 40; sample++) {
      const item = generateMatrixItem(baseB, tier * 99991 + sample * 313);
      const uniqueKeys = new Set(item.options.map(serializeCell));
      assert.equal(uniqueKeys.size, 8);
      assert.equal(serializeCell(item.options[item.correctIndex]), serializeCell(item.cells[8]));
      summaries.push(item.ruleSummary.join(' | '));
    }
  }

  const joined = summaries.join('\n');
  assert.ok(joined.includes('across each row'), 'Expected row-wise logic items');
  assert.ok(joined.includes('down each column'), 'Expected column-wise logic items');
  assert.ok(
    joined.includes('= Column 1') || joined.includes('= Row 1'),
    'Expected 1_2_to_0 operand order'
  );
  assert.ok(
    joined.includes('= Column 2') || joined.includes('= Row 2'),
    'Expected 0_2_to_1 operand order'
  );
  assert.ok(joined.includes('XNOR'), 'Expected XNOR operator');
  assert.ok(joined.includes('A\\B') || joined.includes('B\\A'), 'Expected set-difference operators');
});
