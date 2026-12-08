import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAdaptiveTimeoutMs,
  summarizeWmProfile,
} from './psychometrics';
import {
  CORSI_MIN_STEP_DELTA,
  countPathCrossings,
  generateMemoryUpdatingStimulus,
  generateNBackStimulus,
  generateOperationSpanStimulus,
  generateSpatialSpanStimulus,
  generateSymmetrySpanStimulus,
  generateWmItem,
  isGridVerticallySymmetric,
  scoreMemoryUpdating,
  scoreNBack,
  scoreOperationSpan,
  scoreSpatialSpan,
  scoreSymmetrySpan,
} from './wmGenerator';
import type { WmTrialRecord } from './types';

test('Operation Span obeys (a*b)+/-c constraints, 50/50 truth, consonant-only non-adjacent tokens', () => {
  const vowels = new Set(['A', 'E', 'I', 'O', 'U', 'Y']);
  for (let tier = 0; tier <= 11; tier++) {
    const stim = generateOperationSpanStimulus(tier, 1000 + tier * 37);
    assert.ok(stim.setSize >= 2 && stim.setSize <= 7);
    assert.equal(stim.steps.length, stim.setSize);
    assert.equal(stim.recallPool.length, 12);

    const seen = new Set<string>();
    let trueCount = 0;
    for (let i = 0; i < stim.steps.length; i++) {
      const step = stim.steps[i];
      assert.equal(vowels.has(step.token), false, `Unexpected vowel ${step.token}`);
      assert.equal(seen.has(step.token), false, `Duplicate consonant ${step.token}`);
      assert.ok(stim.recallPool.includes(step.token), 'Recall pool must include every target token');
      seen.add(step.token);

      if (i > 0) {
        const diff = Math.abs(step.token.charCodeAt(0) - stim.steps[i - 1].token.charCodeAt(0));
        assert.ok(diff > 1, `Alphabetically adjacent tokens ${stim.steps[i - 1].token} -> ${step.token}`);
      }

      if (step.isEquationCorrect) {
        trueCount += 1;
        assert.equal(step.displayedResult, step.trueResult);
      } else {
        const delta = Math.abs(step.displayedResult - step.trueResult);
        assert.ok(delta === 1 || delta === 2, `False equation offset must be +/-1 or +/-2, got ${delta}`);
      }
    }
    assert.ok(trueCount >= Math.floor(stim.setSize / 2) && trueCount <= Math.ceil(stim.setSize / 2));
  }
});

test('Symmetry Span generates exact 8x8 vertical symmetry, 2-3 flips on false trials, and non-adjacent 4x4 cells', () => {
  for (let tier = 0; tier <= 11; tier++) {
    const stim = generateSymmetrySpanStimulus(tier, 2000 + tier * 41);
    assert.ok(stim.setSize >= 2 && stim.setSize <= 6);
    assert.equal(stim.steps.length, stim.setSize);

    const seenCells = new Set<string>();
    for (let i = 0; i < stim.steps.length; i++) {
      const step = stim.steps[i];
      assert.equal(step.grid.length, 8);
      assert.equal(step.grid[0].length, 8);
      assert.equal(isGridVerticallySymmetric(step.grid), step.isSymmetric);

      if (!step.isSymmetric) {
        assert.ok(step.flippedCells.length === 2 || step.flippedCells.length === 3);
      } else {
        assert.equal(step.flippedCells.length, 0);
      }

      const key = `${step.targetCell[0]},${step.targetCell[1]}`;
      assert.equal(seenCells.has(key), false);
      seenCells.add(key);

      if (i > 0) {
        const prev = stim.steps[i - 1].targetCell;
        const cheb = Math.max(
          Math.abs(step.targetCell[0] - prev[0]),
          Math.abs(step.targetCell[1] - prev[1])
        );
        assert.ok(cheb >= 2, `Adjacent 4x4 cells detected: ${prev} -> ${step.targetCell}`);
      }
    }
  }
});

test('Continuous N-Back enforces ~0.30 target rate and non-target (N-1)/(N+1) interference lures', () => {
  for (let tier = 0; tier <= 11; tier++) {
    const stim = generateNBackStimulus(tier, 3000 + tier * 53);
    assert.equal(stim.steps.length, stim.sequenceLength);
    assert.ok(stim.targetCount >= 2);
    assert.ok(stim.lureCount >= 2, `Tier ${tier} should include at least 2 lures, got ${stim.lureCount}`);

    for (let i = stim.n; i < stim.steps.length; i++) {
      const s = stim.steps[i];
      const matchesNBack = s.letter === stim.steps[i - stim.n].letter;
      assert.equal(s.isTarget, matchesNBack, `Step ${i} target flag mismatch`);

      if (s.lureType === 'n_minus_1') {
        assert.equal(s.isTarget, false);
        assert.equal(s.letter, stim.steps[i - (stim.n - 1)].letter);
      } else if (s.lureType === 'n_plus_1') {
        assert.equal(s.isTarget, false);
        assert.equal(s.letter, stim.steps[i - (stim.n + 1)].letter);
      }
    }
  }
});

test('Oberauer Memory Updating keeps all intermediate/final box digits in [1, 9] and alternates boxes', () => {
  for (let tier = 0; tier <= 11; tier++) {
    const stim = generateMemoryUpdatingStimulus(tier, 4000 + tier * 59);
    assert.ok(stim.boxCount >= 2 && stim.boxCount <= 5);
    const state = [...stim.initialValues];
    for (const v of state) {
      assert.ok(v >= 1 && v <= 9);
    }

    let prevBox = -1;
    for (const op of stim.operations) {
      assert.notEqual(op.boxIndex, prevBox, 'Consecutive ops should switch boxes');
      assert.notEqual(op.delta, 0);
      state[op.boxIndex] += op.delta;
      assert.equal(state[op.boxIndex], op.valueAfter);
      assert.ok(op.valueAfter >= 1 && op.valueAfter <= 9);
      prevBox = op.boxIndex;
    }

    assert.deepEqual(state, stim.finalValues);
  }
});

