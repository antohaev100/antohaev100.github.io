import { difficultyToTier, tierToBaseDifficulty } from './psychometrics';
import type {
  AlgebraWordStimulus,
  BalanceScalePremise,
  FigureWeightsStimulus,
  NumberSeriesStimulus,
  QuantItem,
  QuantTaskFilter,
  QuantTaskType,
  WeightPanItem,
  WeightTokenColor,
  WeightTokenDef,
  WeightTokenShape,
} from './types';

// Deterministic Mulberry32 PRNG
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function shuffle<T>(rng: () => number, arr: readonly T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const QUANT_TASKS_ORDER: QuantTaskType[] = [
  'number_series',
  'figure_weights',
  'algebra_word',
];

export function selectQuantTaskForTrial(
  trialIndex: number,
  filter: QuantTaskFilter,
  sessionSeed: number
): QuantTaskType {
  if (filter !== 'all') return filter;
  const rng = createRng(sessionSeed ^ 0x51a7c3d9);
  const perm = shuffle(rng, QUANT_TASKS_ORDER);
  return perm[trialIndex % perm.length];
}

// =========================================================================
// Shared Numeric Option Builder (Key + 5 Bug-Model Distractors)
// =========================================================================

interface BugCandidate {
  value: number;
  bugLabel: string;
}

function buildNumericOptions(
  rng: () => number,
  answer: number,
  candidates: BugCandidate[],
  allowNegative = false
): { options: number[]; correctIndex: number; distractorTypes: string[] } {
  const seen = new Set<number>([answer]);
  const chosen: BugCandidate[] = [];

  for (const cand of candidates) {
    const val = Math.round(cand.value);
    if (!Number.isFinite(val)) continue;
    if (!allowNegative && val <= 0) continue;
    if (seen.has(val)) continue;
    seen.add(val);
    chosen.push({ value: val, bugLabel: cand.bugLabel });
    if (chosen.length >= 5) break;
  }

  // Fallback near-miss perturbations if bug candidates collided
  const stepBase = Math.max(1, Math.round(Math.abs(answer) * 0.08));
  const offsets = shuffle(rng, [
    1,
    -1,
    2,
    -2,
    3,
    -3,
    stepBase,
    -stepBase,
    stepBase * 2,
    -stepBase * 2,
    5,
    -5,
    10,
    -10,
  ]);
  for (const off of offsets) {
    if (chosen.length >= 5) break;
    const val = answer + off;
    if (!allowNegative && val <= 0) continue;
    if (seen.has(val)) continue;
    seen.add(val);
    chosen.push({ value: val, bugLabel: 'Near-Miss Calculation Slip' });
  }

  let pad = 1;
  while (chosen.length < 5) {
    const val = answer + pad;
    if (!seen.has(val)) {
      seen.add(val);
      chosen.push({ value: val, bugLabel: 'Arithmetic Offset Lure' });
    }
    pad++;
  }

  const combined = shuffle(rng, [
    { value: answer, bugLabel: 'Correct Solution', isCorrect: true },
    ...chosen.slice(0, 5).map((c) => ({ ...c, isCorrect: false })),
  ]);

  const correctIndex = combined.findIndex((c) => c.isCorrect);
  return {
    options: combined.map((c) => c.value),
    correctIndex,
    distractorTypes: combined.map((c) => c.bugLabel),
  };
}

// =========================================================================
// PIPELINE 1: Number Series & Numerical Sequences (RG)
// =========================================================================

function hasConstantFirstDifference(seq: number[]): boolean {
  if (seq.length < 3) return true;
  const d = seq[1] - seq[0];
  for (let i = 2; i < seq.length; i++) {
    if (seq[i] - seq[i - 1] !== d) return false;
  }
  return true;
}

function generateNumberSeriesItem(
  tier: number,
  seed: number,
  targetDifficulty: number
): QuantItem {
  const rng = createRng(seed ^ 0x1a2b3c4d);
  let sequence: number[] = [];
  let answer = 0;
  let patternFamily: NumberSeriesStimulus['patternFamily'] = 'linear';
  let operationCount = 1;
  let interleavingDepth = 1;
  let radicalsSummary = '';
  let derivationSummary: string[] = [];
  let bugs: BugCandidate[] = [];

  if (tier <= 1) {
    // Tier 0–1: Single-rule linear arithmetic s_{i+1} = s_i + d
    patternFamily = 'linear';
    operationCount = 1;
    interleavingDepth = 1;
    const step = tier === 0 ? randInt(rng, 2, 7) : randInt(rng, 6, 13);
    const dir = tier === 1 && rng() < 0.35 ? -1 : 1;
    const d = step * dir;
    const start = dir > 0 ? randInt(rng, 3, 18) : randInt(rng, 58, 86);
    sequence = Array.from({ length: 5 }, (_, i) => start + i * d);
    answer = start + 5 * d;
    radicalsSummary = `1 operation · Single stream · Constant step (${d > 0 ? `+${d}` : d})`;
    derivationSummary = [
      `Compute consecutive differences: every step changes by ${d > 0 ? `+${d}` : d}.`,
      `Apply rule to last term: ${sequence[4]} ${d > 0 ? `+ ${d}` : `− ${Math.abs(d)}`} = ${answer}.`,
    ];
    bugs = [
      { value: sequence[4] + d + (dir > 0 ? 1 : -1), bugLabel: 'Off-By-One Step Slip' },
      { value: sequence[4] + d * 2, bugLabel: 'Double-Step Extrapolation' },
      { value: sequence[4] + (d > 0 ? d - 2 : d + 2), bugLabel: 'Constant-Step Underestimate' },
      { value: sequence[4] - d, bugLabel: 'Sign-Reversal Bug' },
      { value: sequence[4] + Math.abs(d) + 3, bugLabel: 'Carry / Addition Slip' },
    ];
  } else if (tier === 2) {
    // Tier 2: Single-rule linear affine s_{i+1} = 2*s_i + c
    patternFamily = 'linear';
    operationCount = 2;
    interleavingDepth = 1;
    const c = pick(rng, [-3, -2, -1, 1, 2, 3, 4]);
    const start = randInt(rng, 3, 7);
    sequence = [start];
    for (let i = 1; i < 5; i++) {
      sequence.push(sequence[i - 1] * 2 + c);
    }
    answer = sequence[4] * 2 + c;
    const cStr = c >= 0 ? `+ ${c}` : `− ${Math.abs(c)}`;
    radicalsSummary = `2 operations (×2, ${cStr}) · Single stream`;
    derivationSummary = [
      `Each term doubles the previous value and applies ${cStr}: s_{i+1} = 2·s_i ${cStr}.`,
      `Apply to ${sequence[4]}: 2 × ${sequence[4]} ${cStr} = ${answer}.`,
    ];
    bugs = [
      { value: sequence[4] * 2, bugLabel: 'Dropped Constant Offset Bug' },
      { value: sequence[4] * 2 - c, bugLabel: 'Sign-Reversal Offset Bug' },
      { value: sequence[4] + (sequence[4] - sequence[3]), bugLabel: 'Constant-Step Truncation' },
      { value: (sequence[4] + c) * 2, bugLabel: 'Order-of-Operations Swap' },
      { value: sequence[4] * 2 + c + 2, bugLabel: 'Carry / Mental-Math Slip' },
    ];
  } else if (tier === 3 || tier === 4) {
    // Tier 3–4: Second-order arithmetic differences OR alternating 2-operation single stream
    if (rng() < 0.55) {
      patternFamily = 'second_order_diff';
      operationCount = 2;
      interleavingDepth = 1;
      const start = randInt(rng, 4, 19);
      const d0 = randInt(rng, 2, 6);
      const dd = tier === 3 ? randInt(rng, 2, 4) : randInt(rng, 3, 6);
      sequence = [start];
      for (let i = 0; i < 5; i++) {
        sequence.push(sequence[i] + d0 + i * dd);
      }
      const nextDiff = d0 + 5 * dd;
      answer = sequence[5] + nextDiff;
      const diffs = sequence.slice(1).map((v, i) => v - sequence[i]);
      radicalsSummary = `2nd-order differences (+${dd} acceleration) · 6 terms`;
      derivationSummary = [
        `First differences are ${diffs.map((x) => `+${x}`).join(', ')}.`,
        `Second difference is constant (+${dd}), so the next step is +${nextDiff}.`,
        `Target term: ${sequence[5]} + ${nextDiff} = ${answer}.`,
      ];
      bugs = [
        { value: sequence[5] + diffs[diffs.length - 1], bugLabel: 'Constant-Step Truncation' },
        { value: sequence[5] + nextDiff + dd, bugLabel: 'Off-By-One Index Acceleration' },
        { value: sequence[5] + nextDiff - 1, bugLabel: 'Carry / Addition Slip' },
        { value: sequence[5] + diffs[diffs.length - 1] + 1, bugLabel: 'Linear Drift Bug' },
        { value: sequence[5] + nextDiff + 2, bugLabel: 'Near-Miss Carry Slip' },
      ];
    } else {
      patternFamily = 'alternating_ops';
      operationCount = 2;
      interleavingDepth = 1;
      const addVal = randInt(rng, 3, 8);
      const subOrMul = tier === 4 ? 'mul' : 'sub';
      const secondParam = subOrMul === 'mul' ? 2 : randInt(rng, 2, Math.max(2, addVal - 1));
      const start = randInt(rng, 4, 12);
      sequence = [start];
      for (let i = 0; i < 5; i++) {
        const prev = sequence[i];
        if (i % 2 === 0) {
          sequence.push(prev + addVal);
        } else {
          sequence.push(subOrMul === 'mul' ? prev * 2 : prev - secondParam);
        }
      }
      // Index 5 -> 6 applies odd step (i = 5 -> second op)
      answer = subOrMul === 'mul' ? sequence[5] * 2 : sequence[5] - secondParam;
      const op2Label = subOrMul === 'mul' ? '×2' : `−${secondParam}`;
      radicalsSummary = `2 alternating operators (+${addVal}, ${op2Label}) · Period 2`;
      derivationSummary = [
        `Consecutive transitions alternate strictly between +${addVal} and ${op2Label}.`,
        `The previous step applied +${addVal}, so the target step applies ${op2Label}.`,
        `Result: ${sequence[5]} ${op2Label} = ${answer}.`,
      ];
      bugs = [
        { value: sequence[5] + addVal, bugLabel: 'Rule-Swap Bug (Applied Rule 1)' },
        {
          value: subOrMul === 'mul' ? sequence[5] + 2 : sequence[5] + secondParam,
          bugLabel: 'Operator Confusion (+/× or Sign)',
        },
        {
          value: subOrMul === 'mul' ? (sequence[5] + addVal) * 2 : sequence[5] - secondParam + addVal,
          bugLabel: 'Chained Two-Step Overshoot',
        },
        {
          value: sequence[5] + (sequence[5] - sequence[4]),
          bugLabel: 'Constant-Step Truncation',
        },
        { value: answer + (subOrMul === 'mul' ? -2 : 2), bugLabel: 'Parity / Mental-Math Slip' },
      ];
    }
  } else if (tier === 5) {
    // Tier 5 (50th percentile baseline): Power polynomial s_i = (i + m)^2 + c OR alternating (+p, ×2)
    if (rng() < 0.55) {
      patternFamily = 'power_polynomial';
      operationCount = 2;
      interleavingDepth = 1;
      const offsetIdx = randInt(rng, 2, 5);
      const c = pick(rng, [-3, -2, -1, 1, 2, 3, 5]);
      sequence = Array.from({ length: 6 }, (_, i) => (i + offsetIdx) ** 2 + c);
      answer = (6 + offsetIdx) ** 2 + c;
      const cStr = c >= 0 ? `+ ${c}` : `− ${Math.abs(c)}`;
      radicalsSummary = `Quadratic power rule n² ${cStr} · Single stream`;
      derivationSummary = [
        `Compare each term to consecutive squares starting at ${offsetIdx}²: s_n = (n + ${offsetIdx})² ${cStr}.`,
        `The next base is ${6 + offsetIdx}, giving ${6 + offsetIdx}² ${cStr} = ${(6 + offsetIdx) ** 2} ${cStr} = ${answer}.`,
      ];
      const prevDiff = sequence[5] - sequence[4];
      bugs = [
        { value: (6 + offsetIdx) ** 2, bugLabel: 'Dropped Constant Offset Bug' },
        { value: sequence[5] + prevDiff, bugLabel: 'Constant-Step Truncation' },
        { value: (6 + offsetIdx) ** 2 - c, bugLabel: 'Sign-Reversal Offset Bug' },
        { value: (7 + offsetIdx) ** 2 + c, bugLabel: 'Off-By-One Index Error' },
        { value: answer - 2, bugLabel: 'Mental Squaring Slip' },
      ];
    } else {
      patternFamily = 'alternating_ops';
      operationCount = 2;
      interleavingDepth = 1;
      const p = randInt(rng, 2, 6);
      const start = randInt(rng, 2, 6);
      sequence = [start];
      for (let i = 0; i < 5; i++) {
        sequence.push(i % 2 === 0 ? sequence[i] * 2 : sequence[i] + p);
      }
      answer = sequence[5] + p;
      radicalsSummary = `2 alternating operators (×2, +${p}) · Two-digit carrying`;
      derivationSummary = [
        `Operators alternate ×2 then +${p} at each step.`,
        `Since ${sequence[4]} → ${sequence[5]} multiplied by 2, the target step adds ${p}.`,
        `${sequence[5]} + ${p} = ${answer}.`,
      ];
      bugs = [
        { value: sequence[5] * 2, bugLabel: 'Rule-Swap Bug (Applied ×2 Instead of +p)' },
        { value: sequence[5] * 2 + p, bugLabel: 'Combined Two-Step Overshoot' },
        { value: sequence[5] - p, bugLabel: 'Sign-Reversal Bug' },
        { value: sequence[5] + (sequence[5] - sequence[4]), bugLabel: 'Constant-Step Truncation' },
        { value: answer + 2, bugLabel: 'Carry / Addition Slip' },
      ];
    }
  } else if (tier === 6 || tier === 7) {
    // Tier 6–7: Interleaved Dual-Stream OR Fibonacci-type second-order recurrence
    if (rng() < 0.55) {
      patternFamily = 'interleaved_dual';
      operationCount = 2;
      interleavingDepth = 2;
      const eStart = randInt(rng, 5, 16);
      const eStep = randInt(rng, 3, 9);
      const oStart = randInt(rng, 34, 62);
      const oStep = -randInt(rng, 4, 9);
      // 7 visible terms (indices 0..6); target is index 7 (odd stream!)
      sequence = [];
      for (let i = 0; i < 7; i++) {
        if (i % 2 === 0) {
          sequence.push(eStart + (i / 2) * eStep);
        } else {
          sequence.push(oStart + Math.floor(i / 2) * oStep);
        }
      }
      answer = oStart + 3 * oStep;
      const wrongStreamVal = eStart + 4 * eStep;
      radicalsSummary = `2 interleaved sub-streams · Periodicity 2 · Opposite polarity`;
      derivationSummary = [
        `Even positions (1st, 3rd, 5th, 7th) increase by +${eStep}: ${sequence[0]}, ${sequence[2]}, ${sequence[4]}, ${sequence[6]}.`,
        `Odd positions (2nd, 4th, 6th) change by ${oStep}: ${sequence[1]}, ${sequence[3]}, ${sequence[5]}.`,
        `The 8th position belongs to the odd stream: ${sequence[5]} ${oStep} = ${answer}.`,
      ];
      bugs = [
        { value: wrongStreamVal, bugLabel: 'Sub-Stream Swap Bug (Used Even Rule)' },
        { value: sequence[6] + oStep, bugLabel: 'Adjacent-Term Misalignment' },
        { value: sequence[5] - oStep, bugLabel: 'Sign-Reversal Bug' },
        { value: sequence[6] + eStep, bugLabel: 'Single-Stream Continuation' },
        { value: answer + oStep, bugLabel: 'Off-By-One Index Overshoot' },
      ];
    } else {
      patternFamily = 'recurrent_fibonacci';
      operationCount = 2;
      interleavingDepth = 1;
      const a0 = randInt(rng, 2, 7);
      const a1 = randInt(rng, 4, 11);
      const k = tier === 6 ? 0 : pick(rng, [-2, -1, 1, 2]);
      sequence = [a0, a1];
      for (let i = 2; i < 6; i++) {
        sequence.push(sequence[i - 1] + sequence[i - 2] + k);
      }
      answer = sequence[5] + sequence[4] + k;
      const kStr = k === 0 ? '' : k > 0 ? ` + ${k}` : ` − ${Math.abs(k)}`;
      radicalsSummary = `2nd-order recurrence (s_i = s_{i-1} + s_{i-2}${kStr})`;
      derivationSummary = [
        `Each term sums the two preceding terms${k === 0 ? '' : ` adjusted by ${kStr.trim()}`}: s_i = s_{i-1} + s_{i-2}${kStr}.`,
        `Target: ${sequence[5]} + ${sequence[4]}${kStr} = ${answer}.`,
      ];
      bugs = [
        { value: sequence[5] + sequence[4], bugLabel: 'Dropped Recurrence Constant' },
        { value: sequence[5] + (sequence[5] - sequence[4]), bugLabel: 'Constant-Step Truncation' },
        { value: sequence[5] * 2 + k, bugLabel: 'Doubling Overgeneralization' },
        { value: sequence[5] + sequence[4] - k, bugLabel: 'Sign-Reversal Bug' },
        { value: sequence[5] + sequence[3] + k, bugLabel: 'Wrong Lag Index (i-3)' },
      ];
    }
  } else if (tier === 8 || tier === 9) {
    // Tier 8–9: Compound multiplicative recurrence s_{i+1} = 2*s_i + (i + c) OR interleaved with multiplicative stream
    if (rng() < 0.5) {
      patternFamily = 'compound_recurrence';
      operationCount = 2;
      interleavingDepth = 1;
      const start = randInt(rng, 2, 6);
      const baseOff = randInt(rng, 1, 4);
      sequence = [start];
      for (let i = 0; i < 5; i++) {
        sequence.push(sequence[i] * 2 + (baseOff + i));
      }
      const nextOff = baseOff + 5;
      answer = sequence[5] * 2 + nextOff;
      radicalsSummary = `2 operations · Progressive additive shift (+${baseOff}, +${baseOff + 1}, …)`;
      derivationSummary = [
        `Each step doubles the prior term and adds an incrementing integer: ×2+${baseOff}, ×2+${baseOff + 1}, …, ×2+${baseOff + 4}.`,
        `Next step applies ×2 + ${nextOff}: 2 × ${sequence[5]} + ${nextOff} = ${answer}.`,
      ];
      bugs = [
        { value: sequence[5] * 2 + (baseOff + 4), bugLabel: 'Frozen-Offset Truncation Bug' },
        { value: sequence[5] * 2, bugLabel: 'Dropped Progressive Shift' },
        { value: sequence[5] * 2 + nextOff + 1, bugLabel: 'Off-By-One Shift Index' },
        { value: sequence[5] + (sequence[5] - sequence[4]) * 2, bugLabel: 'Difference-Doubling Lure' },
        { value: sequence[5] * 2 - nextOff, bugLabel: 'Sign-Reversal Bug' },
      ];
    } else {
      patternFamily = 'interleaved_dual';
      operationCount = 2;
      interleavingDepth = 2;
      // Even stream: geometric ×2; Odd stream: second-order arithmetic (+d0, +d0+2, ...)
      const eStart = randInt(rng, 3, 7);
      const oStart = randInt(rng, 11, 23);
      const d0 = randInt(rng, 3, 6);
      const dd = randInt(rng, 2, 4);
      sequence = [];
      let oVal = oStart;
      for (let i = 0; i < 7; i++) {
        if (i % 2 === 0) {
          sequence.push(eStart * 2 ** (i / 2));
        } else {
          if (i > 1) oVal += d0 + (Math.floor(i / 2) - 1) * dd;
          sequence.push(oVal);
        }
      }
      // Index 7 is 4th odd term (index 3 in odd stream): add d0 + 2*dd
      const nextOddStep = d0 + 2 * dd;
      answer = sequence[5] + nextOddStep;
      radicalsSummary = `Interleaved depth 2 · Geometric (×2) + Accelerating odd stream`;
      derivationSummary = [
        `Even positions double each step (×2): ${sequence[0]}, ${sequence[2]}, ${sequence[4]}, ${sequence[6]}.`,
        `Odd positions have accelerating differences (+${d0}, +${d0 + dd}): ${sequence[1]}, ${sequence[3]}, ${sequence[5]}.`,
        `Next odd step is +${nextOddStep}: ${sequence[5]} + ${nextOddStep} = ${answer}.`,
      ];
      bugs = [
        { value: sequence[6] * 2, bugLabel: 'Sub-Stream Swap Bug (Applied ×2)' },
        { value: sequence[5] + (d0 + dd), bugLabel: 'Constant-Step Truncation' },
        { value: sequence[5] * 2, bugLabel: 'Cross-Stream Operator Bleed' },
        { value: sequence[6] + nextOddStep, bugLabel: 'Adjacent-Term Misalignment' },
        { value: sequence[5] + nextOddStep + dd, bugLabel: 'Off-By-One Acceleration' },
      ];
    }
  } else {
    // Tier 10–11: High-radical weighted second-order recurrence OR cubic/shifted power + interleaving
    if (rng() < 0.5) {
      patternFamily = 'compound_recurrence';
      operationCount = 2;
      interleavingDepth = 1;
      // s_i = 2*s_{i-1} - s_{i-2} + step (or s_i = s_{i-1} + 2*s_{i-2} + k)
      const a0 = randInt(rng, 2, 5);
      const a1 = randInt(rng, 5, 9);
      const k = pick(rng, [-3, -2, -1, 1, 2, 3]);
      sequence = [a0, a1];
      for (let i = 2; i < 6; i++) {
        sequence.push(sequence[i - 1] + 2 * sequence[i - 2] + k);
      }
      answer = sequence[5] + 2 * sequence[4] + k;
      const kStr = k >= 0 ? `+ ${k}` : `− ${Math.abs(k)}`;
      radicalsSummary = `Weighted 2nd-order recurrence (s_i = s_{i-1} + 2·s_{i-2} ${kStr})`;
      derivationSummary = [
        `Each term equals the prior term plus twice the term before it, shifted by ${kStr}.`,
        `Check: ${sequence[4]} + 2(${sequence[3]}) ${kStr} = ${sequence[5]}.`,
        `Target: ${sequence[5]} + 2(${sequence[4]}) ${kStr} = ${answer}.`,
      ];
      bugs = [
        { value: sequence[5] + sequence[4] + k, bugLabel: 'Unweighted Fibonacci Assumption' },
        { value: 2 * sequence[5] + sequence[4] + k, bugLabel: 'Coefficient Swap (2·s_{i-1} + s_{i-2})' },
        { value: sequence[5] + 2 * sequence[4], bugLabel: 'Dropped Constant Shift' },
        { value: sequence[5] + 2 * sequence[4] - k, bugLabel: 'Sign-Reversal Shift Bug' },
        { value: sequence[5] * 2 + k, bugLabel: 'First-Order Doubling Bug' },
      ];
    } else {
      patternFamily = 'power_polynomial';
      operationCount = 2;
      interleavingDepth = 1;
      // Shifted cube minus linear term: s_n = n^3 - n + c (starting n = 2..7)
      const c = randInt(rng, 2, 11);
      const n0 = randInt(rng, 2, 3);
      sequence = Array.from({ length: 6 }, (_, i) => {
        const n = n0 + i;
        return n ** 3 - n + c;
      });
      const targetN = n0 + 6;
      answer = targetN ** 3 - targetN + c;
      radicalsSummary = `Cubic polynomial kernel (n³ − n + ${c}) · 3rd-order differences`;
      derivationSummary = [
        `Evaluate third-order differences (constant +6), matching the closed form s_n = n³ − n + ${c} starting at n = ${n0}.`,
        `For n = ${targetN}: ${targetN}³ − ${targetN} + ${c} = ${targetN ** 3} − ${targetN} + ${c} = ${answer}.`,
      ];
      const d1 = sequence[5] - sequence[4];
      const d2 = d1 - (sequence[4] - sequence[3]);
      bugs = [
        { value: sequence[5] + d1 + d2, bugLabel: '2nd-Order Quadratic Truncation' },
        { value: targetN ** 3 + c, bugLabel: 'Dropped Linear Term (−n)' },
        { value: targetN ** 3 + targetN + c, bugLabel: 'Sign-Reversal Linear Term' },
        { value: targetN ** 3 - targetN, bugLabel: 'Dropped Constant Offset' },
        { value: sequence[5] + d1, bugLabel: '1st-Order Linear Truncation' },
      ];
    }
  }

  // Ensure non-triviality on tier >= 3 (no unintended constant first-difference sequence)
  if (tier >= 3 && hasConstantFirstDifference(sequence)) {
    return generateNumberSeriesItem(tier, seed + 131, targetDifficulty);
  }

  const { options, correctIndex, distractorTypes } = buildNumericOptions(rng, answer, bugs, false);

  const stimulus: NumberSeriesStimulus = {
    kind: 'number_series',
    sequence,
    patternFamily,
    operationCount,
    interleavingDepth,
    options,
  };

  const baseB = tierToBaseDifficulty(tier);
  const difficulty = Number(Math.max(-2.6, Math.min(3.0, baseB * 0.75 + targetDifficulty * 0.25)).toFixed(2));

  return {
    id: `gq-seq-${tier}-${seed.toString(36)}`,
    seed,
    tier,
    difficulty,
    discrimination: Number((1.2 + tier * 0.045).toFixed(2)),
    guessing: Number((1 / 6).toFixed(4)),
    taskType: 'number_series',
    subfactor: 'RG',
    prompt: 'Determine the missing integer that logically completes the numerical sequence.',
    radicalsSummary,
    derivationSummary,
    stimulus,
    correctIndex,
    distractorTypes,
  };
}

// =========================================================================
// PIPELINE 2: Figure Weights / Quantitative Balance Scales (RQ_weights)
// =========================================================================

const TOKEN_SHAPES: WeightTokenShape[] = [
  'circle',
  'square',
  'triangle',
  'diamond',
  'hexagon',
  'star',
];

const TOKEN_COLORS: { color: WeightTokenColor; name: string }[] = [
  { color: 'cobalt', name: 'Cobalt' },
  { color: 'ink', name: 'Slate' },
  { color: 'teal', name: 'Teal' },
  { color: 'amber', name: 'Amber' },
];

const SHAPE_NAMES: Record<WeightTokenShape, string> = {
  circle: 'Circle',
  square: 'Square',
  triangle: 'Triangle',
  diamond: 'Diamond',
  hexagon: 'Hexagon',
  star: 'Star',
};

export function computePanWeight(pan: WeightPanItem[], tokens: WeightTokenDef[]): number {
  let sum = 0;
  for (const entry of pan) {
    const tok = tokens.find((t) => t.id === entry.tokenId);
    if (tok) sum += tok.weight * entry.count;
  }
  return sum;
}

export function serializePan(pan: WeightPanItem[]): string {
  const counts = new Map<number, number>();
  for (const item of pan) {
    if (item.count > 0) {
      counts.set(item.tokenId, (counts.get(item.tokenId) ?? 0) + item.count);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([id, c]) => `${id}:${c}`)
    .join(',');
}

function normalizePan(pan: WeightPanItem[]): WeightPanItem[] {
  const counts = new Map<number, number>();
  for (const item of pan) {
    if (item.count > 0) {
      counts.set(item.tokenId, (counts.get(item.tokenId) ?? 0) + item.count);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([tokenId, count]) => ({ tokenId, count }));
}

function panTotalIcons(pan: WeightPanItem[]): number {
  return pan.reduce((sum, p) => sum + p.count, 0);
}

function formatPanLabel(pan: WeightPanItem[], tokens: WeightTokenDef[]): string {
  return normalizePan(pan)
    .map((p) => {
      const tok = tokens.find((t) => t.id === p.tokenId);
      const name = tok ? tok.label : `T${p.tokenId}`;
      return p.count === 1 ? `1 ${name}` : `${p.count} ${name}s`;
    })
    .join(' + ');
}

/**
 * Exact Gaussian elimination rank over rationals (floating-point safe for small integer matrices)
 * verifying that the balance premises uniquely determine all token ratios up to 1 scale factor.
 */
export function computePremiseRank(premises: BalanceScalePremise[], tokenCount: number): number {
  const rows: number[][] = premises.map((p) => {
    const row = new Array<number>(tokenCount).fill(0);
    for (const item of p.left) row[item.tokenId] += item.count;
    for (const item of p.right) row[item.tokenId] -= item.count;
    return row;
  });

  let rank = 0;
  for (let col = 0; col < tokenCount && rank < rows.length; col++) {
    let pivot = -1;
    for (let r = rank; r < rows.length; r++) {
      if (Math.abs(rows[r][col]) > 1e-9) {
        pivot = r;
        break;
      }
    }
    if (pivot === -1) continue;
    [rows[rank], rows[pivot]] = [rows[pivot], rows[rank]];
    const pv = rows[rank][col];
    for (let c = col; c < tokenCount; c++) rows[rank][c] /= pv;
    for (let r = 0; r < rows.length; r++) {
      if (r === rank) continue;
      const factor = rows[r][col];
      if (Math.abs(factor) > 1e-9) {
        for (let c = col; c < tokenCount; c++) rows[r][c] -= factor * rows[rank][c];
      }
    }
    rank++;
  }
  return rank;
}

interface ScaleTemplate {
  weights: number[];
  premises: BalanceScalePremise[];
  queryLeft: WeightPanItem[];
  answerPan: WeightPanItem[];
  deductiveSteps: number;
  derive: (tokens: WeightTokenDef[]) => string[];
}

function p(tokenId: number, count = 1): WeightPanItem {
  return { tokenId, count };
}

function buildFigureWeightTemplates(tier: number): ScaleTemplate[] {
  if (tier <= 2) {
    // 1 deductive step, 2 variables, 1 premise scale
    return [
      {
        weights: [2, 1],
        premises: [{ left: [p(0, 1)], right: [p(1, 2)] }],
        queryLeft: [p(0, 2)],
        answerPan: [p(1, 4)],
        deductiveSteps: 1,
        derive: (t) => [
          `Scale 1 gives 1 ${t[0].label} = 2 ${t[1].label}s.`,
          `Doubling both sides: 2 ${t[0].label}s = 4 ${t[1].label}s.`,
        ],
      },
      {
        weights: [3, 1],
        premises: [{ left: [p(0, 1)], right: [p(1, 3)] }],
        queryLeft: [p(0, 2)],
        answerPan: [p(1, 6)],
        deductiveSteps: 1,
        derive: (t) => [
          `Scale 1 gives 1 ${t[0].label} = 3 ${t[1].label}s.`,
          `Multiply by 2: 2 ${t[0].label}s = 6 ${t[1].label}s.`,
        ],
      },
      {
        weights: [3, 2],
        premises: [{ left: [p(0, 2)], right: [p(1, 3)] }],
        queryLeft: [p(0, 4)],
        answerPan: [p(1, 6)],
        deductiveSteps: 1,
        derive: (t) => [
          `Scale 1 establishes 2 ${t[0].label}s = 3 ${t[1].label}s.`,
          `Doubling both pans yields 4 ${t[0].label}s = 6 ${t[1].label}s.`,
        ],
      },
      {
        weights: [2, 1],
        premises: [{ left: [p(0, 1)], right: [p(1, 2)] }],
        queryLeft: [p(0, 1), p(1, 2)],
        answerPan: [p(0, 2)],
        deductiveSteps: 1,
        derive: (t) => [
          `Scale 1 shows 2 ${t[1].label}s = 1 ${t[0].label}.`,
          `Substitute into the query: 1 ${t[0].label} + 2 ${t[1].label}s = 2 ${t[0].label}s.`,
        ],
      },
    ];
  }

  if (tier <= 5) {
    // 2 deductive steps, 3 variables, 2 premise scales (transitive substitution)
    return [
      {
        weights: [6, 3, 1],
        premises: [
          { left: [p(0, 1)], right: [p(1, 2)] },
          { left: [p(1, 1)], right: [p(2, 3)] },
        ],
        queryLeft: [p(0, 1)],
        answerPan: [p(2, 6)],
        deductiveSteps: 2,
        derive: (t) => [
          `Scale 2 states 1 ${t[1].label} = 3 ${t[2].label}s.`,
          `Substitute into Scale 1: 1 ${t[0].label} = 2 × (3 ${t[2].label}s) = 6 ${t[2].label}s.`,
        ],
      },
      {
        weights: [4, 2, 1],
        premises: [
          { left: [p(0, 1)], right: [p(1, 2)] },
          { left: [p(1, 1)], right: [p(2, 2)] },
        ],
        queryLeft: [p(0, 1), p(2, 2)],
        answerPan: [p(1, 3)],
        deductiveSteps: 2,
        derive: (t) => [
          `From Scale 1: 1 ${t[0].label} = 2 ${t[1].label}s. From Scale 2: 2 ${t[2].label}s = 1 ${t[1].label}.`,
          `Sum both substitutions: 2 ${t[1].label}s + 1 ${t[1].label} = 3 ${t[1].label}s.`,
        ],
      },
      {
        weights: [5, 3, 2],
        premises: [
          { left: [p(0, 1)], right: [p(1, 1), p(2, 1)] },
          { left: [p(1, 2)], right: [p(2, 3)] },
        ],
        queryLeft: [p(0, 2)],
        answerPan: [p(2, 5)],
        deductiveSteps: 2,
        derive: (t) => [
          `Double Scale 1: 2 ${t[0].label}s = 2 ${t[1].label}s + 2 ${t[2].label}s.`,
          `Replace 2 ${t[1].label}s using Scale 2 (3 ${t[2].label}s): 2 ${t[0].label}s = 5 ${t[2].label}s.`,
        ],
      },
      {
        weights: [4, 3, 1],
        premises: [
          { left: [p(0, 1)], right: [p(1, 1), p(2, 1)] },
          { left: [p(1, 1)], right: [p(2, 3)] },
        ],
        queryLeft: [p(0, 1), p(2, 2)],
        answerPan: [p(1, 2)],
        deductiveSteps: 2,
        derive: (t) => [
          `Substitute Scale 1 into the query: (1 ${t[1].label} + 1 ${t[2].label}) + 2 ${t[2].label}s = 1 ${t[1].label} + 3 ${t[2].label}s.`,
          `Using Scale 2 (3 ${t[2].label}s = 1 ${t[1].label}), the total equals 2 ${t[1].label}s.`,
        ],
      },
    ];
  }

  if (tier <= 8) {
    // 2–3 deductive steps, 3 variables, coupled linear system (ratio elimination)
    return [
      {
        // Classic prompt example: 2*x1 = x2 + x3, 3*x2 = 2*x3 => x1=5, x2=4, x3=6 (or scaled 2.5, 2, 3 -> 5, 4, 6)
        weights: [5, 4, 6],
        premises: [
          { left: [p(0, 2)], right: [p(1, 1), p(2, 1)] },
          { left: [p(1, 3)], right: [p(2, 2)] },
        ],
        queryLeft: [p(0, 2), p(1, 2)],
        answerPan: [p(2, 3)],
        deductiveSteps: 3,
        derive: (t) => [
          `From Scale 1: 2 ${t[0].label}s = 1 ${t[1].label} + 1 ${t[2].label}.`,
          `Add 2 ${t[1].label}s to both sides: 2 ${t[0].label}s + 2 ${t[1].label}s = 3 ${t[1].label}s + 1 ${t[2].label}.`,
          `Substitute Scale 2 (3 ${t[1].label}s = 2 ${t[2].label}s): total = 3 ${t[2].label}s.`,
        ],
      },
      {
        // x0=5, x1=3, x2=2: 2*x0 = 2*x1 + 2*x2 -> x0 = x1 + x2; 2*x1 = 3*x2; query: x0 + x2 = 7 -> wait 7 = x1 + 2*x2 (3+4)
        // Better: query 2*x0 + x2 = 12 = 4*x1!
        weights: [5, 3, 2],
        premises: [
          { left: [p(0, 1)], right: [p(1, 1), p(2, 1)] },
          { left: [p(1, 2)], right: [p(2, 3)] },
        ],
        queryLeft: [p(0, 2), p(2, 1)],
        answerPan: [p(1, 4)],
        deductiveSteps: 3,
        derive: (t) => [
          `Scale 1 doubled gives 2 ${t[0].label}s = 2 ${t[1].label}s + 2 ${t[2].label}s.`,
          `Adding 1 ${t[2].label} gives 2 ${t[1].label}s + 3 ${t[2].label}s.`,
          `By Scale 2 (3 ${t[2].label}s = 2 ${t[1].label}s), this reduces to 4 ${t[1].label}s.`,
        ],
      },
      {
        // x0=7, x1=4, x2=3: x0 + x2 = 2*x1 + x2? No, keep rank 2:
        // Scale 1: 2*x0 = 2*x1 + 2*x2? No: Scale 1: x0 + x2 = 2*x1 + 2 (no constants) ->
        // x0=7, x1=5, x2=3: Scale 1: x0 + x2 = 2*x1 (10=10), Scale 2: x0 = x1 + 2/3 x2 -> integer:
        // x0=8, x1=5, x2=2: Scale 1: x0 + x2 = 2*x1 (10=10), Scale 2: x0 = x1 + ... wait x0=8, x1=5, x2=3 => x0 = x1 + x2 (8=8) and x1 + x2 = 8 (same eq!).
        // Distinct eqs: x0=7, x1=4, x2=2: Scale 1: 2*x0 = 3*x1 + x2 (14 = 12+2), Scale 2: x1 = 2*x2 (4 = 4).
        // Query: x0 + x2 = 9? No, 2*x0 + x1 = 18 = 4*x1 + x2; or x0 + x1 + x2?
        // Better: query x0 + x2 = 9? No: x0 = 7/2 * x2 => 2*x0 = 7*x2 -> query 2*x0 + x2 = 16 = 4*x1!
        weights: [7, 4, 2],
        premises: [
          { left: [p(0, 2)], right: [p(1, 3), p(2, 1)] },
          { left: [p(1, 1)], right: [p(2, 2)] },
        ],
        queryLeft: [p(0, 2), p(2, 1)],
        answerPan: [p(1, 4)],
        deductiveSteps: 3,
        derive: (t) => [
          `From Scale 1: 2 ${t[0].label}s = 3 ${t[1].label}s + 1 ${t[2].label}.`,
          `Add 1 ${t[2].label} to both sides: 2 ${t[0].label}s + 1 ${t[2].label} = 3 ${t[1].label}s + 2 ${t[2].label}s.`,
          `From Scale 2 (2 ${t[2].label}s = 1 ${t[1].label}), total = 4 ${t[1].label}s.`,
        ],
      },
      {
        // x0=9, x1=6, x2=3 -> Scale 1: x0 + x2 = 2*x1 (12=12), Scale 2: x0 = x1 + x2 (9=9). Wait: check rank!
        // Row1: [1, -2, 1], Row2: [1, -1, -1] => rank 2! Unique ratio 3:2:1!
        // Query: 2*x0 = 18 = 3*x1!
        weights: [3, 2, 1],
        premises: [
          { left: [p(0, 1), p(2, 1)], right: [p(1, 2)] },
          { left: [p(0, 1)], right: [p(1, 1), p(2, 1)] },
        ],
        queryLeft: [p(0, 2)],
        answerPan: [p(1, 3)],
        deductiveSteps: 3,
        derive: (t) => [
          `Add Scale 1 and Scale 2: 2 ${t[0].label}s + 1 ${t[2].label} = 3 ${t[1].label}s + 1 ${t[2].label}.`,
          `Cancel 1 ${t[2].label} from both sides via elimination.`,
          `Result: 2 ${t[0].label}s = 3 ${t[1].label}s.`,
        ],
      },
    ];
  }

  // Tiers 9–11: 3 deductive steps, 4 variables, 3 coupled premise scales (rank = 3)
  return [
    {
      // x0=6, x1=4, x2=3, x3=2 (4 variables, 3 scales, rank 3)
      // S1: x0 = x1 + x3 (6 = 4+2)
      // S2: x1 + x3 = 2*x2 (6 = 6)
      // S3: x1 = 2*x3 (4 = 4)
      // Query: x0 + x1 = 10 = 2*x2 + x1? Better: x0 + x2 = 9 = 3*x2? Too easy.
      // Better Query: x0 + x1 + x3 = 12 = 4*x2!
      weights: [6, 4, 3, 2],
      premises: [
        { left: [p(0, 1)], right: [p(1, 1), p(3, 1)] },
        { left: [p(1, 1), p(3, 1)], right: [p(2, 2)] },
        { left: [p(1, 1)], right: [p(3, 2)] },
      ],
      queryLeft: [p(0, 1), p(3, 3)],
      answerPan: [p(2, 4)],
      deductiveSteps: 3,
      derive: (t) => [
        `Combine Scale 1 & Scale 2: 1 ${t[0].label} = 2 ${t[2].label}s.`,
        `By Scale 3, 2 ${t[3].label}s = 1 ${t[1].label}, so 3 ${t[3].label}s = 1 ${t[1].label} + 1 ${t[3].label} = 2 ${t[2].label}s.`,
        `Summing both: 1 ${t[0].label} + 3 ${t[3].label}s = 4 ${t[2].label}s.`,
      ],
    },
    {
      // x0=7, x1=5, x2=3, x3=2 (rank 3)
      // S1: x0 + x3 = x1 + x2 + x3? No, keep distinct:
      // S1: x0 = x1 + x3 (7 = 5+2)
      // S2: x1 = x2 + x3 (5 = 3+2)
      // S3: 2*x2 = 3*x3 (6 = 6)
      // Query: 2*x0 + x3 = 16 -> 16 = 2*x1 + 3*x3 = 2*x1 + 2*x2; OR query: x0 + x1 = 12 = 4*x2!
      weights: [7, 5, 3, 2],
      premises: [
        { left: [p(0, 1)], right: [p(1, 1), p(3, 1)] },
        { left: [p(1, 1)], right: [p(2, 1), p(3, 1)] },
        { left: [p(2, 2)], right: [p(3, 3)] },
      ],
      queryLeft: [p(0, 1), p(1, 1)],
      answerPan: [p(2, 4)],
      deductiveSteps: 3,
      derive: (t) => [
        `Substitute Scale 1 into the query: 1 ${t[0].label} + 1 ${t[1].label} = 2 ${t[1].label}s + 1 ${t[3].label}.`,
        `Replace 2 ${t[1].label}s using Scale 2: 2 ${t[2].label}s + 3 ${t[3].label}s.`,
        `Replace 3 ${t[3].label}s using Scale 3 (2 ${t[2].label}s): total = 4 ${t[2].label}s.`,
      ],
    },
    {
      // x0=8, x1=5, x2=4, x3=3 (rank 3)
      // S1: x0 = x1 + x3 (8 = 5+3)
      // S2: x0 = 2*x2 (8 = 8)
      // S3: x1 + x3 = ... same as S1! Fix S3: x1 + x2 = 3*x3 (9 = 9).
      // Check rank of [1,-1,0,-1], [1,0,-2,0], [0,1,1,-3]:
      // From S2: x0 = 2*x2. From S1: x1 + x3 = 2*x2. From S3: x1 = 3*x3 - x2 -> 4*x3 = 3*x2 => ratio 8:5:4:3! Rank = 3!
      // Query: x0 + x2 = 12 = 4*x3!
      weights: [8, 5, 4, 3],
      premises: [
        { left: [p(0, 1)], right: [p(1, 1), p(3, 1)] },
        { left: [p(0, 1)], right: [p(2, 2)] },
        { left: [p(1, 1), p(2, 1)], right: [p(3, 3)] },
      ],
      queryLeft: [p(0, 1), p(2, 1)],
      answerPan: [p(3, 4)],
      deductiveSteps: 3,
      derive: (t) => [
        `From Scale 1 & Scale 2: 2 ${t[2].label}s = 1 ${t[1].label} + 1 ${t[3].label}.`,
        `Add Scale 3 (1 ${t[1].label} + 1 ${t[2].label} = 3 ${t[3].label}s) and cancel 1 ${t[1].label}: 3 ${t[2].label}s = 4 ${t[3].label}s.`,
        `Since 1 ${t[0].label} + 1 ${t[2].label} = 3 ${t[2].label}s (by Scale 2), the query balances 4 ${t[3].label}s.`,
      ],
    },
  ];
}

function generateFigureWeightsItem(
  tier: number,
  seed: number,
  targetDifficulty: number
): QuantItem {
  const rng = createRng(seed ^ 0x3f4e5d6c);
  const templates = buildFigureWeightTemplates(tier);
  const template = pick(rng, templates);

  const shapes = shuffle(rng, TOKEN_SHAPES).slice(0, template.weights.length);
  const colors = shuffle(rng, TOKEN_COLORS).slice(0, template.weights.length);

  const tokens: WeightTokenDef[] = template.weights.map((weight, id) => ({
    id,
    shape: shapes[id],
    color: colors[id].color,
    label: `${colors[id].name} ${SHAPE_NAMES[shapes[id]]}`,
    weight,
  }));

  const targetWeight = computePanWeight(template.queryLeft, tokens);
  const answerPan = normalizePan(template.answerPan);
  const answerKey = serializePan(answerPan);

  // Build algorithmic bug-model distractors strictly guaranteed to have weight !== targetWeight
  const distractorPool: { pan: WeightPanItem[]; label: string }[] = [];
  const seenSerialized = new Set<string>([answerKey]);

  const tryAddDistractor = (rawPan: WeightPanItem[], label: string) => {
    const pan = normalizePan(rawPan);
    if (pan.length === 0 || panTotalIcons(pan) > 6) return;
    const key = serializePan(pan);
    if (seenSerialized.has(key)) return;
    const w = computePanWeight(pan, tokens);
    if (w === targetWeight) return; // Strictly disallow equivalent weight pans!
    seenSerialized.add(key);
    distractorPool.push({ pan, label });
  };

  // Bug 1: Count +/- 1 on primary answer token (Parity / Count Mismatch)
  if (answerPan.length > 0) {
    const first = answerPan[0];
    if (first.count > 1) {
      tryAddDistractor(
        [{ tokenId: first.tokenId, count: first.count - 1 }, ...answerPan.slice(1)],
        'Under-Count Substitution Bug'
      );
    }
    if (first.count < 6) {
      tryAddDistractor(
        [{ tokenId: first.tokenId, count: first.count + 1 }, ...answerPan.slice(1)],
        'Over-Count Substitution Bug'
      );
    }
  }

  // Bug 2: Token-Identity Swap (keeping count, substituting wrong token)
  for (const tok of tokens) {
    if (answerPan.length === 1 && tok.id !== answerPan[0].tokenId) {
      tryAddDistractor([{ tokenId: tok.id, count: answerPan[0].count }], 'Token-Identity Swap Error');
    }
  }

  // Bug 3: Mixed-token linear combinations near target weight (within ±3 weight units)
  const candidatePans: WeightPanItem[][] = [];
  for (let i = 0; i < tokens.length; i++) {
    for (let c1 = 1; c1 <= 5; c1++) {
      candidatePans.push([{ tokenId: i, count: c1 }]);
    }
    for (let j = i + 1; j < tokens.length; j++) {
      for (let c1 = 1; c1 <= 3; c1++) {
        for (let c2 = 1; c2 <= 3; c2++) {
          if (c1 + c2 <= 5) {
            candidatePans.push([
              { tokenId: i, count: c1 },
              { tokenId: j, count: c2 },
            ]);
          }
        }
      }
    }
  }

  const nearMisses = shuffle(rng, candidatePans).sort(
    (a, b) =>
      Math.abs(computePanWeight(a, tokens) - targetWeight) -
      Math.abs(computePanWeight(b, tokens) - targetWeight)
  );

  for (const cand of nearMisses) {
    if (distractorPool.length >= 5) break;
    const diff = computePanWeight(cand, tokens) - targetWeight;
    const label =
      Math.abs(diff) <= 2 ? 'Near-Weight Elimination Lure' : 'Parity / Coefficient Mismatch';
    tryAddDistractor(cand, label);
  }

  const combined = shuffle(rng, [
    { pan: answerPan, label: 'Correct Equilibrium', isCorrect: true },
    ...distractorPool.slice(0, 5).map((d) => ({ ...d, isCorrect: false })),
  ]);

  const correctIndex = combined.findIndex((c) => c.isCorrect);

  const stimulus: FigureWeightsStimulus = {
    kind: 'figure_weights',
    tokens,
    premises: template.premises,
    queryLeft: normalizePan(template.queryLeft),
    deductiveSteps: template.deductiveSteps,
    options: combined.map((c) => c.pan),
  };

  const baseB = tierToBaseDifficulty(tier);
  const difficulty = Number(Math.max(-2.6, Math.min(3.0, baseB * 0.75 + targetDifficulty * 0.25)).toFixed(2));

  return {
    id: `gq-fw-${tier}-${seed.toString(36)}`,
    seed,
    tier,
    difficulty,
    discrimination: Number((1.25 + tier * 0.045).toFixed(2)),
    guessing: Number((1 / 6).toFixed(4)),
    taskType: 'figure_weights',
    subfactor: 'RQ_weights',
    prompt: 'Which combination of shapes balances the final scale?',
    radicalsSummary: `${tokens.length} variables · ${template.premises.length} ${template.premises.length === 1 ? 'scale' : 'scales'} · ${template.deductiveSteps}-step deduction`,
    derivationSummary: [
      ...template.derive(tokens),
      `Balanced answer pan: ${formatPanLabel(answerPan, tokens)}.`,
    ],
    stimulus,
    correctIndex,
    distractorTypes: combined.map((c) => c.label),
  };
}

// =========================================================================
// PIPELINE 3: Formalized Algebra Word Problems (AGen / ETS CDS)
// =========================================================================

function generateAlgebraWordItem(
  tier: number,
  seed: number,
  targetDifficulty: number
): QuantItem {
  const rng = createRng(seed ^ 0x7c8d9e0f);

  let domainLabel = '';
  let problemText = '';
  let questionText = '';
  let unit = '';
  let unitPosition: 'prefix' | 'suffix' = 'suffix';
  let unknownCount = 1;
  let equationSteps = 1;
  let implicitRelations = 0;
  let equationsSummary: string[] = [];
  let derivationSummary: string[] = [];
  let answer = 0;
  let bugs: BugCandidate[] = [];

  if (tier <= 2) {
    // Radicals: 1 unknown, 1 explicit linear equation, 0 implicit relations
    unknownCount = 1;
    equationSteps = 1;
    implicitRelations = 0;
    const scenario = randInt(rng, 0, 1);

    if (scenario === 0) {
      // Base + Rate * Hours = Total (solve for Hours)
      const cover = pick(rng, [
        {
          domain: 'Studio Billing',
          actor: 'An audio mastering studio',
          baseWord: 'setup fee',
          unitWord: 'hour',
          unit: 'hours',
        },
        {
          domain: 'Equipment Rental',
          actor: 'A field survey supplier',
          baseWord: 'calibration deposit',
          unitWord: 'day',
          unit: 'days',
        },
        {
          domain: 'Cloud Compute',
          actor: 'A research compute cluster',
          baseWord: 'allocation fee',
          unitWord: 'hour',
          unit: 'hours',
        },
      ]);
      const base = randInt(rng, 2, 7) * 15;
      const rate = randInt(rng, 3, 9) * 5;
      const x = randInt(rng, 4, 14);
      const total = base + rate * x;

      domainLabel = cover.domain;
      problemText = `${cover.actor} charges a fixed $${base} ${cover.baseWord} plus $${rate} per ${cover.unitWord}. A project invoice totals $${total}.`;
      questionText = `For how many ${cover.unit} was the service billed?`;
      unit = cover.unit;
      unitPosition = 'suffix';
      answer = x;
      equationsSummary = [`${base} + ${rate}·t = ${total}`, `${rate}·t = ${total - base} ⇒ t = ${x}`];
      derivationSummary = [
        `Model total cost: ${base} + ${rate}t = ${total}.`,
        `Subtract the fixed fee: ${rate}t = ${total - base}.`,
        `Divide by the rate ($${rate}): t = ${x} ${cover.unit}.`,
      ];
      bugs = [
        { value: Math.round(total / rate), bugLabel: 'Dropped Base Constant Bug' },
        { value: Math.round((total + base) / rate), bugLabel: 'Sign-Reversal Offset Bug' },
        { value: x + 2, bugLabel: 'Division Carry Slip' },
        { value: Math.max(1, x - 1), bugLabel: 'Off-By-One Boundary Error' },
        { value: x + 1, bugLabel: 'Off-By-One Boundary Error' },
      ];
    } else {
      // Distance = Rate * Time with intermediate stop/segment
      const rate = randInt(rng, 9, 17) * 5; // 45..85 km/h
      const time = randInt(rng, 3, 8);
      const extraKm = randInt(rng, 1, 4) * 10;
      const totalDist = rate * time + extraKm;
      domainLabel = 'Transit Kinematics';
      problemText = `A rail shuttle has already covered ${extraKm} km and now travels at a steady ${rate} km/h until its total distance reaches ${totalDist} km.`;
      questionText = 'How many hours does the steady-speed segment take?';
      unit = 'hours';
      unitPosition = 'suffix';
      answer = time;
      equationsSummary = [`${extraKm} + ${rate}·t = ${totalDist}`, `t = ${totalDist - extraKm} / ${rate} = ${time}`];
      derivationSummary = [
        `Remaining distance: ${totalDist} − ${extraKm} = ${totalDist - extraKm} km.`,
        `Divide by steady speed (${rate} km/h): t = ${time} hours.`,
      ];
      bugs = [
        { value: Math.round(totalDist / rate), bugLabel: 'Ignored Initial Distance Bug' },
        { value: Math.round((totalDist + extraKm) / rate), bugLabel: 'Sign-Reversal Bug' },
        { value: time + 1, bugLabel: 'Off-By-One Step Slip' },
        { value: Math.max(1, time - 1), bugLabel: 'Off-By-One Step Slip' },
        { value: time + 2, bugLabel: 'Arithmetic Scale Slip' },
      ];
    }
  } else if (tier <= 5) {
    // Radicals: 2 unknowns, 2 equations, 1 implicit relation
    unknownCount = 2;
    equationSteps = 2;
    implicitRelations = 1;
    const scenario = randInt(rng, 0, 1);

    if (scenario === 0) {
      // Sum + linear multiple/offset: B = m*A + k, A + B = Total
      const cover = pick(rng, [
        { domain: 'Workshop Production', a: 'Line A', b: 'Line B', item: 'sensors', unit: 'sensors' },
        { domain: 'Server Throughput', a: 'Node A', b: 'Node B', item: 'batches', unit: 'batches' },
        { domain: 'Lab Sample Intake', a: 'Bench A', b: 'Bench B', item: 'vials', unit: 'vials' },
      ]);
      const aVal = randInt(rng, 12, 34);
      const mult = randInt(rng, 2, 3);
      const offset = randInt(rng, 4, 15);
      const bVal = mult * aVal + offset;
      const total = aVal + bVal;
      const askB = rng() < 0.5;

      domainLabel = cover.domain;
      problemText = `During one shift, ${cover.b} processes ${offset} more than ${mult === 2 ? 'twice' : 'three times'} as many ${cover.item} as ${cover.a}. Together, both process exactly ${total} ${cover.item}.`;
      questionText = `How many ${cover.item} does ${askB ? cover.b : cover.a} process?`;
      unit = cover.unit;
      unitPosition = 'suffix';
      answer = askB ? bVal : aVal;
      equationsSummary = [
        `B = ${mult}A + ${offset}`,
        `A + B = ${total} ⇒ ${mult + 1}A = ${total - offset} ⇒ A = ${aVal}, B = ${bVal}`,
      ];
      derivationSummary = [
        `Express ${cover.b} in terms of ${cover.a}: B = ${mult}A + ${offset}.`,
        `Substitute into sum: A + (${mult}A + ${offset}) = ${total} ⇒ ${mult + 1}A = ${total - offset} ⇒ A = ${aVal}.`,
        askB ? `Compute B = ${mult}(${aVal}) + ${offset} = ${bVal}.` : `Isolate A = ${aVal}.`,
      ];
      bugs = [
        { value: askB ? aVal : bVal, bugLabel: 'Solved for Other Unknown Bug' },
        { value: Math.round((total + offset) / (mult + 1)), bugLabel: 'Sign-Reversal Offset Bug' },
        { value: Math.round(total / (mult + 1)), bugLabel: 'Dropped Constant Offset Bug' },
        { value: Math.round((total - offset) / mult), bugLabel: 'Omitted Base Variable (Divided by m)' },
        { value: answer + offset, bugLabel: 'Double-Counted Offset Bug' },
      ];
    } else {
      // Opposite-direction closing-speed meeting problem: d = (r1 + r2)*t
      const r1 = randInt(rng, 45, 75);
      const diff = randInt(rng, 10, 25);
      const r2 = r1 + diff;
      const t = randInt(rng, 3, 7);
      const dist = (r1 + r2) * t;

      domainLabel = 'Closing-Speed Kinematics';
      problemText = `Two express freight trains depart simultaneously from stations ${dist} km apart, heading directly toward each other. The eastbound train travels at ${r1} km/h, and the westbound train travels ${diff} km/h faster.`;
      questionText = 'After how many hours do the two trains meet?';
      unit = 'hours';
      unitPosition = 'suffix';
      answer = t;
      equationsSummary = [
        `r₂ = ${r1} + ${diff} = ${r2} km/h`,
        `(${r1} + ${r2})·t = ${dist} ⇒ ${r1 + r2}·t = ${dist} ⇒ t = ${t}`,
      ];
      derivationSummary = [
        `Infer implicit westbound speed: r₂ = ${r1} + ${diff} = ${r2} km/h.`,
        `Closing speed is the sum: ${r1} + ${r2} = ${r1 + r2} km/h.`,
        `Meeting time: ${dist} ÷ ${r1 + r2} = ${t} hours.`,
      ];
      bugs = [
        { value: Math.round(dist / r1), bugLabel: 'Single-Rate Assumption Bug' },
        { value: Math.round(dist / r2), bugLabel: 'Used Faster Rate Alone' },
        { value: Math.round(dist / (r1 + diff)), bugLabel: 'Omitted Second Train Base Speed' },
        { value: t + 1, bugLabel: 'Off-By-One Rounding Slip' },
        { value: Math.max(1, t - 1), bugLabel: 'Off-By-One Rounding Slip' },
      ];
    }
  } else if (tier <= 8) {
    // Radicals: 2 unknowns, 2 coupled equations, 1–2 implicit relations
    unknownCount = 2;
    equationSteps = 2;
    implicitRelations = 2;
    const scenario = randInt(rng, 0, 2);

    if (scenario === 0) {
      // Two-tier linear allocation system: x + y = N, p1*x + p2*y = T
      const cover = pick(rng, [
        { domain: 'Cargo Fleet Loading', a: 'standard crates', b: 'reinforced crates', unit: 'crates', measure: 'kg' },
        { domain: 'Instrument Procurement', a: 'optical modules', b: 'thermal modules', unit: 'modules', measure: '$' },
      ]);
      const x = randInt(rng, 8, 22);
      const y = randInt(rng, 7, 19);
      const p1 = randInt(rng, 4, 9) * 5;
      const p2 = p1 + randInt(rng, 3, 7) * 5;
      const n = x + y;
      const total = p1 * x + p2 * y;
      const isCurrency = cover.measure === '$';
      const fmtM = (v: number) => (isCurrency ? `$${v}` : `${v} ${cover.measure}`);

      domainLabel = cover.domain;
      problemText = `A shipment contains ${n} units split between ${cover.a} (${fmtM(p1)} each) and ${cover.b} (${fmtM(p2)} each). The combined total is exactly ${fmtM(total)}.`;
      questionText = `How many ${cover.b} are in the shipment?`;
      unit = cover.unit;
      unitPosition = 'suffix';
      answer = y;
      equationsSummary = [
        `x + y = ${n}`,
        `${p1}x + ${p2}y = ${total} ⇒ (${p2 - p1})y = ${total - p1 * n} ⇒ y = ${y}`,
      ];
      derivationSummary = [
        `If all ${n} units were ${cover.a}, the total would be ${n} × ${p1} = ${p1 * n}.`,
        `Excess over baseline: ${total} − ${p1 * n} = ${total - p1 * n}.`,
        `Each ${cover.b.slice(0, -1)} adds ${p2 - p1}, so y = ${total - p1 * n} ÷ ${p2 - p1} = ${y}.`,
      ];
      bugs = [
        { value: x, bugLabel: 'Solved for Other Unknown (x instead of y)' },
        { value: Math.round(total / p2), bugLabel: 'Single-Tier Division Bug' },
        { value: Math.round((p2 * n - total) / (p2 - p1)), bugLabel: 'Swapped Baseline Substitution' },
        { value: Math.round((total - p1 * n) / (p1 + p2)), bugLabel: 'Summed Rates Instead of Difference' },
        { value: y + 2, bugLabel: 'Elimination Arithmetic Slip' },
      ];
    } else if (scenario === 1) {
      // Head-start catch-up kinematics: r1 * (t + h) = r2 * t
      const h = randInt(rng, 2, 4);
      const t = randInt(rng, 3, 7);
      const k = randInt(rng, 6, 12);
      // Ensure r1 * (t + h) = r2 * t => r1 = k * t, r2 = k * (t + h)
      const r1 = k * t;
      const r2 = k * (t + h);
      const catchDist = r2 * t;

      domainLabel = 'Head-Start Catch-Up';
      problemText = `A survey drone leaves base at ${r1} km/h. Exactly ${h} hours later, a faster telemetry drone departs along the same corridor at ${r2} km/h to intercept it.`;
      questionText = 'How many hours after the faster drone departs will it catch the first drone?';
      unit = 'hours';
      unitPosition = 'suffix';
      answer = t;
      equationsSummary = [
        `${r1}(t + ${h}) = ${r2}t`,
        `${r1 * h} = (${r2} − ${r1})t ⇒ ${r1 * h} = ${r2 - r1}t ⇒ t = ${t}`,
      ];
      derivationSummary = [
        `Head-start distance after ${h} h: ${r1} × ${h} = ${r1 * h} km.`,
        `Relative closing speed: ${r2} − ${r1} = ${r2 - r1} km/h.`,
        `Catch-up time: ${r1 * h} ÷ ${r2 - r1} = ${t} hours (at ${catchDist} km from base).`,
      ];
      bugs = [
        { value: t + h, bugLabel: 'Reported Total Elapsed Time (t + h)' },
        { value: Math.max(1, Math.round((r1 * h) / r2)), bugLabel: 'Divided Head-Start by Full Speed' },
        { value: Math.max(1, Math.round((r2 * h) / (r2 - r1))), bugLabel: 'Used Faster Speed for Head-Start' },
        { value: Math.max(1, Math.round((r1 * h) / (r1 + r2))), bugLabel: 'Added Instead of Subtracted Rates' },
        { value: t + 1, bugLabel: 'Off-By-One Time Slip' },
      ];
    } else {
      // Integer Diophantine parallel work-rate: 1/a + 1/b = 1/t => exact integer (a, b, t)
      const triples: [number, number, number][] = [
        [6, 12, 4],
        [10, 15, 6],
        [12, 24, 8],
        [15, 30, 10],
        [12, 36, 9],
        [14, 35, 10],
        [18, 36, 12],
        [20, 30, 12],
      ];
      const [a, b, t] = pick(rng, triples);
      const delta = b - a;
      domainLabel = 'Parallel Work Rate';
      problemText = `Pump A alone can fill a calibrated holding tank in ${a} hours. Pump B takes ${delta} hours longer than Pump A to fill the same tank alone.`;
      questionText = 'Working together at constant rates, how many hours do both pumps take to fill the tank?';
      unit = 'hours';
      unitPosition = 'suffix';
      answer = t;
      equationsSummary = [
        `b = ${a} + ${delta} = ${b} hours`,
        `1/${a} + 1/${b} = 1/t ⇒ t = (${a}·${b}) / (${a} + ${b}) = ${a * b}/${a + b} = ${t}`,
      ];
      derivationSummary = [
        `Infer Pump B's solo time: ${a} + ${delta} = ${b} hours.`,
        `Combined fill rate: 1/${a} + 1/${b} = ${a + b}/${a * b} tank per hour.`,
        `Invert combined rate: t = ${a * b} ÷ ${a + b} = ${t} hours.`,
      ];
      bugs = [
        { value: Math.round((a + b) / 2), bugLabel: 'Arithmetic-Mean Rate Fallacy' },
        { value: Math.round(delta / 2), bugLabel: 'Time-Difference Halving Bug' },
        { value: a + b, bugLabel: 'Summed Times Instead of Rates' },
        { value: Math.max(1, Math.round((a * delta) / (a + delta))), bugLabel: 'Used Delta as Pump B Solo Time' },
        { value: t + 2, bugLabel: 'Harmonic Division Slip' },
      ];
    }
  } else {
    // Tiers 9–11: Radicals: 3 unknowns, 3 partial equations, 2 implicit relations
    unknownCount = 3;
    equationSteps = 3;
    implicitRelations = 2;
    const scenario = randInt(rng, 0, 2);

    if (scenario === 0) {
      // Three-unit transfer & conservation system:
      // Let final equalized/proportional state drive exact integers!
      // A + B + C = T, B = 2A - d, and after transferring k units from C to A, C equals B!
      // => C - k = B => C = B + k = 2A - d + k; total T = A + (2A - d) + (2A - d + k) = 5A - 2d + k
      const a = randInt(rng, 14, 28);
      const d = randInt(rng, 4, 12);
      const k = randInt(rng, 6, 16);
      const b = 2 * a - d;
      const c = b + k;
      const total = a + b + c;

      domainLabel = 'Three-Reservoir Conservation';
      problemText = `Three storage cells (A, B, and C) hold ${total} liters in total. Cell B holds ${d} liters less than twice Cell A. If ${k} liters are transferred from Cell C to Cell A, Cell C would then hold the exact same volume as Cell B.`;
      questionText = 'How many liters does Cell C originally hold?';
      unit = 'liters';
      unitPosition = 'suffix';
      answer = c;
      equationsSummary = [
        `B = 2A − ${d}`,
        `C − ${k} = B ⇒ C = 2A − ${d} + ${k}`,
        `A + B + C = ${total} ⇒ 5A = ${total + 2 * d - k} ⇒ A = ${a}, B = ${b}, C = ${c}`,
      ];
      derivationSummary = [
        `Write B and C in terms of A: B = 2A − ${d}, and since C − ${k} = B, C = 2A − ${d} + ${k}.`,
        `Substitute into total: A + (2A − ${d}) + (2A − ${d} + ${k}) = ${total} ⇒ 5A = ${total + 2 * d - k} ⇒ A = ${a}.`,
        `Evaluate B = ${b}, then C = ${b} + ${k} = ${c} liters.`,
      ];
      bugs = [
        { value: b, bugLabel: 'Reported Cell B Instead of Cell C' },
        { value: a, bugLabel: 'Reported Base Variable A' },
        { value: b - k, bugLabel: 'Reversed Transfer Direction (−k)' },
        { value: c + k, bugLabel: 'Double-Applied Transfer (+2k)' },
        { value: Math.round((total - k) / 3) + k, bugLabel: 'Equal-Split Heuristic Fallacy' },
      ];
    } else if (scenario === 1) {
      // Exact Integer Weighted Concentration / Mixture System:
      // c1 * v1 + c2 * v2 = cMix * (v1 + v2) => v1 / v2 = (c2 - cMix) / (cMix - c1)
      const configs = [
        { c1: 15, c2: 45, cMix: 25, v1Mult: 2, v2Mult: 1 }, // (45-25):(25-15) = 2:1
        { c1: 10, c2: 50, cMix: 20, v1Mult: 3, v2Mult: 1 }, // 30:10 = 3:1
        { c1: 20, c2: 60, cMix: 35, v1Mult: 5, v2Mult: 3 }, // 25:15 = 5:3
        { c1: 12, c2: 42, cMix: 30, v1Mult: 2, v2Mult: 3 }, // 12:18 = 2:3
      ];
      const cfg = pick(rng, configs);
      const scale = randInt(rng, 3, 7) * 5;
      const v1 = cfg.v1Mult * scale;
      const v2 = cfg.v2Mult * scale;
      const totalVol = v1 + v2;

      domainLabel = 'Reagent Concentration Blending';
      problemText = `A laboratory needs exactly ${totalVol} mL of a ${cfg.cMix}% saline solution by combining Solution X (${cfg.c1}% saline) with Solution Y (${cfg.c2}% saline).`;
      questionText = `How many mL of the stronger Solution Y (${cfg.c2}%) are required?`;
      unit = 'mL';
      unitPosition = 'suffix';
      answer = v2;
      equationsSummary = [
        `v₁ + v₂ = ${totalVol}`,
        `${cfg.c1}v₁ + ${cfg.c2}v₂ = ${cfg.cMix}(${totalVol}) ⇒ ${cfg.c2 - cfg.c1}v₂ = ${(cfg.cMix - cfg.c1) * totalVol} ⇒ v₂ = ${v2}`,
      ];
      derivationSummary = [
        `Use solute conservation: ${cfg.c1}(${totalVol} − v₂) + ${cfg.c2}v₂ = ${cfg.cMix} × ${totalVol}.`,
        `Isolate v₂: (${cfg.c2} − ${cfg.c1})v₂ = (${cfg.cMix} − ${cfg.c1}) × ${totalVol} = ${(cfg.cMix - cfg.c1) * totalVol}.`,
        `Divide by ${cfg.c2 - cfg.c1}: v₂ = ${v2} mL.`,
      ];
      bugs = [
        { value: v1, bugLabel: 'Solved for Weaker Solution X (Ratio Inverted)' },
        { value: Math.round(totalVol / 2), bugLabel: 'Equal-Volume Heuristic Bug' },
        { value: Math.round((totalVol * cfg.cMix) / cfg.c2), bugLabel: 'Ignored Solution X Solute Contribution' },
        { value: Math.round((totalVol * cfg.c1) / cfg.cMix), bugLabel: 'Direct Ratio Misapplication' },
        { value: v2 + scale, bugLabel: 'Proportion Scaling Slip' },
      ];
    } else {
      // Exact Integer Harmonic Mean Round-Trip Speed: v_avg = 2*v1*v2 / (v1 + v2)
      const pairs: [number, number, number][] = [
        [40, 60, 48],
        [30, 60, 40],
        [60, 90, 72],
        [50, 75, 60],
        [45, 90, 60],
        [60, 120, 80],
      ];
      const [v1, v2, vAvg] = pick(rng, pairs);
      const legHours = randInt(rng, 2, 4);
      const legDist = v1 * legHours;

      domainLabel = 'Harmonic Round-Trip Kinematics';
      problemText = `An autonomous vessel sails ${legDist} km outbound at a constant ${v1} km/h and returns along the exact same ${legDist} km route at ${v2} km/h.`;
      questionText = 'What is the vessel’s exact average speed over the entire round trip?';
      unit = 'km/h';
      unitPosition = 'suffix';
      answer = vAvg;
      equationsSummary = [
        `t_out = ${legDist}/${v1} h, t_ret = ${legDist}/${v2} h`,
        `v_avg = 2·v₁·v₂ / (v₁ + v₂) = ${2 * v1 * v2} / ${v1 + v2} = ${vAvg} km/h`,
      ];
      derivationSummary = [
        `Average speed equals total distance (${2 * legDist} km) divided by total time (not the simple mean of speeds).`,
        `Apply the harmonic formula: 2 × ${v1} × ${v2} ÷ (${v1} + ${v2}) = ${2 * v1 * v2} ÷ ${v1 + v2} = ${vAvg} km/h.`,
      ];
      bugs = [
        { value: Math.round((v1 + v2) / 2), bugLabel: 'Arithmetic-Mean Speed Fallacy' },
        { value: Math.round((v1 * v2) / (v1 + v2)), bugLabel: 'Omitted Factor of 2 (One-Way Distance)' },
        { value: vAvg + 4, bugLabel: 'Weighted Interpolation Slip' },
        { value: vAvg - 4, bugLabel: 'Weighted Interpolation Slip' },
        { value: Math.round((2 * v1 + v2) / 3), bugLabel: 'Approximate Weighting Guess' },
      ];
    }
  }

  const { options, correctIndex, distractorTypes } = buildNumericOptions(rng, answer, bugs, false);

  const stimulus: AlgebraWordStimulus = {
    kind: 'algebra_word',
    domainLabel,
    problemText,
    questionText,
    unit,
    unitPosition,
    unknownCount,
    equationSteps,
    implicitRelations,
    equationsSummary,
    options,
  };

  const baseB = tierToBaseDifficulty(tier);
  const difficulty = Number(Math.max(-2.6, Math.min(3.0, baseB * 0.75 + targetDifficulty * 0.25)).toFixed(2));

  return {
    id: `gq-alg-${tier}-${seed.toString(36)}`,
    seed,
    tier,
    difficulty,
    discrimination: Number((1.2 + tier * 0.05).toFixed(2)),
    guessing: Number((1 / 6).toFixed(4)),
    taskType: 'algebra_word',
    subfactor: 'RQ_algebra',
    prompt: questionText,
    radicalsSummary: `${unknownCount} ${unknownCount === 1 ? 'unknown' : 'unknowns'} · ${equationSteps} ${equationSteps === 1 ? 'equation' : 'equations'} · ${implicitRelations} implicit ${implicitRelations === 1 ? 'relation' : 'relations'}`,
    derivationSummary,
    stimulus,
    correctIndex,
    distractorTypes,
  };
}

// =========================================================================
// Public Unified Generator Entry Point
// =========================================================================

export function generateQuantItem(
  targetDifficulty: number,
  seed: number,
  forcedTask?: QuantTaskType
): QuantItem {
  const tier = difficultyToTier(targetDifficulty);
  const taskType: QuantTaskType =
    forcedTask ?? QUANT_TASKS_ORDER[Math.abs(seed) % QUANT_TASKS_ORDER.length];

  if (taskType === 'number_series') {
    return generateNumberSeriesItem(tier, seed, targetDifficulty);
  }
  if (taskType === 'figure_weights') {
    return generateFigureWeightsItem(tier, seed, targetDifficulty);
  }
  return generateAlgebraWordItem(tier, seed, targetDifficulty);
}
