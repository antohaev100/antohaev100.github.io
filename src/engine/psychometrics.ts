import type {
  AbilityEstimate,
  QuantTaskType,
  QuantTrialRecord,
  RuleFamily,
  SpatialTaskType,
  SpatialTrialRecord,
  SpeedTaskType,
  SpeedTrialRecord,
  TrialRecord,
  WmTaskType,
  WmTrialRecord,
} from './types';

// Quadrature grid for Bayesian Expected A Posteriori (EAP) estimation
const THETA_MIN = -4.0;
const THETA_MAX = 4.0;
const THETA_STEP = 0.05;
const QUADRATURE_POINTS: number[] = [];
const PRIOR_WEIGHTS: number[] = [];

// Standard normal PDF
function normalPdf(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

for (let i = 0; i <= Math.round((THETA_MAX - THETA_MIN) / THETA_STEP); i++) {
  const t = Number((THETA_MIN + i * THETA_STEP).toFixed(4));
  QUADRATURE_POINTS.push(t);
  PRIOR_WEIGHTS.push(normalPdf(t) * THETA_STEP);
}

/**
 * High-precision standard normal CDF Phi(z) using Abramowitz & Stegun 7.1.26 erf approximation.
 * Guaranteed Phi(0) = 0.5 exactly.
 */
export function normalCdf(z: number): number {
  if (z === 0) return 0.5;
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const erf =
    1 -
    (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) * Math.exp(-x * x);
  return 0.5 * (1 + sign * erf);
}

/**
 * 3-Parameter Logistic (3PL) Item Response Function:
 * P(correct | theta) = c + (1 - c) / (1 + exp(-a * (theta - b)))
 */
export function irtProbability(
  theta: number,
  a: number,
  b: number,
  c = 0.125
): number {
  const exponent = -a * (theta - b);
  const logistic = 1 / (1 + Math.exp(Math.max(-30, Math.min(30, exponent))));
  return c + (1 - c) * logistic;
}

export function iqToTheta(iq: number): number {
  const clamped = Math.max(55, Math.min(160, iq));
  return Number(((clamped - 100) / 15).toFixed(4));
}

export function thetaToIq(theta: number): number {
  const raw = Math.round(100 + 15 * theta);
  return Math.max(55, Math.min(160, raw));
}

export function thetaToPercentile(theta: number): number {
  if (Math.abs(theta) < 1e-6) return 50.0;
  const pct = normalCdf(theta) * 100;
  return Number(Math.max(0.1, Math.min(99.9, pct)).toFixed(1));
}

export function classifyIq(iq: number): string {
  if (iq >= 130) return 'Very Superior';
  if (iq >= 120) return 'Superior';
  if (iq >= 110) return 'High Average';
  if (iq >= 90) return 'Average';
  if (iq >= 80) return 'Low Average';
  if (iq >= 70) return 'Borderline';
  return 'Below Norm';
}

export function createInitialEstimate(startingIq = 100): AbilityEstimate {
  const theta = iqToTheta(startingIq);
  const se = 1.0;
  const iq = thetaToIq(theta);
  const ciHalfWidth = Math.round(1.96 * se * 15);
  return {
    theta: Number(theta.toFixed(3)),
    se,
    iq,
    iqLow: Math.max(55, iq - ciHalfWidth),
    iqHigh: Math.min(160, iq + ciHalfWidth),
    percentile: thetaToPercentile(theta),
    classification: classifyIq(iq),
  };
}

export interface ResponseObservation {
  a: number;
  b: number;
  c: number;
  isCorrect: boolean;
}

/**
 * Expected A Posteriori (EAP) Bayesian estimation over normal prior N(priorMeanTheta, 1).
 * Defaults to theta = 0.0 (IQ 100, 50.0th percentile) when responses are empty,
 * and updates smoothly after every single item without MLE divergence.
 */
export function estimateAbilityEAP(
  responses: ResponseObservation[],
  priorMeanTheta = 0
): AbilityEstimate {
  if (responses.length === 0) {
    return createInitialEstimate(thetaToIq(priorMeanTheta));
  }

  const logPosteriors: number[] = new Array(QUADRATURE_POINTS.length);
  let maxLogP = -Infinity;

  for (let i = 0; i < QUADRATURE_POINTS.length; i++) {
    const theta = QUADRATURE_POINTS[i];
    const priorWeight =
      priorMeanTheta === 0
        ? PRIOR_WEIGHTS[i]
        : Math.max(1e-12, normalPdf(theta - priorMeanTheta) * THETA_STEP);
    let logL = Math.log(priorWeight);
    for (let j = 0; j < responses.length; j++) {
      const r = responses[j];
      const p = irtProbability(theta, r.a, r.b, r.c);
      const prob = r.isCorrect ? p : 1 - p;
      logL += Math.log(Math.max(1e-12, prob));
    }
    logPosteriors[i] = logL;
    if (logL > maxLogP) maxLogP = logL;
  }

  let sumW = 0;
  let sumThetaW = 0;
  const weights: number[] = new Array(QUADRATURE_POINTS.length);

  for (let i = 0; i < QUADRATURE_POINTS.length; i++) {
    const w = Math.exp(logPosteriors[i] - maxLogP);
    weights[i] = w;
    sumW += w;
    sumThetaW += QUADRATURE_POINTS[i] * w;
  }

  const meanTheta = sumThetaW / sumW;

  let sumVarW = 0;
  for (let i = 0; i < QUADRATURE_POINTS.length; i++) {
    const diff = QUADRATURE_POINTS[i] - meanTheta;
    sumVarW += diff * diff * weights[i];
  }

  const se = Math.sqrt(Math.max(0.02, sumVarW / sumW));
  const clampedTheta = Math.max(-3.2, Math.min(4.0, meanTheta));
  const iq = thetaToIq(clampedTheta);
  const ciHalfWidth = Math.round(1.96 * se * 15);
  const iqLow = Math.max(55, iq - ciHalfWidth);
  const iqHigh = Math.min(160, iq + ciHalfWidth);

  return {
    theta: Number(clampedTheta.toFixed(3)),
    se: Number(se.toFixed(3)),
    iq,
    iqLow,
    iqHigh,
    percentile: thetaToPercentile(clampedTheta),
    classification: classifyIq(iq),
  };
}

export interface DifficultyTrialInput {
  isCorrect: boolean;
  difficulty: number;
  responseTimeMs?: number;
}

const FAST_CORRECT_MS = 8000;
const SLOW_WRONG_MS = 15000;

/**
 * Target difficulty (b) for the next item using:
 * - Pre-reversal step-up/confirm-then-jump targeting (Tactic 1)
 * - Asymmetric response-time boost (Tactic 2: fast+correct boosts up; slow+wrong boosts down)
 * - Post-reversal 3PL Maximum Information targeting (~theta + 0.1)
 */
export function selectNextTargetDifficulty(
  currentTheta: number,
  trials: DifficultyTrialInput[],
  startingTheta = 0
): number {
  if (trials.length === 0) {
    return Number(Math.max(-2.6, Math.min(3.0, startingTheta)).toFixed(2));
  }

  const last = trials[trials.length - 1];
  const hasCorrect = trials.some((t) => t.isCorrect);
  const hasIncorrect = trials.some((t) => !t.isCorrect);
  const isPreReversal = !(hasCorrect && hasIncorrect);
  const rt = last.responseTimeMs;

  let target: number;

  if (isPreReversal && last.isCorrect) {
    // Tactic 1 + 2 (upward): bold pre-reversal climbs, boosted when solved quickly (<8s)
    const isFast = rt !== undefined && rt > 0 && rt < FAST_CORRECT_MS;
    const step = isFast ? 0.85 : 0.65;
    target = Math.max(currentTheta + 0.1, last.difficulty) + step;
  } else if (isPreReversal && !last.isCorrect) {
    // Tactic 1 + 2 (downward): gentle 1st-miss step to guard against misclicks,
    // then larger confirmed downward steps, boosted only when slow+wrong (>=15s).
    if (trials.length === 1) {
      target = last.difficulty - 0.35;
    } else {
      const isSlow = rt !== undefined && rt >= SLOW_WRONG_MS;
      const step = isSlow ? 0.85 : 0.65;
      target = Math.min(currentTheta, last.difficulty) - step;
    }
  } else {
    // Post-reversal: 3PL Maximum Fisher Information targeting (~theta + 0.1)
    target = currentTheta + 0.1;
    if (trials.length >= 2) {
      const prev = trials[trials.length - 2];
      if (last.isCorrect && prev.isCorrect) {
        target += 0.2;
      } else if (!last.isCorrect && !prev.isCorrect) {
        target -= 0.2;
      }
    }
  }

  return Number(Math.max(-2.6, Math.min(3.0, target)).toFixed(2));
}

/**
 * Maps a continuous IRT difficulty b in [-2.6, +3.0] to one of 12 procedural complexity tiers (0..11).
 */
export function difficultyToTier(b: number): number {
  if (b <= -2.25) return 0;
  if (b <= -1.75) return 1;
  if (b <= -1.15) return 2;
  if (b <= -0.6) return 3;
  if (b <= -0.15) return 4;
  if (b <= 0.25) return 5;
  if (b <= 0.65) return 6;
  if (b <= 1.1) return 7;
  if (b <= 1.55) return 8;
  if (b <= 2.0) return 9;
  if (b <= 2.55) return 10;
  return 11;
}

export function tierToBaseDifficulty(tier: number): number {
  const table: Record<number, number> = {
    0: -2.55,
    1: -2.0,
    2: -1.45,
    3: -0.85,
    4: -0.35,
    5: 0.0,
    6: 0.45,
    7: 0.9,
    8: 1.35,
    9: 1.85,
    10: 2.35,
    11: 2.85,
  };
  return table[Math.max(0, Math.min(11, tier))] ?? 0.0;
}

export interface RuleProfileStat {
  family: RuleFamily;
  label: string;
  correct: number;
  total: number;
  accuracy: number;
  avgDifficulty: number;
}

const RULE_LABELS: Record<RuleFamily, string> = {
  progression: 'Quantitative Progression',
  distribution: 'Distribution of Three',
  rotation: 'Spatial Rotation & Orbit',
  logic: 'Visuospatial Logic (XOR / Union)',
  composition: 'Multi-Rule Composition',
};

export function summarizeRuleProfile(trials: TrialRecord[]): RuleProfileStat[] {
  const groups = new Map<
    RuleFamily,
    { correct: number; total: number; diffSum: number }
  >();

  for (const t of trials) {
    const fam = t.item.ruleFamily;
    const entry = groups.get(fam) ?? { correct: 0, total: 0, diffSum: 0 };
    entry.total += 1;
    if (t.isCorrect) entry.correct += 1;
    entry.diffSum += t.item.difficulty;
    groups.set(fam, entry);
  }

  const order: RuleFamily[] = [
    'progression',
    'distribution',
    'rotation',
    'logic',
    'composition',
  ];

  return order
    .filter((f) => groups.has(f))
    .map((f) => {
      const g = groups.get(f)!;
      return {
        family: f,
        label: RULE_LABELS[f],
        correct: g.correct,
        total: g.total,
        accuracy: Math.round((g.correct / g.total) * 100),
        avgDifficulty: Number((g.diffSum / g.total).toFixed(2)),
      };
    });
}

export interface SpatialProfileStat {
  taskType: SpatialTaskType;
  label: string;
  subfactorCode: string;
  correct: number;
  total: number;
  accuracy: number;
  avgDifficulty: number;
}

export const SPATIAL_TASK_LABELS: Record<SpatialTaskType, { label: string; subfactorCode: string }> = {
  mental_rotation: { label: 'Mental Rotation (3D Polycubes)', subfactorCode: 'SR' },
  paper_folding: { label: 'Paper Folding & Reflection', subfactorCode: 'Vz' },
  cube_net: { label: 'Cube Surface Unfolding', subfactorCode: 'Vz' },
};

export function summarizeSpatialProfile(trials: SpatialTrialRecord[]): SpatialProfileStat[] {
  const groups = new Map<
    SpatialTaskType,
    { correct: number; total: number; diffSum: number }
  >();

  for (const t of trials) {
    const tt = t.item.taskType;
    const entry = groups.get(tt) ?? { correct: 0, total: 0, diffSum: 0 };
    entry.total += 1;
    if (t.isCorrect) entry.correct += 1;
    entry.diffSum += t.item.difficulty;
    groups.set(tt, entry);
  }

  const order: SpatialTaskType[] = [
    'mental_rotation',
    'paper_folding',
    'cube_net',
  ];

  return order
    .filter((tt) => groups.has(tt))
    .map((tt) => {
      const g = groups.get(tt)!;
      return {
        taskType: tt,
        label: SPATIAL_TASK_LABELS[tt].label,
        subfactorCode: SPATIAL_TASK_LABELS[tt].subfactorCode,
        correct: g.correct,
        total: g.total,
        accuracy: Math.round((g.correct / g.total) * 100),
        avgDifficulty: Number((g.diffSum / g.total).toFixed(2)),
      };
    });
}

export interface WmProfileStat {
  taskType: WmTaskType;
  label: string;
  subfactorCode: string;
  correct: number;
  total: number;
  accuracy: number;
  meanPcuPct: number;
  avgDifficulty: number;
}

export const WM_TASK_LABELS: Record<WmTaskType, { label: string; shortLabel: string; subfactorCode: string }> = {
  operation_span: {
    label: 'Operation Span (OSpan)',
    shortLabel: 'Operation Span (CS)',
    subfactorCode: 'CS',
  },
  symmetry_span: {
    label: 'Symmetry Span (SymSpan)',
    shortLabel: 'Symmetry Span (CS)',
    subfactorCode: 'CS',
  },
  n_back: {
    label: 'Continuous N-Back (Lures)',
    shortLabel: 'N-Back Updating (CU)',
    subfactorCode: 'CU',
  },
  memory_updating: {
    label: 'Oberauer Memory Updating',
    shortLabel: 'Memory Updating (CU)',
    subfactorCode: 'CU',
  },
  spatial_span: {
    label: 'Corsi Spatial Span',
    shortLabel: 'Corsi Span (SS)',
    subfactorCode: 'SS',
  },
};

/**
 * Computes individual Complex Span secondary processing timeout:
 * Timeout = mu_RT + 2.5 * sigma_RT (EngleLab / Unsworth et al. protocol).
 * Falls back to 6500ms baseline until >= 3 valid RTs are recorded, clamped to [3200ms, 9500ms].
 */
export function computeAdaptiveTimeoutMs(observedRtsMs: number[]): number {
  const valid = observedRtsMs.filter((ms) => Number.isFinite(ms) && ms >= 250 && ms <= 15000);
  if (valid.length < 3) return 6500;
  const mean = valid.reduce((sum, x) => sum + x, 0) / valid.length;
  const variance = valid.reduce((sum, x) => sum + (x - mean) ** 2, 0) / valid.length;
  const sd = Math.sqrt(variance);
  const raw = Math.round(mean + 2.5 * sd);
  return Math.max(3200, Math.min(9500, raw));
}

export function summarizeWmProfile(trials: WmTrialRecord[]): WmProfileStat[] {
  const groups = new Map<
    WmTaskType,
    { correct: number; total: number; diffSum: number; pcuSum: number }
  >();

  for (const t of trials) {
    const tt = t.item.taskType;
    const entry = groups.get(tt) ?? { correct: 0, total: 0, diffSum: 0, pcuSum: 0 };
    entry.total += 1;
    if (t.isCorrect) entry.correct += 1;
    entry.diffSum += t.item.difficulty;
    entry.pcuSum += t.response.pcuScore;
    groups.set(tt, entry);
  }

  const order: WmTaskType[] = [
    'operation_span',
    'symmetry_span',
    'n_back',
    'memory_updating',
    'spatial_span',
  ];

  return order
    .filter((tt) => groups.has(tt))
    .map((tt) => {
      const g = groups.get(tt)!;
      return {
        taskType: tt,
        label: WM_TASK_LABELS[tt].label,
        subfactorCode: WM_TASK_LABELS[tt].subfactorCode,
        correct: g.correct,
        total: g.total,
        accuracy: Math.round((g.correct / g.total) * 100),
        meanPcuPct: Math.round((g.pcuSum / g.total) * 100),
        avgDifficulty: Number((g.diffSum / g.total).toFixed(2)),
      };
    });
}

export interface SpeedProfileStat {
  taskType: SpeedTaskType;
  label: string;
  subfactorCode: string;
  correct: number;
  total: number;
  accuracy: number;
  meanAccuracyPct: number;
  medianMetricMs: number;
  avgDifficulty: number;
}

export const SPEED_TASK_LABELS: Record<
  SpeedTaskType,
  { label: string; shortLabel: string; subfactorCode: string }
> = {
  symbol_digit: {
    label: 'Symbol-Digit Coding (SDMT)',
    shortLabel: 'Symbol-Digit (Gs)',
    subfactorCode: 'Gs',
  },
  visual_matching: {
    label: 'Visual Matching & Cancellation',
    shortLabel: 'Visual Matching (Gs)',
    subfactorCode: 'Gs',
  },
  inspection_time: {
    label: 'Visual Inspection Time (Π-Mask)',
    shortLabel: 'Inspection Time (Gt)',
    subfactorCode: 'Gt',
  },
  choice_rt: {
    label: 'Hick Choice Reaction Time',
    shortLabel: 'Choice RT (Gt)',
    subfactorCode: 'Gt',
  },
};

export function summarizeSpeedProfile(trials: SpeedTrialRecord[]): SpeedProfileStat[] {
  const groups = new Map<
    SpeedTaskType,
    { correct: number; total: number; diffSum: number; accSum: number; latencies: number[] }
  >();

  for (const t of trials) {
    const tt = t.item.taskType;
    const entry = groups.get(tt) ?? {
      correct: 0,
      total: 0,
      diffSum: 0,
      accSum: 0,
      latencies: [],
    };
    entry.total += 1;
    if (t.isCorrect) entry.correct += 1;
    entry.diffSum += t.item.difficulty;
    entry.accSum += t.response.accuracyPct;
    entry.latencies.push(t.response.medianLatencyMs);
    groups.set(tt, entry);
  }

  const order: SpeedTaskType[] = [
    'symbol_digit',
    'visual_matching',
    'inspection_time',
    'choice_rt',
  ];

  return order
    .filter((tt) => groups.has(tt))
    .map((tt) => {
      const g = groups.get(tt)!;
      return {
        taskType: tt,
        label: SPEED_TASK_LABELS[tt].label,
        subfactorCode: SPEED_TASK_LABELS[tt].subfactorCode,
        correct: g.correct,
        total: g.total,
        accuracy: Math.round((g.correct / g.total) * 100),
        meanAccuracyPct: Math.round(g.accSum / g.total),
        medianMetricMs: computeMedian(g.latencies),
        avgDifficulty: Number((g.diffSum / g.total).toFixed(2)),
      };
    });
}

export interface QuantProfileStat {
  taskType: QuantTaskType;
  label: string;
  subfactorCode: string;
  correct: number;
  total: number;
  accuracy: number;
  avgDifficulty: number;
}

export const QUANT_TASK_LABELS: Record<
  QuantTaskType,
  { label: string; shortLabel: string; subfactorCode: string }
> = {
  number_series: {
    label: 'Number Series & Sequences',
    shortLabel: 'Number Series (RG)',
    subfactorCode: 'RG',
  },
  figure_weights: {
    label: 'Figure Weights (Balance Scales)',
    shortLabel: 'Figure Weights (RQ)',
    subfactorCode: 'RQ',
  },
  algebra_word: {
    label: 'Formalized Algebra Problems (AGen)',
    shortLabel: 'Algebra Reasoning (RQ)',
    subfactorCode: 'RQ',
  },
};

export function summarizeQuantProfile(trials: QuantTrialRecord[]): QuantProfileStat[] {
  const groups = new Map<
    QuantTaskType,
    { correct: number; total: number; diffSum: number }
  >();

  for (const t of trials) {
    const tt = t.item.taskType;
    const entry = groups.get(tt) ?? { correct: 0, total: 0, diffSum: 0 };
    entry.total += 1;
    if (t.isCorrect) entry.correct += 1;
    entry.diffSum += t.item.difficulty;
    groups.set(tt, entry);
  }

  const order: QuantTaskType[] = ['number_series', 'figure_weights', 'algebra_word'];

  return order
    .filter((tt) => groups.has(tt))
    .map((tt) => {
      const g = groups.get(tt)!;
      return {
        taskType: tt,
        label: QUANT_TASK_LABELS[tt].label,
        subfactorCode: QUANT_TASK_LABELS[tt].subfactorCode,
        correct: g.correct,
        total: g.total,
        accuracy: Math.round((g.correct / g.total) * 100),
        avgDifficulty: Number((g.diffSum / g.total).toFixed(2)),
      };
    });
}

export function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }
  return Math.round(sorted[mid]);
}

export function formatOrdinal(percentile: number): string {
  const rounded = Math.round(percentile);
  const mod100 = rounded % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${percentile.toFixed(1)}th`;
  switch (rounded % 10) {
    case 1:
      return `${percentile.toFixed(1)}st`;
    case 2:
      return `${percentile.toFixed(1)}nd`;
    case 3:
      return `${percentile.toFixed(1)}rd`;
    default:
      return `${percentile.toFixed(1)}th`;
  }
}
