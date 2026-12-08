import { computeMedian, difficultyToTier, tierToBaseDifficulty } from './psychometrics';
import type {
  ChoiceRtStimulus,
  ChoiceRtStep,
  CodingGlyphId,
  InspectionTimeFlash,
  InspectionTimeStimulus,
  LandoltGlyphSpec,
  SpeedItem,
  SpeedResponseSummary,
  SpeedSubfactor,
  SpeedTaskFilter,
  SpeedTaskType,
  SymbolDigitKeyEntry,
  SymbolDigitStimulus,
  VisualMatchingRow,
  VisualMatchingStimulus,
} from './types';

function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: readonly T[], rng: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// =========================================================================
// 1. Symbol-Digit & Coding Generator (SDMT / WAIS Coding / DSST — Gs)
// =========================================================================

export const ORTHOGONAL_GLYPHS: readonly CodingGlyphId[] = [
  'circle_dot',
  'triangle_up',
  'square_diag',
  'crescent_left',
  'cross_plus',
  'diamond_hollow',
  'chevron_down',
  'bars_parallel',
  'hourglass',
];

const SDMT_TARGET_RATE_PER_90S = [24, 30, 36, 42, 48, 54, 60, 66, 72, 78, 84, 90];

function formsSequentialRun(d0: number, d1: number, d2: number): boolean {
  return (d2 === d1 + 1 && d1 === d0 + 1) || (d2 === d1 - 1 && d1 === d0 - 1);
}

/**
 * Generates a 96-item constrained Symbol-Digit Coding stream:
 * - Random bijection across 9 visually orthogonal geometric glyphs -> digits 1..9
 * - Pseudo-random uniform distribution (10-11 occurrences per glyph)
 * - Strictly no consecutive duplicates (x_t != x_{t-1})
 * - Strictly no 3-step sequential numeric runs (e.g. 1->2->3 or 7->6->5)
 */
export function generateSymbolDigitStimulus(tier: number, seed: number): SymbolDigitStimulus {
  const rng = createRng(seed ^ 0x5d170001);
  const clampedTier = Math.max(0, Math.min(11, tier));

  const shuffledGlyphs = shuffle(ORTHOGONAL_GLYPHS, rng);
  const keyMap: SymbolDigitKeyEntry[] = shuffledGlyphs.map((glyph, idx) => ({
    glyph,
    digit: idx + 1,
  }));

  const digitToGlyph = new Map<number, CodingGlyphId>();
  for (const entry of keyMap) {
    digitToGlyph.set(entry.digit, entry.glyph);
  }

  const streamLength = 96;
  const digits: number[] = [];

  // Build stream from balanced chunks of 1..9 to guarantee uniform symbol distribution
  const totalChunks = Math.ceil(streamLength / 9);
  for (let c = 0; c < totalChunks; c++) {
    const remaining = streamLength - digits.length;
    const chunkSize = Math.min(9, remaining);
    const pool = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng).slice(0, chunkSize);

    // Greedily pick from pool honoring no-duplicate & no-3-run constraints
    const unused = [...pool];
    while (unused.length > 0) {
      const prev1 = digits.length >= 1 ? digits[digits.length - 1] : -99;
      const prev2 = digits.length >= 2 ? digits[digits.length - 2] : -99;

      let chosenIdx = unused.findIndex(
        (d) => d !== prev1 && !(digits.length >= 2 && formsSequentialRun(prev2, prev1, d))
      );

      if (chosenIdx === -1) {
        // Fallback: pick any non-duplicate from unused, or swap with an earlier valid position
        chosenIdx = unused.findIndex((d) => d !== prev1);
        if (chosenIdx === -1) chosenIdx = 0;
        const candidate = unused.splice(chosenIdx, 1)[0];

        // Repair by swapping with an earlier position in the current chunk if needed
        let placed = false;
        const chunkStart = Math.max(0, digits.length - 8);
        for (let k = chunkStart; k < digits.length; k++) {
          const existing = digits[k];
          const okAtEnd =
            existing !== prev1 && !(digits.length >= 2 && formsSequentialRun(prev2, prev1, existing));
          const left1 = k >= 1 ? digits[k - 1] : -99;
          const left2 = k >= 2 ? digits[k - 2] : -99;
          const right1 = k + 1 < digits.length ? digits[k + 1] : -99;
          const right2 = k + 2 < digits.length ? digits[k + 2] : -99;

          const okAtK =
            candidate !== left1 &&
            candidate !== right1 &&
            !(k >= 2 && formsSequentialRun(left2, left1, candidate)) &&
            !(k >= 1 && k + 1 < digits.length && formsSequentialRun(left1, candidate, right1)) &&
            !(k + 2 < digits.length && formsSequentialRun(candidate, right1, right2));

          if (okAtEnd && okAtK) {
            digits[k] = candidate;
            digits.push(existing);
            placed = true;
            break;
          }
        }
        if (!placed) {
          // Pick any valid digit from 1..9 outside pool if cornered at end of chunk
          const rescue = [1, 2, 3, 4, 5, 6, 7, 8, 9].find(
            (d) => d !== prev1 && !(digits.length >= 2 && formsSequentialRun(prev2, prev1, d))
          );
          digits.push(rescue ?? candidate);
        }
      } else {
        const chosen = unused.splice(chosenIdx, 1)[0];
        digits.push(chosen);
      }
    }
  }

  const stream: CodingGlyphId[] = digits.map((d) => digitToGlyph.get(d)!);
  const windowSec = 15;
  const targetRatePer90s = SDMT_TARGET_RATE_PER_90S[clampedTier];
  const targetCorrectCount = Math.max(3, Math.round((targetRatePer90s * windowSec) / 90));

  return {
    kind: 'symbol_digit',
    keyMap,
    stream,
    expectedDigits: digits,
    windowSec,
    targetCorrectCount,
    targetRatePer90s,
  };
}

