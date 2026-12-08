import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countSharedLandoltFeatures,
  estimateInspectionThresholdMs,
  generateChoiceRtStimulus,
  generateInspectionTimeStimulus,
  generateSpeedItem,
  generateSymbolDigitStimulus,
  generateVisualMatchingStimulus,
  ORTHOGONAL_GLYPHS,
  quantizeToRefreshFrames,
  scoreChoiceRt,
  scoreInspectionTime,
  scoreSymbolDigit,
  scoreVisualMatching,
  serializeLandolt,
  stepInspectionStaircase,
} from './speedGenerator';
import { summarizeSpeedProfile } from './psychometrics';
import type { SpeedTrialRecord } from './types';

test('Symbol-Digit Coding enforces 9 orthogonal glyphs, bijection, 96-trial uniform stream, no duplicates, no 3-step runs', () => {
  for (let tier = 0; tier <= 11; tier++) {
    const stim = generateSymbolDigitStimulus(tier, 1001 + tier * 37);
    assert.equal(stim.keyMap.length, 9);
    assert.equal(new Set(stim.keyMap.map((k) => k.glyph)).size, 9);
    assert.equal(new Set(stim.keyMap.map((k) => k.digit)).size, 9);
    for (const g of ORTHOGONAL_GLYPHS) {
      assert.ok(stim.keyMap.some((k) => k.glyph === g));
    }

    assert.ok(stim.stream.length >= 90 && stim.stream.length <= 120);
    assert.equal(stim.expectedDigits.length, stim.stream.length);

    // Check bijection consistency, zero consecutive duplicates, zero 3-step numeric runs
    const counts = new Map<number, number>();
    const glyphToDigit = new Map(stim.keyMap.map((k) => [k.glyph, k.digit]));
    for (let i = 0; i < stim.stream.length; i++) {
      const d = stim.expectedDigits[i];
      assert.equal(glyphToDigit.get(stim.stream[i]), d);
      counts.set(d, (counts.get(d) ?? 0) + 1);
      if (i >= 1) {
        assert.notEqual(stim.stream[i], stim.stream[i - 1], `No duplicate at idx ${i}`);
      }
      if (i >= 2) {
        const d0 = stim.expectedDigits[i - 2];
        const d1 = stim.expectedDigits[i - 1];
        const d2 = d;
        assert.ok(
          !(d2 === d1 + 1 && d1 === d0 + 1),
          `Ascending 3-run ${d0}->${d1}->${d2} at idx ${i}`
        );
        assert.ok(
          !(d2 === d1 - 1 && d1 === d0 - 1),
          `Descending 3-run ${d0}->${d1}->${d2} at idx ${i}`
        );
      }
    }

    // Uniform distribution across all 9 symbols (each appears 9..12 times in 96 trials)
    for (let d = 1; d <= 9; d++) {
      const cnt = counts.get(d) ?? 0;
      assert.ok(cnt >= 9 && cnt <= 12, `Digit ${d} appeared ${cnt} times (expected uniform ~10.6)`);
    }
  }
});

test('Visual Matching enforces exact P(target)=0.50 and neighborhood distractors without replacement sharing 1-2 features', () => {
  for (let tier = 0; tier <= 11; tier++) {
    const stim = generateVisualMatchingStimulus(tier, 2029 + tier * 53);
    assert.equal(stim.rowCount, 12);
    const presentCount = stim.rows.filter((r) => r.isTargetPresent).length;
    assert.equal(presentCount, 6, 'Exact P(target)=0.50 across 12 rows');

    for (const row of stim.rows) {
      assert.equal(row.candidates.length, stim.distractorCount);
      const serialized = row.candidates.map(serializeLandolt);
      assert.equal(new Set(serialized).size, row.candidates.length, 'Distractors sampled without replacement');

      const targetKey = serializeLandolt(row.target);
      if (row.isTargetPresent) {
        assert.equal(serialized[row.matchIndex], targetKey);
      } else {
        assert.equal(row.matchIndex, -1);
        assert.ok(!serialized.includes(targetKey));
      }

      for (let i = 0; i < row.candidates.length; i++) {
        if (i === row.matchIndex) continue;
        const shared = countSharedLandoltFeatures(row.target, row.candidates[i]);
        assert.ok(
          shared >= 1 && shared <= 2,
          `Distractor shared ${shared} features (expected 1 or 2)`
        );
      }
    }
  }
});

