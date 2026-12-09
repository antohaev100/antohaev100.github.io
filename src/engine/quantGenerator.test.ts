import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeQuantProfile, tierToBaseDifficulty } from './psychometrics';
import {
  computePanWeight,
  computePremiseRank,
  generateQuantItem,
  selectQuantTaskForTrial,
  serializePan,
} from './quantGenerator';
import type { QuantTrialRecord } from './types';

test('Number Series generates 6 unique numeric options across all 12 tiers with valid bug-model distractors', () => {
  for (let tier = 0; tier <= 11; tier++) {
    const b = tierToBaseDifficulty(tier);
    const item = generateQuantItem(b, 1000 + tier * 97, 'number_series');
    assert.equal(item.taskType, 'number_series');
    assert.equal(item.stimulus.kind, 'number_series');
    assert.ok(item.stimulus.sequence.length >= 5, `Tier ${tier} sequence length >= 5`);
    assert.equal(item.stimulus.options.length, 6);
    assert.equal(new Set(item.stimulus.options).size, 6, `Tier ${tier} options must be unique`);
    assert.ok(item.correctIndex >= 0 && item.correctIndex < 6);
    assert.equal(item.distractorTypes.length, 6);
    assert.equal(item.distractorTypes[item.correctIndex], 'Correct Solution');
  }
});

test('Figure Weights enforces exact balance on every premise, full relational rank, and strictly unique solution weight', () => {
  for (let tier = 0; tier <= 11; tier++) {
    const b = tierToBaseDifficulty(tier);
    for (let s = 0; s < 4; s++) {
      const item = generateQuantItem(b, 2000 + tier * 131 + s * 37, 'figure_weights');
      assert.equal(item.stimulus.kind, 'figure_weights');
      const stim = item.stimulus;

      // 1. Every premise scale must balance strictly
      for (const premise of stim.premises) {
        assert.equal(
          computePanWeight(premise.left, stim.tokens),
          computePanWeight(premise.right, stim.tokens),
          `Tier ${tier} premise scale must balance`
        );
      }

      // 2. Premise matrix rank must uniquely determine all ratios (rank === tokenCount - 1)
      const rank = computePremiseRank(stim.premises, stim.tokens.length);
      assert.equal(
        rank,
        stim.tokens.length - 1,
        `Tier ${tier} premise system must have full ratio rank (${stim.tokens.length - 1}), got ${rank}`
      );

      // 3. Correct option matches query weight; NO distractor may equal query weight
      const queryWeight = computePanWeight(stim.queryLeft, stim.tokens);
      assert.equal(stim.options.length, 6);
      const serialized = new Set<string>();
      stim.options.forEach((opt, idx) => {
        const key = serializePan(opt);
        assert.ok(!serialized.has(key), `Tier ${tier} option ${idx} visually duplicated`);
        serialized.add(key);
        const w = computePanWeight(opt, stim.tokens);
        if (idx === item.correctIndex) {
          assert.equal(w, queryWeight, `Tier ${tier} key option must match query weight`);
        } else {
          assert.notEqual(
            w,
            queryWeight,
            `Tier ${tier} distractor ${idx} must NOT equal query weight (${queryWeight})`
          );
        }
      });
    }
  }
});

test('Algebra Word Problems enforce integer Diophantine solutions, unique options, and monotonic CDS radicals', () => {
  const lowItem = generateQuantItem(tierToBaseDifficulty(1), 5101, 'algebra_word');
  const midItem = generateQuantItem(tierToBaseDifficulty(6), 5201, 'algebra_word');
  const highItem = generateQuantItem(tierToBaseDifficulty(10), 5301, 'algebra_word');

  assert.equal(lowItem.stimulus.kind, 'algebra_word');
  assert.equal(midItem.stimulus.kind, 'algebra_word');
  assert.equal(highItem.stimulus.kind, 'algebra_word');

  assert.ok(lowItem.stimulus.unknownCount <= midItem.stimulus.unknownCount);
  assert.ok(midItem.stimulus.unknownCount <= highItem.stimulus.unknownCount);
  assert.ok(lowItem.stimulus.equationSteps <= highItem.stimulus.equationSteps);

  for (let tier = 0; tier <= 11; tier++) {
    const b = tierToBaseDifficulty(tier);
    const item = generateQuantItem(b, 4000 + tier * 79, 'algebra_word');
    assert.equal(item.stimulus.kind, 'algebra_word');
    assert.equal(item.stimulus.options.length, 6);
    assert.equal(new Set(item.stimulus.options).size, 6);
    for (const val of item.stimulus.options) {
      assert.ok(Number.isInteger(val) && val > 0, `Tier ${tier} option must be positive integer`);
    }
    assert.ok(item.stimulus.equationsSummary.length >= 1);
    assert.ok(item.derivationSummary.length >= 2);
  }
});

test('generateQuantItem is deterministic, selectQuantTaskForTrial cycles all 3 tasks, and summarizeQuantProfile aggregates properly', () => {
  const a = generateQuantItem(0.0, 7777, 'figure_weights');
  const b = generateQuantItem(0.0, 7777, 'figure_weights');
  assert.deepEqual(a, b);

  const tasks = new Set([
    selectQuantTaskForTrial(0, 'all', 12345),
    selectQuantTaskForTrial(1, 'all', 12345),
    selectQuantTaskForTrial(2, 'all', 12345),
  ]);
  assert.equal(tasks.size, 3);
  assert.equal(selectQuantTaskForTrial(0, 'algebra_word', 12345), 'algebra_word');

  const records: QuantTrialRecord[] = [
    {
      trialNumber: 1,
      item: generateQuantItem(0.0, 9001, 'number_series'),
      selectedIndex: 0,
      isCorrect: true,
      responseTimeMs: 8500,
      thetaBefore: 0,
      thetaAfter: 0.4,
      seAfter: 0.85,
      iqBefore: 100,
      iqAfter: 106,
      percentileAfter: 65.5,
    },
    {
      trialNumber: 2,
      item: generateQuantItem(0.45, 9002, 'figure_weights'),
      selectedIndex: 1,
      isCorrect: false,
      responseTimeMs: 12000,
      thetaBefore: 0.4,
      thetaAfter: 0.1,
      seAfter: 0.78,
      iqBefore: 106,
      iqAfter: 102,
      percentileAfter: 54.0,
    },
    {
      trialNumber: 3,
      item: generateQuantItem(0.2, 9003, 'algebra_word'),
      selectedIndex: 2,
      isCorrect: true,
      responseTimeMs: 14500,
      thetaBefore: 0.1,
      thetaAfter: 0.45,
      seAfter: 0.72,
      iqBefore: 102,
      iqAfter: 107,
      percentileAfter: 67.4,
    },
  ];

  const profile = summarizeQuantProfile(records);
  assert.equal(profile.length, 3);
  assert.equal(profile.find((p) => p.taskType === 'number_series')?.accuracy, 100);
  assert.equal(profile.find((p) => p.taskType === 'figure_weights')?.accuracy, 0);
  assert.equal(profile.find((p) => p.taskType === 'algebra_word')?.accuracy, 100);
});