// =========================================================================
// 2. Visual Matching & Cancellation (Landolt-C Feature Matrix — Gs)
// =========================================================================

const LANDOLT_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315] as const;
const LANDOLT_WEIGHTS = ['thin', 'thick'] as const;
const LANDOLT_MARKS = ['none', 'dot', 'tick'] as const;
const LANDOLT_DOUBLES = [false, true] as const;

export function serializeLandolt(spec: LandoltGlyphSpec): string {
  return `${spec.gapAngleDeg}|${spec.ringWeight}|${spec.innerMark}|${spec.doubleRing ? '1' : '0'}`;
}

export function countSharedLandoltFeatures(a: LandoltGlyphSpec, b: LandoltGlyphSpec): number {
  let shared = 0;
  if (a.gapAngleDeg === b.gapAngleDeg) shared++;
  if (a.ringWeight === b.ringWeight) shared++;
  if (a.innerMark === b.innerMark) shared++;
  if (a.doubleRing === b.doubleRing) shared++;
  return shared;
}

const ALL_LANDOLT_SPECS: LandoltGlyphSpec[] = (() => {
  const list: LandoltGlyphSpec[] = [];
  for (const gapAngleDeg of LANDOLT_ANGLES) {
    for (const ringWeight of LANDOLT_WEIGHTS) {
      for (const innerMark of LANDOLT_MARKS) {
        for (const doubleRing of LANDOLT_DOUBLES) {
          list.push({ gapAngleDeg, ringWeight, innerMark, doubleRing });
        }
      }
    }
  }
  return list;
})();

const VISUAL_MATCHING_TARGET_MS = [
  2700, 2350, 2050, 1780, 1550, 1350, 1180, 1030, 900, 790, 700, 620,
];

/**
 * Generates 12 Landolt-C visual matching rows:
 * - Exact P(target) = 0.50 (6 target-present, 6 target-absent)
 * - Distractors sampled without replacement from target's visual neighborhood
 *   sharing strictly 1 to 2 visual features for constant visual search slope
 */