test('Inspection Time enforces 50/50 leg balance and 2-Down/1-Up PEST staircase convergence', () => {
  const stim = generateInspectionTimeStimulus(5, 3331);
  assert.equal(stim.fixationMs, 500);
  assert.equal(stim.flashes.length, 8);
  assert.equal(stim.flashes.filter((f) => f.longerSide === 'left').length, 4);
  assert.equal(stim.flashes.filter((f) => f.longerSide === 'right').length, 4);

  // Verify 2-Down / 1-Up staircase transitions
  let state = {
    currentExposureMs: 100,
    consecutiveCorrect: 0,
    lastDirection: null as 'up' | 'down' | null,
    reversalsMs: [] as number[],
    historyExposuresMs: [] as number[],
    historyCorrect: [] as boolean[],
  };
  // 1st correct -> stays at 100ms
  state = stepInspectionStaircase(state, true, 20, 16, 250);
  assert.equal(state.currentExposureMs, 100);
  // 2nd consecutive correct -> drops by 20ms to 80ms
  state = stepInspectionStaircase(state, true, 20, 16, 250);
  assert.equal(state.currentExposureMs, 80);
  // 1 incorrect -> jumps up by 20ms to 100ms and records reversal at 80ms
  state = stepInspectionStaircase(state, false, 20, 16, 250);
  assert.equal(state.currentExposureMs, 100);
  assert.deepEqual(state.reversalsMs, [80]);

  // 2 consecutive correct again -> drops back to 80ms and records reversal at 100ms
  state = stepInspectionStaircase(state, true, 20, 16, 250);
  state = stepInspectionStaircase(state, true, 20, 16, 250);
  assert.deepEqual(state.reversalsMs, [80, 100]);
  assert.equal(estimateInspectionThresholdMs(state), 90);

  // Frame quantization at 60Hz (~16.67ms) and 120Hz (~8.33ms)
  assert.equal(quantizeToRefreshFrames(50, 60), 50);
  assert.equal(quantizeToRefreshFrames(10, 60), 17);
  assert.equal(quantizeToRefreshFrames(16, 120), 17);
});

test('Hick Choice RT balances slots and enforces randomized foreperiods [600, 1300]ms', () => {
  const lowTier = generateChoiceRtStimulus(1, 4441);
  assert.equal(lowTier.choiceCount, 2);
  assert.equal(lowTier.bits, 1);

  const midTier = generateChoiceRtStimulus(6, 5557);
  assert.equal(midTier.choiceCount, 4);
  assert.equal(midTier.bits, 2);
  assert.equal(midTier.steps.length, 8);
  for (const s of midTier.steps) {
    assert.ok(s.foreperiodMs >= 600 && s.foreperiodMs <= 1300);
    assert.ok(s.targetSlot >= 0 && s.targetSlot < 4);
  }
});

test('Scoring functions and summarizeSpeedProfile compute pass/fail and latencies accurately', () => {
  const sdmt = generateSpeedItem(0.0, 9001, 'symbol_digit');
  assert.equal(sdmt.stimulus.kind, 'symbol_digit');
  const sdmtPass = scoreSymbolDigit(sdmt.stimulus, 11, 0, 15000, [1100, 1200, 1150]);
  assert.equal(sdmtPass.isCorrect, true);
  assert.equal(sdmtPass.accuracyPct, 100);

  const vm = generateSpeedItem(0.0, 9002, 'visual_matching');
  assert.equal(vm.stimulus.kind, 'visual_matching');
  const vmPass = scoreVisualMatching(
    vm.stimulus,
    Array(12).fill(true),
    Array(12).fill(950)
  );
  assert.equal(vmPass.isCorrect, true);
  const vmFailSlow = scoreVisualMatching(
    vm.stimulus,
    Array(12).fill(true),
    Array(12).fill(2400)
  );
  assert.equal(vmFailSlow.isCorrect, false);

  const it = generateSpeedItem(0.0, 9003, 'inspection_time');
  assert.equal(it.stimulus.kind, 'inspection_time');
  const itPass = scoreInspectionTime(
    it.stimulus,
    {
      currentExposureMs: 50,
      consecutiveCorrect: 1,
      lastDirection: 'down',
      reversalsMs: [66, 50],
      historyExposuresMs: [92, 92, 68, 68, 50, 66, 66, 50],
      historyCorrect: [true, true, true, true, false, true, true, true],
    },
    60
  );
  assert.equal(itPass.isCorrect, true);
  assert.equal(itPass.inspectionThresholdMs, 58);

  const crt = generateSpeedItem(0.0, 9004, 'choice_rt');
  assert.equal(crt.stimulus.kind, 'choice_rt');
  const crtPass = scoreChoiceRt(crt.stimulus, Array(8).fill(true), Array(8).fill(350), 0);
  assert.equal(crtPass.isCorrect, true);
  const crtFalseStarts = scoreChoiceRt(crt.stimulus, Array(8).fill(true), Array(8).fill(300), 2);
  assert.equal(crtFalseStarts.isCorrect, false);

  const mockTrials: SpeedTrialRecord[] = [
    {
      trialNumber: 1,
      item: sdmt,
      response: sdmtPass,
      isCorrect: true,
      responseTimeMs: 15000,
      thetaBefore: 0,
      thetaAfter: 0.4,
      seAfter: 0.85,
      iqBefore: 100,
      iqAfter: 106,
      percentileAfter: 65.5,
    },
    {
      trialNumber: 2,
      item: it,
      response: itPass,
      isCorrect: true,
      responseTimeMs: 12000,
      thetaBefore: 0.4,
      thetaAfter: 0.75,
      seAfter: 0.75,
      iqBefore: 106,
      iqAfter: 111,
      percentileAfter: 77.3,
    },
  ];
  const profile = summarizeSpeedProfile(mockTrials);
  assert.equal(profile.length, 2);
  assert.equal(profile[0].subfactorCode, 'Gs');
  assert.equal(profile[1].subfactorCode, 'Gt');
});