test('Spatial Span / Corsi enforces non-overlapping blocks, minimum Euclidean step distance, and backward reversal on high tiers', () => {
  for (let tier = 0; tier <= 11; tier++) {
    const stim = generateSpatialSpanStimulus(tier, 5000 + tier * 67);
    assert.equal(stim.blocks.length, 9);
    assert.ok(stim.minStepDistance >= CORSI_MIN_STEP_DELTA - 1e-6);
    assert.equal(stim.crossingCount, countPathCrossings(stim.blocks, stim.sequence));

    // Verify pairwise block separation
    for (let i = 0; i < stim.blocks.length; i++) {
      for (let j = i + 1; j < stim.blocks.length; j++) {
        const d = Math.hypot(
          stim.blocks[i].x - stim.blocks[j].x,
          stim.blocks[i].y - stim.blocks[j].y
        );
        assert.ok(d >= 0.18, `Blocks ${i} and ${j} too close: ${d}`);
      }
    }

    if (tier >= 7) {
      assert.equal(stim.direction, 'backward');
      assert.deepEqual(stim.expectedOrder, [...stim.sequence].reverse());
    } else {
      assert.equal(stim.direction, 'forward');
      assert.deepEqual(stim.expectedOrder, stim.sequence);
    }
  }
});

test('PCU/AU scoring, adaptive timeout (mu + 2.5*sigma), and summarizeWmProfile work accurately', () => {
  // Adaptive timeout: mean=2000, sd=400 => 2000 + 2.5*400 = 3000 (clamped to min 3200)
  assert.equal(computeAdaptiveTimeoutMs([]), 6500);
  const t1 = computeAdaptiveTimeoutMs([2800, 3200, 3600, 2400]); // mean=3000, sd~447.2 => ~4118
  assert.ok(t1 >= 4000 && t1 <= 4300, `Unexpected adaptive timeout: ${t1}`);

  const ospanItem = generateWmItem(0.0, 991, 'operation_span');
  assert.equal(ospanItem.stimulus.kind, 'operation_span');
  const perfectOspan = scoreOperationSpan(
    ospanItem.stimulus,
    ospanItem.stimulus.steps.map((s) => s.token),
    ospanItem.stimulus.setSize,
    0,
    [2200, 2400]
  );
  assert.equal(perfectOspan.pcuScore, 1);
  assert.equal(perfectOspan.auScore, 1);
  assert.equal(perfectOspan.isCorrect, true);

  const symItem = generateWmItem(0.0, 992, 'symmetry_span');
  assert.equal(symItem.stimulus.kind, 'symmetry_span');
  const partialSym = scoreSymmetrySpan(
    symItem.stimulus,
    symItem.stimulus.steps.map((s, idx) => (idx === 0 ? [3, 3] : s.targetCell)),
    symItem.stimulus.setSize,
    0,
    [1900]
  );
  assert.ok(partialSym.pcuScore < 1 || symItem.stimulus.steps[0].targetCell[0] === 3);

  const nbackItem = generateWmItem(0.2, 993, 'n_back');
  assert.equal(nbackItem.stimulus.kind, 'n_back');
  const perfectNBack = scoreNBack(
    nbackItem.stimulus,
    nbackItem.stimulus.steps.map((s) => s.isTarget)
  );
  assert.equal(perfectNBack.pcuScore, 1);
  assert.equal(perfectNBack.isCorrect, true);
  assert.equal(perfectNBack.lureRejections, nbackItem.stimulus.lureCount);

  const muItem = generateWmItem(0.1, 994, 'memory_updating');
  assert.equal(muItem.stimulus.kind, 'memory_updating');
  const perfectMu = scoreMemoryUpdating(muItem.stimulus, muItem.stimulus.finalValues);
  assert.equal(perfectMu.pcuScore, 1);
  assert.equal(perfectMu.isCorrect, true);

  const corsiItem = generateWmItem(0.1, 995, 'spatial_span');
  assert.equal(corsiItem.stimulus.kind, 'spatial_span');
  const perfectCorsi = scoreSpatialSpan(corsiItem.stimulus, corsiItem.stimulus.expectedOrder);
  assert.equal(perfectCorsi.pcuScore, 1);
  assert.equal(perfectCorsi.isCorrect, true);

  const sampleTrials: WmTrialRecord[] = [
    {
      trialNumber: 1,
      item: ospanItem,
      response: perfectOspan,
      isCorrect: true,
      responseTimeMs: 12000,
      thetaBefore: 0,
      thetaAfter: 0.3,
      seAfter: 0.9,
      iqBefore: 100,
      iqAfter: 105,
      percentileAfter: 61.8,
    },
    {
      trialNumber: 2,
      item: nbackItem,
      response: perfectNBack,
      isCorrect: true,
      responseTimeMs: 18000,
      thetaBefore: 0.3,
      thetaAfter: 0.6,
      seAfter: 0.82,
      iqBefore: 105,
      iqAfter: 109,
      percentileAfter: 72.6,
    },
  ];
  const profile = summarizeWmProfile(sampleTrials);
  assert.equal(profile.length, 2);
  assert.equal(profile[0].taskType, 'operation_span');
  assert.equal(profile[0].meanPcuPct, 100);
});