export function generateVisualMatchingStimulus(
  tier: number,
  seed: number
): VisualMatchingStimulus {
  const rng = createRng(seed ^ 0x4c414e44);
  const clampedTier = Math.max(0, Math.min(11, tier));
  const rowCount = 12;
  const distractorCount = clampedTier >= 8 ? 5 : 4;
  const targetMedianMs = VISUAL_MATCHING_TARGET_MS[clampedTier];

  // Exact 50% presence schedule
  const presenceFlags = shuffle(
    [true, true, true, true, true, true, false, false, false, false, false, false],
    rng
  );

  const rows: VisualMatchingRow[] = [];

  for (let r = 0; r < rowCount; r++) {
    const target = ALL_LANDOLT_SPECS[Math.floor(rng() * ALL_LANDOLT_SPECS.length)];
    const targetKey = serializeLandolt(target);

    // Visual neighborhood: share 1 or 2 features with target, never identical
    const neighborhood = ALL_LANDOLT_SPECS.filter((cand) => {
      if (serializeLandolt(cand) === targetKey) return false;
      const shared = countSharedLandoltFeatures(target, cand);
      return shared >= 1 && shared <= 2;
    });

    // Prefer 2-shared-feature lures on upper tiers while strictly staying in [1, 2]
    const weightedPool =
      clampedTier >= 6
        ? shuffle(
            neighborhood.filter((c) => countSharedLandoltFeatures(target, c) === 2),
            rng
          ).concat(
            shuffle(
              neighborhood.filter((c) => countSharedLandoltFeatures(target, c) === 1),
              rng
            )
          )
        : shuffle(neighborhood, rng);

    const isTargetPresent = presenceFlags[r];
    const neededDistractors = isTargetPresent ? distractorCount - 1 : distractorCount;
    const chosenDistractors = weightedPool.slice(0, neededDistractors);

    let candidates: LandoltGlyphSpec[];
    let matchIndex = -1;

    if (isTargetPresent) {
      matchIndex = Math.floor(rng() * distractorCount);
      candidates = [...chosenDistractors];
      candidates.splice(matchIndex, 0, target);
    } else {
      candidates = chosenDistractors;
    }

    rows.push({
      target,
      candidates,
      isTargetPresent,
      matchIndex,
    });
  }

  return {
    kind: 'visual_matching',
    rowCount,
    distractorCount,
    rows,
    targetMedianMs,
  };
}

// =========================================================================
// 3. Inspection Time (Backward-Masked Pi-Figure + 2-Down/1-Up PEST — Gt)
// =========================================================================

const INSPECTION_TARGET_THRESHOLD_MS = [155, 132, 112, 96, 82, 68, 56, 46, 38, 32, 26, 20];

export function quantizeToRefreshFrames(durationMs: number, refreshHz = 60): number {
  const hz = Number.isFinite(refreshHz) && refreshHz >= 24 && refreshHz <= 360 ? refreshHz : 60;
  const frameMs = 1000 / hz;
  const frames = Math.max(1, Math.round(durationMs / frameMs));
  return Math.round(frames * frameMs);
}

export interface InspectionStaircaseState {
  currentExposureMs: number;
  consecutiveCorrect: number;
  lastDirection: 'up' | 'down' | null;
  reversalsMs: number[];
  historyExposuresMs: number[];
  historyCorrect: boolean[];
}

/**
 * Pure 2-Down / 1-Up adaptive psychophysical staircase step (converges to 70.7%–75% threshold):
 * - 2 consecutive correct answers -> decrease exposure duration by stepMs
 * - 1 incorrect answer -> increase exposure duration by stepMs
 */
export function stepInspectionStaircase(
  state: InspectionStaircaseState,
  wasCorrect: boolean,
  stepMs: number,
  minExposureMs: number,
  maxExposureMs: number
): InspectionStaircaseState {
  const historyExposuresMs = [...state.historyExposuresMs, state.currentExposureMs];
  const historyCorrect = [...state.historyCorrect, wasCorrect];
  const reversalsMs = [...state.reversalsMs];

  let nextExposureMs = state.currentExposureMs;
  let consecutiveCorrect = state.consecutiveCorrect;
  let lastDirection = state.lastDirection;

  if (wasCorrect) {
    consecutiveCorrect += 1;
    if (consecutiveCorrect >= 2) {
      consecutiveCorrect = 0;
      if (lastDirection === 'up') {
        reversalsMs.push(state.currentExposureMs);
      }
      lastDirection = 'down';
      nextExposureMs = Math.max(minExposureMs, state.currentExposureMs - stepMs);
    }
  } else {
    consecutiveCorrect = 0;
    if (lastDirection === 'down') {
      reversalsMs.push(state.currentExposureMs);
    }
    lastDirection = 'up';
    nextExposureMs = Math.min(maxExposureMs, state.currentExposureMs + stepMs);
  }

  return {
    currentExposureMs: nextExposureMs,
    consecutiveCorrect,
    lastDirection,
    reversalsMs,
    historyExposuresMs,
    historyCorrect,
  };
}

