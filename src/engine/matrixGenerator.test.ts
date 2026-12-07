import assert from 'node:assert/strict';
import test from 'node:test';
import { applyLogicOp, generateMatrixItem, serializeCell } from './matrixGenerator';
import { tierToBaseDifficulty } from './psychometrics';

test('procedural matrix generator produces valid, unique options across all 12 tiers (0..11)', () => {
  for (let tier = 0; tier <= 11; tier++) {
    const baseB = tierToBaseDifficulty(tier);
    const expectedOptions = tier >= 9 ? 16 : tier >= 6 ? 12 : 8;
    for (let sample = 0; sample < 15; sample++) {
      const seed = tier * 10000 + sample * 7919 + 42;
      const item = generateMatrixItem(baseB, seed);

      assert.equal(item.tier, tier, `Expected tier ${tier}, got ${item.tier}`);
      assert.equal(item.cells.length, 9, `Tier ${tier} seed ${seed}: must have 9 cells`);
      assert.equal(
        item.options.length,
        expectedOptions,
        `Tier ${tier} seed ${seed}: must have ${expectedOptions} options`
      );
      assert.ok(
        item.correctIndex >= 0 && item.correctIndex < expectedOptions,
        `Tier ${tier} seed ${seed}: correctIndex out of range`
      );
      assert.ok(
        Math.abs(item.guessing - 1 / expectedOptions) < 0.001,
        `Tier ${tier} seed ${seed}: guessing parameter ${item.guessing} should match 1/${expectedOptions}`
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

      // Verify all options are strictly visually unique (no duplicate distractors!)
      const uniqueKeys = new Set(item.options.map(serializeCell));
      assert.equal(
        uniqueKeys.size,
        expectedOptions,
        `Tier ${tier} seed ${seed}: found duplicate options (${uniqueKeys.size}/${expectedOptions} unique)`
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
    const expectedOptions = tier >= 9 ? 16 : 12;
    for (let sample = 0; sample < 40; sample++) {
      const item = generateMatrixItem(baseB, tier * 99991 + sample * 313);
      const uniqueKeys = new Set(item.options.map(serializeCell));
      assert.equal(uniqueKeys.size, expectedOptions);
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

test('Tier 11 generates coupled, modular, and diagonal items with 16 unique options', () => {
  const summaries: string[] = [];
  const baseB = tierToBaseDifficulty(11);
  for (let sample = 0; sample < 30; sample++) {
    const item = generateMatrixItem(baseB, 777000 + sample * 997);
    assert.equal(item.tier, 11);
    assert.equal(item.options.length, 16);
    assert.equal(new Set(item.options.map(serializeCell)).size, 16);
    assert.equal(serializeCell(item.options[item.correctIndex]), serializeCell(item.cells[8]));
    summaries.push(item.ruleSummary.join(' | '));
  }
  const joined = summaries.join('\n');
  assert.ok(joined.includes('Coupled Rule'), 'Expected coupled conditional logic variant in Tier 11');
  assert.ok(joined.includes('Modular Count'), 'Expected modular count + coupled rotation variant in Tier 11');
  assert.ok(joined.includes('Main-Diagonal Shading'), 'Expected diagonal shading rule in Tier 11');
});