/**
 * Estimates 75% discrimination threshold (ms) from completed staircase exposures and reversals.
 */
export function estimateInspectionThresholdMs(state: InspectionStaircaseState): number {
  if (state.reversalsMs.length >= 2) {
    const tail = state.reversalsMs.slice(-4);
    const mean = tail.reduce((s, v) => s + v, 0) / tail.length;
    return Math.round(mean);
  }
  if (state.historyExposuresMs.length === 0) return state.currentExposureMs;
  const tail = state.historyExposuresMs.slice(-4);
  const meanTail = tail.reduce((s, v) => s + v, 0) / tail.length;
  const acc =
    state.historyCorrect.filter(Boolean).length / Math.max(1, state.historyCorrect.length);
  // If user got 100% right and kept descending, credit their final achieved exposure
  if (acc >= 0.875) {
    return Math.round(Math.min(meanTail, state.currentExposureMs + 8));
  }
  // If user missed majority, bias upward toward higher exposure
  if (acc < 0.625) {
    return Math.round(Math.max(meanTail, state.currentExposureMs));
  }
  return Math.round(meanTail);
}

export function generateInspectionTimeStimulus(
  tier: number,
  seed: number
): InspectionTimeStimulus {
  const rng = createRng(seed ^ 0x50494954);
  const clampedTier = Math.max(0, Math.min(11, tier));
  const targetThresholdMs = INSPECTION_TARGET_THRESHOLD_MS[clampedTier];
  const flashCount = 8;

  // Start ~1.5 steps above target threshold so 2-Down/1-Up can descend cleanly into target
  const stepMs = clampedTier >= 8 ? 16 : 24;
  const initialExposureMs = Math.min(220, Math.max(33, targetThresholdMs + stepMs));
  const sides = shuffle<'left' | 'right'>(
    ['left', 'left', 'left', 'left', 'right', 'right', 'right', 'right'],
    rng
  );

  const flashes: InspectionTimeFlash[] = sides.map((longerSide, index) => ({
    index,
    longerSide,
  }));

  return {
    kind: 'inspection_time',
    flashCount,
    initialExposureMs,
    stepMs,
    minExposureMs: 16,
    maxExposureMs: 250,
    fixationMs: 500,
    maskMs: 350,
    legRatio: 0.62, // 38% shorter leg difference (within 30-50%)
    targetThresholdMs,
    flashes,
  };
}

// =========================================================================
// 4. Choice Reaction Time (PEBL 4-Choice Hick Paradigm — Gt)
// =========================================================================

const CHOICE_RT_TARGET_MS = [760, 680, 610, 560, 505, 455, 410, 372, 338, 308, 282, 258];

export function generateChoiceRtStimulus(tier: number, seed: number): ChoiceRtStimulus {
  const rng = createRng(seed ^ 0x4849434b);
  const clampedTier = Math.max(0, Math.min(11, tier));
  const choiceCount: 2 | 4 = clampedTier <= 2 ? 2 : 4;
  const bits = choiceCount === 2 ? 1 : 2;
  const stepCount = 8;
  const targetMedianRtMs = CHOICE_RT_TARGET_MS[clampedTier];

  // Balanced slot occurrences across all choices
  const rawSlots =
    choiceCount === 2
      ? [0, 0, 0, 0, 1, 1, 1, 1]
      : [0, 0, 1, 1, 2, 2, 3, 3];
  const slots = shuffle(rawSlots, rng);

  // Prevent 3 identical target slots in a row
  for (let i = 2; i < slots.length; i++) {
    if (slots[i] === slots[i - 1] && slots[i] === slots[i - 2]) {
      const swapIdx = slots.findIndex((v, idx) => idx > i && v !== slots[i]);
      if (swapIdx !== -1) {
        [slots[i], slots[swapIdx]] = [slots[swapIdx], slots[i]];
      }
    }
  }

  const steps: ChoiceRtStep[] = slots.map((targetSlot, index) => ({
    index,
    targetSlot,
    foreperiodMs: Math.round(600 + rng() * 700), // [600, 1300]ms
  }));

  return {
    kind: 'choice_rt',
    choiceCount,
    bits,
    stepCount,
    targetMedianRtMs,
    steps,
  };
}

// =========================================================================
// Scoring Functions
// =========================================================================

export function scoreSymbolDigit(
  stimulus: SymbolDigitStimulus,
  correctSubCount: number,
  errorCount: number,
  elapsedWindowMs: number,
  latenciesMs: number[]
): SpeedResponseSummary {
  const completedCount = correctSubCount + errorCount;
  const accuracyPct =
    completedCount > 0 ? Math.round((correctSubCount / completedCount) * 100) : 0;
  const effectiveSec = Math.max(3, elapsedWindowMs / 1000);
  const projectedPer90s = Math.round((correctSubCount / effectiveSec) * 90);
  const medianLatencyMs =
    latenciesMs.length > 0
      ? computeMedian(latenciesMs)
      : correctSubCount > 0
        ? Math.round(elapsedWindowMs / correctSubCount)
        : Math.round(elapsedWindowMs);

  const isCorrect =
    correctSubCount >= stimulus.targetCorrectCount && accuracyPct >= 85;

  return {
    isCorrect,
    accuracyPct,
    primaryMetricValue: projectedPer90s,
    primaryMetricLabel: `${projectedPer90s} / 90s`,
    medianLatencyMs,
    completedCount,
    correctSubCount,
    errorCount,
    expectedLabel: `≥${stimulus.targetCorrectCount} correct in ${stimulus.windowSec}s (${stimulus.targetRatePer90s}/90s) at ≥85% acc`,
    observedLabel: `${correctSubCount}/${completedCount} correct (${accuracyPct}%) · ${projectedPer90s}/90s rate`,
    detailNote: isCorrect
      ? `Cleared Gs throughput benchmark (${projectedPer90s}/90s projected SDMT rate, median ${medianLatencyMs} ms/item).`
      : `Below tier benchmark (${correctSubCount}/${stimulus.targetCorrectCount} needed in ${stimulus.windowSec}s, ${accuracyPct}% accuracy).`,
  };
}

export function scoreVisualMatching(
  stimulus: VisualMatchingStimulus,
  rowCorrectFlags: boolean[],
  rowLatenciesMs: number[]
): SpeedResponseSummary {
  const completedCount = rowCorrectFlags.length;
  const correctSubCount = rowCorrectFlags.filter(Boolean).length;
  const errorCount = completedCount - correctSubCount;
  const accuracyPct =
    completedCount > 0 ? Math.round((correctSubCount / completedCount) * 100) : 0;
  const medianLatencyMs = computeMedian(rowLatenciesMs);

  const isCorrect =
    completedCount === stimulus.rowCount &&
    accuracyPct >= 83 &&
    medianLatencyMs <= stimulus.targetMedianMs;

  return {
    isCorrect,
    accuracyPct,
    primaryMetricValue: medianLatencyMs,
    primaryMetricLabel: `${medianLatencyMs} ms/row`,
    medianLatencyMs,
    completedCount,
    correctSubCount,
    errorCount,
    expectedLabel: `≥83% acc (10/${stimulus.rowCount}) & median ≤${stimulus.targetMedianMs} ms/row`,
    observedLabel: `${correctSubCount}/${completedCount} (${accuracyPct}%) · median ${medianLatencyMs} ms/row`,
    detailNote: isCorrect
      ? `Accurate visual scanning at ${medianLatencyMs} ms/row across ${stimulus.distractorCount}-item Landolt sets.`
      : accuracyPct < 83
        ? `Accuracy ${accuracyPct}% fell below the 83% visual matching floor.`
        : `Median scan latency (${medianLatencyMs} ms) exceeded tier ceiling (${stimulus.targetMedianMs} ms).`,
  };
}

export function scoreInspectionTime(
  stimulus: InspectionTimeStimulus,
  finalState: InspectionStaircaseState,
  measuredRefreshHz?: number
): SpeedResponseSummary {
  const completedCount = finalState.historyCorrect.length;
  const correctSubCount = finalState.historyCorrect.filter(Boolean).length;
  const errorCount = completedCount - correctSubCount;
  const accuracyPct =
    completedCount > 0 ? Math.round((correctSubCount / completedCount) * 100) : 0;
  const thresholdMs = estimateInspectionThresholdMs(finalState);

  const isCorrect =
    completedCount >= stimulus.flashCount &&
    thresholdMs <= stimulus.targetThresholdMs &&
    accuracyPct >= 62;

  return {
    isCorrect,
    accuracyPct,
    primaryMetricValue: thresholdMs,
    primaryMetricLabel: `t₇₅ = ${thresholdMs} ms`,
    medianLatencyMs: thresholdMs,
    completedCount,
    correctSubCount,
    errorCount,
    inspectionThresholdMs: thresholdMs,
    measuredRefreshHz,
    expectedLabel: `Threshold t₇₅ ≤ ${stimulus.targetThresholdMs} ms (≥62% acc)`,
    observedLabel: `t₇₅ = ${thresholdMs} ms · ${correctSubCount}/${completedCount} (${accuracyPct}%)`,
    detailNote: isCorrect
      ? `Backward-masked Π-figure threshold estimated at ${thresholdMs} ms (${finalState.reversalsMs.length} staircase reversals).`
      : `Estimated threshold ${thresholdMs} ms exceeded tier target (≤${stimulus.targetThresholdMs} ms).`,
  };
}

export function scoreChoiceRt(
  stimulus: ChoiceRtStimulus,
  correctFlags: boolean[],
  validRtsMs: number[],
  falseStarts: number
): SpeedResponseSummary {
  const completedCount = correctFlags.length;
  const correctSubCount = correctFlags.filter(Boolean).length;
  const errorCount = completedCount - correctSubCount + falseStarts;
  const accuracyPct =
    completedCount > 0 ? Math.round((correctSubCount / completedCount) * 100) : 0;
  const medianLatencyMs =
    validRtsMs.length > 0 ? computeMedian(validRtsMs) : 1200;

  const isCorrect =
    completedCount >= stimulus.stepCount &&
    accuracyPct >= 85 &&
    falseStarts <= 1 &&
    medianLatencyMs <= stimulus.targetMedianRtMs;

  return {
    isCorrect,
    accuracyPct,
    primaryMetricValue: medianLatencyMs,
    primaryMetricLabel: `${medianLatencyMs} ms`,
    medianLatencyMs,
    completedCount,
    correctSubCount,
    errorCount,
    expectedLabel: `Median ≤${stimulus.targetMedianRtMs} ms (${stimulus.choiceCount}-choice, ${stimulus.bits} bit${stimulus.bits > 1 ? 's' : ''}) at ≥85% acc`,
    observedLabel: `Median ${medianLatencyMs} ms · ${correctSubCount}/${completedCount} (${accuracyPct}%)${falseStarts > 0 ? ` · ${falseStarts} premature` : ''}`,
    detailNote: isCorrect
      ? `Fast ${stimulus.choiceCount}-choice Hick decision latency (${medianLatencyMs} ms median, ${accuracyPct}% accurate).`
      : falseStarts > 1
        ? `${falseStarts} premature anticipations (<120 ms) invalidated latency benchmark.`
        : `Median RT ${medianLatencyMs} ms (${accuracyPct}% acc) missed tier target (≤${stimulus.targetMedianRtMs} ms).`,
  };
}

// =========================================================================
// Unified Adaptive Speed Item Generator & Task Scheduler
// =========================================================================

const BALANCED_SPEED_CYCLE: SpeedTaskType[] = [
  'symbol_digit',
  'visual_matching',
  'inspection_time',
  'choice_rt',
];

export function selectSpeedTaskForTrial(
  trialIndex: number,
  filter: SpeedTaskFilter,
  seedBase: number
): SpeedTaskType {
  if (filter !== 'all') return filter;
  const offset = Math.abs(seedBase) % BALANCED_SPEED_CYCLE.length;
  return BALANCED_SPEED_CYCLE[(trialIndex + offset) % BALANCED_SPEED_CYCLE.length];
}

export function generateSpeedItem(
  targetDifficulty: number,
  seed: number,
  taskType?: SpeedTaskType
): SpeedItem {
  const tier = difficultyToTier(targetDifficulty);
  const baseB = tierToBaseDifficulty(tier);
  const rng = createRng(seed ^ 0x99ab1234);
  const jitter = Number(((rng() - 0.5) * 0.14).toFixed(2));
  const difficulty = Number(Math.max(-2.6, Math.min(3.0, baseB + jitter)).toFixed(2));
  const discrimination = Number((1.22 + tier * 0.045).toFixed(2));

  const chosenType: SpeedTaskType =
    taskType ?? BALANCED_SPEED_CYCLE[Math.floor(rng() * BALANCED_SPEED_CYCLE.length)];

  if (chosenType === 'symbol_digit') {
    const stimulus = generateSymbolDigitStimulus(tier, seed);
    return {
      id: `gs-sdmt-${tier}-${seed.toString(36)}`,
      seed,
      tier,
      difficulty,
      discrimination,
      guessing: 0.05,
      taskType: 'symbol_digit',
      subfactor: 'Gs',
      prompt: `Match each geometric glyph to its paired digit (1–9) as rapidly and accurately as possible for ${stimulus.windowSec} seconds.`,
      specificationSummary: [
        `9 visually orthogonal geometric glyphs paired via dynamic random bijection to digits 1–9.`,
        `Constrained 96-trial stream: uniform symbol distribution, zero consecutive duplicates, zero 3-step sequential numeric runs.`,
        `Tier ${tier} benchmark: ≥${stimulus.targetCorrectCount} correct in ${stimulus.windowSec}s (${stimulus.targetRatePer90s}/90s equivalent) at ≥85% accuracy.`,
      ],
      stimulus,
    };
  }

  if (chosenType === 'visual_matching') {
    const stimulus = generateVisualMatchingStimulus(tier, seed);
    return {
      id: `gs-match-${tier}-${seed.toString(36)}`,
      seed,
      tier,
      difficulty,
      discrimination,
      guessing: 0.08,
      taskType: 'visual_matching',
      subfactor: 'Gs',
      prompt: `Scan ${stimulus.rowCount} rows of Landolt rings (${stimulus.distractorCount} candidates per row) and decide if the exact target glyph is Present or Absent.`,
      specificationSummary: [
        `Exact P(target) = 0.50 (${stimulus.rowCount / 2} present, ${stimulus.rowCount / 2} absent) across ${stimulus.rowCount} visual search rows.`,
        `Neighborhood distractors sampled without replacement sharing strictly 1–2 visual features (gap orientation, weight, inner mark, double ring).`,
        `Tier ${tier} benchmark: ≥83% accuracy (10/${stimulus.rowCount}) with median scan speed ≤${stimulus.targetMedianMs} ms/row.`,
      ],
      stimulus,
    };
  }

  if (chosenType === 'inspection_time') {
    const stimulus = generateInspectionTimeStimulus(tier, seed);
    return {
      id: `gt-it-${tier}-${seed.toString(36)}`,
      seed,
      tier,
      difficulty,
      discrimination,
      guessing: 0.12,
      taskType: 'inspection_time',
      subfactor: 'Gt',
      prompt: `Identify which leg of the briefly flashed Π-figure is longer after the backward mask clears iconic memory (${stimulus.flashCount} staircase flashes).`,
      specificationSummary: [
        `500 ms fixation → frame-locked Π-figure flash (starts at ${stimulus.initialExposureMs} ms, 38% leg disparity) → 350 ms heavy backward mask.`,
        `2-Down / 1-Up adaptive PEST staircase (Δ = ${stimulus.stepMs} ms) converging toward 75% discrimination threshold independent of motor RT.`,
        `Tier ${tier} benchmark: estimated inspection threshold t₇₅ ≤ ${stimulus.targetThresholdMs} ms.`,
      ],
      stimulus,
    };
  }

  const stimulus = generateChoiceRtStimulus(tier, seed);
  return {
    id: `gt-crt-${tier}-${seed.toString(36)}`,
    seed,
    tier,
    difficulty,
    discrimination,
    guessing: 0.06,
    taskType: 'choice_rt',
    subfactor: 'Gt',
    prompt: `Press the matching key immediately when a target box illuminates (${stimulus.choiceCount}-choice Hick paradigm, ${stimulus.stepCount} flashes).`,
    specificationSummary: [
      `${stimulus.choiceCount}-alternative forced choice (${stimulus.bits} bit${stimulus.bits > 1 ? 's' : ''} of stimulus entropy) with randomized 600–1300 ms foreperiods.`,
      `High-resolution performance.now() latency measurement rejecting premature <120 ms anticipations.`,
      `Tier ${tier} benchmark: median reaction time ≤${stimulus.targetMedianRtMs} ms at ≥85% accuracy.`,
    ],
    stimulus,
  };
}

export function getSpeedSubfactor(taskType: SpeedTaskType): SpeedSubfactor {
  return taskType === 'symbol_digit' || taskType === 'visual_matching' ? 'Gs' : 'Gt';
}
