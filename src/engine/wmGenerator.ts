import { difficultyToTier, tierToBaseDifficulty } from './psychometrics';
import type {
  CorsiBlock,
  MemoryUpdatingOp,
  MemoryUpdatingStimulus,
  NBackStep,
  NBackStimulus,
  OperationSpanStep,
  OperationSpanStimulus,
  SpatialSpanStimulus,
  SymmetrySpanStep,
  SymmetrySpanStimulus,
  WmItem,
  WmResponseSummary,
  WmSubfactor,
  WmTaskFilter,
  WmTaskType,
} from './types';

// Deterministic Mulberry32 PRNG
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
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
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Strict consonant alphabet excluding vowels (A, E, I, O, U) and Y to prevent chunking into words
export const WM_CONSONANTS = [
  'B',
  'C',
  'D',
  'F',
  'G',
  'H',
  'J',
  'K',
  'L',
  'M',
  'N',
  'P',
  'Q',
  'R',
  'S',
  'T',
  'V',
  'W',
  'X',
  'Z',
] as const;

export const NBACK_ALPHABET = [
  'B',
  'C',
  'F',
  'H',
  'J',
  'K',
  'L',
  'M',
  'P',
  'Q',
  'R',
  'T',
  'V',
  'X',
] as const;

const ALL_WM_TASKS: WmTaskType[] = [
  'operation_span',
  'symmetry_span',
  'n_back',
  'memory_updating',
  'spatial_span',
];

export function selectWmTaskForTrial(
  trialIndex: number,
  filter: WmTaskFilter,
  seedBase: number
): WmTaskType {
  if (filter !== 'all') return filter;
  const rng = createRng(seedBase ^ (Math.floor(trialIndex / ALL_WM_TASKS.length) * 0x9e3779b1));
  const cycle = shuffle(rng, ALL_WM_TASKS);
  return cycle[trialIndex % ALL_WM_TASKS.length];
}

// =========================================================================
// 1A. OPERATION SPAN (OSpan) — Complex Span (EngleLab / Aospan)
// =========================================================================

function generateConsonantSequence(rng: () => number, length: number): string[] {
  for (let attempt = 0; attempt < 120; attempt++) {
    const seq: string[] = [];
    const used = new Set<string>();
    let ok = true;
    for (let i = 0; i < length; i++) {
      const candidates = WM_CONSONANTS.filter((ch) => {
        if (used.has(ch)) return false;
        if (seq.length > 0) {
          const prevCode = seq[seq.length - 1].charCodeAt(0);
          if (Math.abs(ch.charCodeAt(0) - prevCode) <= 1) return false;
        }
        return true;
      });
      if (candidates.length === 0) {
        ok = false;
        break;
      }
      const chosen = pick(rng, candidates);
      seq.push(chosen);
      used.add(chosen);
    }
    if (ok) return seq;
  }
  // Guaranteed non-adjacent fallback
  return ['B', 'F', 'K', 'P', 'T', 'X', 'Z'].slice(0, length);
}

function generateArithmeticStep(
  rng: () => number,
  shouldBeTrue: boolean,
  tier: number
): Omit<OperationSpanStep, 'token'> {
  const minFactor = tier >= 5 ? 3 : 2;
  const maxFactor = tier >= 3 ? 9 : 7;

  let a = randInt(rng, minFactor, maxFactor);
  let b = randInt(rng, minFactor, maxFactor);
  const product = a * b;
  const op: '+' | '-' = product > 10 && rng() < 0.5 ? '-' : '+';
  const maxC = op === '-' ? Math.min(9, product - 3) : 9;
  const c = randInt(rng, 1, Math.max(1, maxC));
  const trueResult = op === '+' ? product + c : product - c;

  let displayedResult = trueResult;
  if (!shouldBeTrue) {
    // False 50%: true +/- {1, 2}, keeping result strictly positive and varying parity
    const offsets = [-2, -1, 1, 2].filter((d) => trueResult + d > 0);
    const offset = pick(rng, offsets);
    displayedResult = trueResult + offset;
  }

  const opSymbol = op === '+' ? '+' : '−';
  const equation = `(${a} × ${b}) ${opSymbol} ${c} = ${displayedResult}`;

  return {
    equation,
    trueResult,
    displayedResult,
    isEquationCorrect: shouldBeTrue,
  };
}

export function generateOperationSpanStimulus(tier: number, seed: number): OperationSpanStimulus {
  const rng = createRng(seed);
  // Set size k in [2, 7] mapped smoothly across Tiers 0..11
  const setSizeTable = [2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7];
  const setSize = setSizeTable[Math.max(0, Math.min(11, tier))];

  const tokens = generateConsonantSequence(rng, setSize);

  // Balanced 50/50 truth schedule across the set
  const trueCount = Math.floor(setSize / 2) + (setSize % 2 === 1 && rng() < 0.5 ? 1 : 0);
  const truthFlags: boolean[] = [];
  for (let i = 0; i < setSize; i++) {
    truthFlags.push(i < trueCount);
  }
  const shuffledTruth = shuffle(rng, truthFlags);

  const steps: OperationSpanStep[] = tokens.map((token, idx) => ({
    ...generateArithmeticStep(rng, shuffledTruth[idx], tier),
    token,
  }));

  // 12-consonant recall pool containing all targets + distractors, sorted alphabetically
  const targetSet = new Set(tokens);
  const distractorPool = shuffle(
    rng,
    WM_CONSONANTS.filter((ch) => !targetSet.has(ch))
  );
  const recallPool = [...tokens, ...distractorPool.slice(0, 12 - setSize)].sort();

  return {
    kind: 'operation_span',
    setSize,
    steps,
    recallPool,
  };
}

// =========================================================================
// 1B. SYMMETRY SPAN (SymSpan) — Spatial Complex Span (EngleLab)
// =========================================================================

export function isGridVerticallySymmetric(grid: boolean[][]): boolean {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < Math.floor(cols / 2); c++) {
      if (grid[r][c] !== grid[r][cols - 1 - c]) return false;
    }
  }
  return true;
}

function generateSymmetryMatrix(
  rng: () => number,
  shouldBeSymmetric: boolean
): { grid: boolean[][]; flippedCells: [number, number][] } {
  const size = 8;
  const half = 4;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  // Build coherent patterned half-grid (11 to 15 filled cells on left half)
  const leftCells: [number, number][] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < half; c++) {
      leftCells.push([r, c]);
    }
  }
  const shuffledLeft = shuffle(rng, leftCells);
  const fillCount = randInt(rng, 11, 15);
  for (let i = 0; i < fillCount; i++) {
    const [r, c] = shuffledLeft[i];
    grid[r][c] = true;
    grid[r][size - 1 - c] = true;
  }

  const flippedCells: [number, number][] = [];
  if (!shouldBeSymmetric) {
    // Invert exactly 2 to 3 cells on the right half (columns 4..7)
    const rightCells: [number, number][] = [];
    for (let r = 0; r < size; r++) {
      for (let c = half; c < size; c++) {
        rightCells.push([r, c]);
      }
    }
    const candidates = shuffle(rng, rightCells);
    const flipCount = randInt(rng, 2, 3);
    for (let i = 0; i < flipCount; i++) {
      const [r, c] = candidates[i];
      grid[r][c] = !grid[r][c];
      flippedCells.push([r, c]);
    }
  }

  return { grid, flippedCells };
}

function generateSpatialCellSequence(
  rng: () => number,
  length: number,
  gridSize = 4
): [number, number][] {
  const allCells: [number, number][] = [];
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      allCells.push([r, c]);
    }
  }

  for (let attempt = 0; attempt < 160; attempt++) {
    const seq: [number, number][] = [];
    const used = new Set<string>();
    let ok = true;
    for (let i = 0; i < length; i++) {
      const candidates = allCells.filter(([r, c]) => {
        if (used.has(`${r},${c}`)) return false;
        if (seq.length > 0) {
          const [pr, pc] = seq[seq.length - 1];
          // No consecutive orthogonal OR diagonal adjacent steps (Chebyshev distance >= 2)
          if (Math.max(Math.abs(r - pr), Math.abs(c - pc)) < 2) return false;
        }
        return true;
      });
      if (candidates.length === 0) {
        ok = false;
        break;
      }
      const chosen = pick(rng, candidates);
      seq.push(chosen);
      used.add(`${chosen[0]},${chosen[1]}`);
    }
    if (ok) return seq;
  }

  return (
    [
      [0, 0],
      [2, 3],
      [0, 2],
      [3, 0],
      [1, 3],
      [3, 2],
    ] as [number, number][]
  ).slice(0, length);
}

export function generateSymmetrySpanStimulus(tier: number, seed: number): SymmetrySpanStimulus {
  const rng = createRng(seed);
  // Set size k in [2, 6]
  const setSizeTable = [2, 2, 3, 3, 3, 4, 4, 5, 5, 5, 6, 6];
  const setSize = setSizeTable[Math.max(0, Math.min(11, tier))];

  const cells = generateSpatialCellSequence(rng, setSize, 4);
  const symCount = Math.floor(setSize / 2) + (setSize % 2 === 1 && rng() < 0.5 ? 1 : 0);
  const symFlags = shuffle(
    rng,
    Array.from({ length: setSize }, (_, i) => i < symCount)
  );

  const steps: SymmetrySpanStep[] = cells.map((targetCell, idx) => {
    const { grid, flippedCells } = generateSymmetryMatrix(rng, symFlags[idx]);
    return {
      grid,
      isSymmetric: symFlags[idx],
      flippedCells,
      targetCell,
    };
  });

  return {
    kind: 'symmetry_span',
    setSize,
    gridSize: 4,
    steps,
  };
}

// =========================================================================
// 2A. CONTINUOUS N-BACK WITH (N-1)/(N+1) LURES
// =========================================================================

export function generateNBackStimulus(tier: number, seed: number): NBackStimulus {
  const rng = createRng(seed);

  let n = 2;
  let sequenceLength = 10;
  let stepDurationMs = 2300;
  if (tier <= 2) {
    n = 1;
    sequenceLength = 9;
    stepDurationMs = 2600;
  } else if (tier <= 4) {
    n = 2;
    sequenceLength = 10;
    stepDurationMs = 2500;
  } else if (tier <= 6) {
    n = 2;
    sequenceLength = 11;
    stepDurationMs = 2300;
  } else if (tier <= 9) {
    n = 3;
    sequenceLength = 13;
    stepDurationMs = 2200;
  } else {
    n = 4;
    sequenceLength = 15;
    stepDurationMs = 2100;
  }

  const scorableIndices: number[] = [];
  for (let i = n; i < sequenceLength; i++) {
    scorableIndices.push(i);
  }

  // Enforce P(target) ≈ 0.30 across scorable positions
  const targetGoal = Math.max(2, Math.round(scorableIndices.length * 0.3));
  const targetIdxSet = new Set(shuffle(rng, scorableIndices).slice(0, targetGoal));

  // Choose non-target scorable positions eligible to host (N-1)-back or (N+1)-back lures
  const nonTargetScorable = scorableIndices.filter(
    (idx) => !targetIdxSet.has(idx) && (n >= 2 || idx >= n + 1)
  );
  const lureGoal = Math.min(
    nonTargetScorable.length,
    Math.max(2, Math.round(scorableIndices.length * 0.25))
  );
  const preferredLureIdxSet = new Set(shuffle(rng, nonTargetScorable).slice(0, lureGoal));

  const letters: string[] = [];
  const steps: NBackStep[] = [];
  let luresPlaced = 0;

  for (let i = 0; i < sequenceLength; i++) {
    if (i < n) {
      // Initial warmup stimuli — keep distinct so early lures are unambiguous
      const pool = NBACK_ALPHABET.filter((ch) => !letters.includes(ch));
      const ch = pick(rng, pool.length > 0 ? pool : NBACK_ALPHABET);
      letters.push(ch);
      steps.push({ index: i, letter: ch, isTarget: false, lureType: 'none' });
      continue;
    }

    const nBackLetter = letters[i - n];

    if (targetIdxSet.has(i)) {
      letters.push(nBackLetter);
      steps.push({ index: i, letter: nBackLetter, isTarget: true, lureType: 'none' });
      continue;
    }

    const remainingNonTargetSlots = nonTargetScorable.filter((idx) => idx >= i).length;
    const shouldTryLure =
      luresPlaced < lureGoal &&
      (preferredLureIdxSet.has(i) || lureGoal - luresPlaced >= remainingNonTargetSlots);

    if (shouldTryLure) {
      const lureCandidates: { letter: string; type: 'n_minus_1' | 'n_plus_1' }[] = [];
      if (n >= 2 && i - (n - 1) >= 0 && letters[i - (n - 1)] !== nBackLetter) {
        lureCandidates.push({ letter: letters[i - (n - 1)], type: 'n_minus_1' });
      }
      if (i - (n + 1) >= 0 && letters[i - (n + 1)] !== nBackLetter) {
        lureCandidates.push({ letter: letters[i - (n + 1)], type: 'n_plus_1' });
      }
      if (lureCandidates.length > 0) {
        const chosenLure = pick(rng, lureCandidates);
        letters.push(chosenLure.letter);
        steps.push({
          index: i,
          letter: chosenLure.letter,
          isTarget: false,
          lureType: chosenLure.type,
        });
        luresPlaced += 1;
        continue;
      }
    }

    // Standard foil: avoid matching N-back, (N-1)-back, and (N+1)-back
    const forbidden = new Set<string>([nBackLetter]);
    if (n >= 2 && i - (n - 1) >= 0) forbidden.add(letters[i - (n - 1)]);
    if (i - (n + 1) >= 0) forbidden.add(letters[i - (n + 1)]);
    if (i >= 1) forbidden.add(letters[i - 1]);

    const cleanPool = NBACK_ALPHABET.filter((ch) => !forbidden.has(ch));
    const ch = pick(rng, cleanPool.length > 0 ? cleanPool : NBACK_ALPHABET.filter((c) => c !== nBackLetter));
    letters.push(ch);
    steps.push({ index: i, letter: ch, isTarget: false, lureType: 'none' });
  }

  return {
    kind: 'n_back',
    n,
    sequenceLength,
    targetCount: steps.filter((s) => s.isTarget).length,
    lureCount: steps.filter((s) => s.lureType !== 'none').length,
    stepDurationMs,
    steps,
  };
}

// =========================================================================
// 2B. OBERAUER MEMORY UPDATING (MU)
// =========================================================================

export function generateMemoryUpdatingStimulus(
  tier: number,
  seed: number
): MemoryUpdatingStimulus {
  const rng = createRng(seed);

  let boxCount = 3;
  let opCount = 4;
  let maxDelta = 3;
  let stepDurationMs = 1800;

  if (tier <= 1) {
    boxCount = 2;
    opCount = 3;
    maxDelta = 3;
    stepDurationMs = 2100;
  } else if (tier <= 3) {
    boxCount = 3;
    opCount = 3;
    maxDelta = 3;
    stepDurationMs = 2000;
  } else if (tier <= 5) {
    boxCount = 3;
    opCount = 4;
    maxDelta = 4;
    stepDurationMs = 1850;
  } else if (tier <= 7) {
    boxCount = 4;
    opCount = 5;
    maxDelta = 4;
    stepDurationMs = 1750;
  } else if (tier <= 9) {
    boxCount = 4;
    opCount = 6;
    maxDelta = 5;
    stepDurationMs = 1650;
  } else {
    boxCount = 5;
    opCount = 7;
    maxDelta = 5;
    stepDurationMs = 1550;
  }

  const digits = shuffle(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const initialValues = digits.slice(0, boxCount);
  const running = [...initialValues];
  const operations: MemoryUpdatingOp[] = [];

  let prevBox = -1;
  // Ensure every box gets updated at least once when opCount >= boxCount
  const mustVisit = shuffle(
    rng,
    Array.from({ length: boxCount }, (_, i) => i)
  );

  for (let i = 0; i < opCount; i++) {
    let boxIndex: number;
    if (i < mustVisit.length && mustVisit[i] !== prevBox) {
      boxIndex = mustVisit[i];
    } else {
      const boxCandidates = Array.from({ length: boxCount }, (_, idx) => idx).filter(
        (idx) => idx !== prevBox
      );
      boxIndex = pick(rng, boxCandidates);
    }
    prevBox = boxIndex;

    const current = running[boxIndex];
    const validDeltas: number[] = [];
    for (let d = -maxDelta; d <= maxDelta; d++) {
      if (d === 0) continue;
      const nextVal = current + d;
      if (nextVal >= 1 && nextVal <= 9) {
        validDeltas.push(d);
      }
    }
    const delta = pick(rng, validDeltas);
    const valueAfter = current + delta;
    running[boxIndex] = valueAfter;
    operations.push({ boxIndex, delta, valueAfter });
  }

  return {
    kind: 'memory_updating',
    boxCount,
    initialValues,
    operations,
    finalValues: running,
    stepDurationMs,
  };
}

// =========================================================================
// 3. SPATIAL SPAN / CORSI PATH UPDATING (Non-Crossing, Min Euclidean d > δ)
// =========================================================================

function dist2D(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function orientation(
  p: { x: number; y: number },
  q: { x: number; y: number },
  r: { x: number; y: number }
): number {
  const val = (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y);
  if (Math.abs(val) < 1e-9) return 0;
  return val > 0 ? 1 : 2;
}

export function segmentsProperlyIntersect(
  p1: { x: number; y: number },
  q1: { x: number; y: number },
  p2: { x: number; y: number },
  q2: { x: number; y: number }
): boolean {
  // Ignore shared endpoints (consecutive path segments share a vertex)
  const shareEndpoint =
    (p1.x === p2.x && p1.y === p2.y) ||
    (p1.x === q2.x && p1.y === q2.y) ||
    (q1.x === p2.x && q1.y === p2.y) ||
    (q1.x === q2.x && q1.y === q2.y);
  if (shareEndpoint) return false;

  const o1 = orientation(p1, q1, p2);
  const o2 = orientation(p1, q1, q2);
  const o3 = orientation(p2, q2, p1);
  const o4 = orientation(p2, q2, q1);
  return o1 !== o2 && o3 !== o4;
}

export function countPathCrossings(blocks: CorsiBlock[], sequence: number[]): number {
  let crossings = 0;
  for (let i = 0; i < sequence.length - 1; i++) {
    const a1 = blocks[sequence[i]];
    const a2 = blocks[sequence[i + 1]];
    for (let j = i + 2; j < sequence.length - 1; j++) {
      const b1 = blocks[sequence[j]];
      const b2 = blocks[sequence[j + 1]];
      if (segmentsProperlyIntersect(a1, a2, b1, b2)) {
        crossings += 1;
      }
    }
  }
  return crossings;
}

function generateCorsiBoard(rng: () => number): CorsiBlock[] {
  // 9 non-overlapping blocks seeded from an irregular 3x3 spatial lattice with strict clearance
  const baseAnchors: [number, number][] = [
    [0.18, 0.19],
    [0.50, 0.16],
    [0.82, 0.21],
    [0.16, 0.51],
    [0.49, 0.49],
    [0.83, 0.52],
    [0.20, 0.83],
    [0.52, 0.84],
    [0.81, 0.80],
  ];

  const blocks: CorsiBlock[] = [];
  for (let i = 0; i < baseAnchors.length; i++) {
    const [bx, by] = baseAnchors[i];
    let placed = false;
    for (let attempt = 0; attempt < 40; attempt++) {
      const x = Number(Math.max(0.11, Math.min(0.89, bx + (rng() - 0.5) * 0.11)).toFixed(3));
      const y = Number(Math.max(0.12, Math.min(0.88, by + (rng() - 0.5) * 0.11)).toFixed(3));
      if (blocks.every((other) => dist2D({ x, y }, other) >= 0.22)) {
        blocks.push({ id: i, x, y });
        placed = true;
        break;
      }
    }
    if (!placed) {
      blocks.push({ id: i, x: bx, y: by });
    }
  }
  return blocks;
}

export const CORSI_MIN_STEP_DELTA = 0.26;

export function generateSpatialSpanStimulus(tier: number, seed: number): SpatialSpanStimulus {
  const rng = createRng(seed);
  const blocks = generateCorsiBoard(rng);

  // Span length k in [3, 8]; tiers >= 7 switch to Backward Corsi for executive reordering load
  const lengthTable = [3, 3, 4, 4, 5, 5, 6, 5, 6, 6, 7, 8];
  const spanLength = lengthTable[Math.max(0, Math.min(11, tier))];
  const direction: 'forward' | 'backward' = tier >= 7 ? 'backward' : 'forward';
  const stepDurationMs = tier >= 8 ? 780 : 880;

  let bestSeq: number[] = [];
  let bestCrossings = Infinity;
  let bestMinDist = 0;

  const ids = blocks.map((b) => b.id);

  for (let attempt = 0; attempt < 300; attempt++) {
    const candidate = shuffle(rng, ids).slice(0, spanLength);
    let minStepDist = Infinity;
    for (let i = 0; i < candidate.length - 1; i++) {
      const d = dist2D(blocks[candidate[i]], blocks[candidate[i + 1]]);
      if (d < minStepDist) minStepDist = d;
    }
    if (minStepDist < CORSI_MIN_STEP_DELTA) continue;

    const crossings = countPathCrossings(blocks, candidate);
    if (
      crossings < bestCrossings ||
      (crossings === bestCrossings && minStepDist > bestMinDist)
    ) {
      bestSeq = candidate;
      bestCrossings = crossings;
      bestMinDist = minStepDist;
      if (crossings === 0 && minStepDist >= 0.34) break;
    }
  }

  if (bestSeq.length === 0) {
    bestSeq = shuffle(rng, ids).slice(0, spanLength);
    bestCrossings = countPathCrossings(blocks, bestSeq);
    bestMinDist = Infinity;
    for (let i = 0; i < bestSeq.length - 1; i++) {
      bestMinDist = Math.min(bestMinDist, dist2D(blocks[bestSeq[i]], blocks[bestSeq[i + 1]]));
    }
  }

  const expectedOrder = direction === 'backward' ? [...bestSeq].reverse() : [...bestSeq];

  return {
    kind: 'spatial_span',
    blocks,
    sequence: bestSeq,
    expectedOrder,
    direction,
    minStepDistance: Number(bestMinDist.toFixed(3)),
    crossingCount: bestCrossings,
    stepDurationMs,
  };
}

// =========================================================================
// UNIFIED Gwm PROCEDURAL ITEM FACTORY
// =========================================================================

export function generateWmItem(
  targetDifficulty: number,
  seed: number,
  forcedTaskType?: WmTaskType
): WmItem {
  const tier = difficultyToTier(targetDifficulty);
  const baseB = tierToBaseDifficulty(tier);
  const rng = createRng(seed ^ 0x51f15e1d);
  const jitter = (rng() - 0.5) * 0.14;
  const difficulty = Number(Math.max(-2.6, Math.min(3.0, baseB + jitter)).toFixed(2));
  const discrimination = Number((1.2 + Math.min(0.55, tier * 0.045)).toFixed(2));

  const taskType: WmTaskType = forcedTaskType ?? pick(rng, ALL_WM_TASKS);
  let subfactor: WmSubfactor = 'CS';
  let guessing = 0.04;
  let prompt = '';
  let specificationSummary: string[] = [];

  if (taskType === 'operation_span') {
    const stimulus = generateOperationSpanStimulus(tier, seed + 101);
    subfactor = 'CS';
    guessing = 0.04;
    prompt = `Alternate True/False arithmetic verifications with memorizing ${stimulus.setSize} consonants in exact serial order.`;
    specificationSummary = [
      `Complex Span (OSpan · EngleLab paradigm) with set size k = ${stimulus.setSize} interleaved arithmetic + consonant pairs.`,
      `Secondary equations constrained to (a × b) ± c = d with a, b, c ∈ [1, 9] and 50% false offsets of ±1 or ±2.`,
      `Target sequence (${stimulus.steps.map((s) => s.token).join(' → ')}) excludes vowels and alphabetically adjacent consecutive letters.`,
    ];
    return {
      id: `gwm-ospan-t${tier}-${seed.toString(36)}`,
      seed,
      tier,
      difficulty,
      discrimination,
      guessing,
      taskType,
      subfactor,
      prompt,
      specificationSummary,
      stimulus,
    };
  }

  if (taskType === 'symmetry_span') {
    const stimulus = generateSymmetrySpanStimulus(tier, seed + 211);
    subfactor = 'CS';
    guessing = 0.04;
    prompt = `Judge whether each 8×8 grid is vertically symmetrical while remembering ${stimulus.setSize} highlighted 4×4 locations in order.`;
    specificationSummary = [
      `Spatial Complex Span (SymSpan) with set size k = ${stimulus.setSize} interleaved 8×8 symmetry judgments and 4×4 cell targets.`,
      `Asymmetrical distractors invert 2–3 cells on one half while preserving global pixel density.`,
      `Consecutive target coordinates enforce Chebyshev distance ≥ 2 (no orthogonal or diagonal adjacency) to prevent perceptual chunking.`,
    ];
    return {
      id: `gwm-symspan-t${tier}-${seed.toString(36)}`,
      seed,
      tier,
      difficulty,
      discrimination,
      guessing,
      taskType,
      subfactor,
      prompt,
      specificationSummary,
      stimulus,
    };
  }

  if (taskType === 'n_back') {
    const stimulus = generateNBackStimulus(tier, seed + 307);
    subfactor = 'CU';
    guessing = 0.12;
    prompt = `Press Match whenever the current letter matches the letter shown ${stimulus.n} step${stimulus.n === 1 ? '' : 's'} earlier (${stimulus.n}-Back).`;
    specificationSummary = [
      `Continuous ${stimulus.n}-Back stream of length L = ${stimulus.sequenceLength} with ${stimulus.targetCount} exact targets (P ≈ 0.30).`,
      `Contains ${stimulus.lureCount} interference lure${stimulus.lureCount === 1 ? '' : 's'} at (N−1)-back or (N+1)-back positions to test familiarity inhibition.`,
      `Sequence: ${stimulus.steps.map((s) => (s.isTarget ? `[${s.letter}*]` : s.lureType !== 'none' ? `${s.letter}!` : s.letter)).join(' ')}.`,
    ];
    return {
      id: `gwm-nback-t${tier}-${seed.toString(36)}`,
      seed,
      tier,
      difficulty,
      discrimination,
      guessing,
      taskType,
      subfactor,
      prompt,
      specificationSummary,
      stimulus,
    };
  }

  if (taskType === 'memory_updating') {
    const stimulus = generateMemoryUpdatingStimulus(tier, seed + 409);
    subfactor = 'CU';
    guessing = 0.05;
    prompt = `Track the starting digit in each of the ${stimulus.boxCount} boxes through ${stimulus.operations.length} sequential arithmetic updates, then report the final digits.`;
    specificationSummary = [
      `Oberauer Memory Updating (MU) across ${stimulus.boxCount} spatial frames initialized to [${stimulus.initialValues.join(', ')}].`,
      `${stimulus.operations.length} alternating arithmetic operations (no consecutive updates to the same box) constrained strictly to [1, 9].`,
      `Ground-truth final box states: [${stimulus.finalValues.join(', ')}].`,
    ];
    return {
      id: `gwm-mu-t${tier}-${seed.toString(36)}`,
      seed,
      tier,
      difficulty,
      discrimination,
      guessing,
      taskType,
      subfactor,
      prompt,
      specificationSummary,
      stimulus,
    };
  }

  // Default / spatial_span
  const stimulus = generateSpatialSpanStimulus(tier, seed + 503);
  subfactor = 'SS';
  guessing = 0.04;
  prompt =
    stimulus.direction === 'backward'
      ? `Watch the ${stimulus.sequence.length}-block spatial path, then reproduce the blocks in REVERSE order.`
      : `Watch the ${stimulus.sequence.length}-block spatial path, then reproduce the blocks in the exact forward order.`;
  specificationSummary = [
    `Corsi Spatial Span (${stimulus.direction === 'backward' ? 'Backward Executive Reordering' : 'Forward Serial Recall'}) of length k = ${stimulus.sequence.length} on a 9-block irregular canvas.`,
    `Path validated with min step clearance d_min = ${stimulus.minStepDistance.toFixed(2)} (> ${CORSI_MIN_STEP_DELTA}) and ${stimulus.crossingCount} path crossing${stimulus.crossingCount === 1 ? '' : 's'}.`,
    `Expected ${stimulus.direction} tap order (1-indexed blocks): ${stimulus.expectedOrder.map((id) => `#${id + 1}`).join(' → ')}.`,
  ];
  return {
    id: `gwm-corsi-t${tier}-${seed.toString(36)}`,
    seed,
    tier,
    difficulty,
    discrimination,
    guessing,
    taskType: 'spatial_span',
    subfactor,
    prompt,
    specificationSummary,
    stimulus,
  };
}

// =========================================================================
// AUTOMATED WORKING MEMORY SCORING (PCU, AU, Lure Rejection & IRT Outcome)
// =========================================================================

export function scoreSerialRecall<T>(
  expected: readonly T[],
  recalled: readonly (T | null)[],
  eq: (a: T, b: T) => boolean = (a, b) => a === b
): { exactMatches: number; pcuScore: number; auScore: number } {
  const total = expected.length;
  if (total === 0) return { exactMatches: 0, pcuScore: 0, auScore: 0 };
  let exactMatches = 0;
  for (let i = 0; i < total; i++) {
    const val = recalled[i];
    if (val !== null && val !== undefined && eq(expected[i], val)) {
      exactMatches += 1;
    }
  }
  const pcuScore = Number((exactMatches / total).toFixed(3));
  const auScore = exactMatches === total ? 1 : 0;
  return { exactMatches, pcuScore, auScore };
}

export function scoreOperationSpan(
  stimulus: OperationSpanStimulus,
  recalledTokens: (string | null)[],
  processingCorrect: number,
  speedErrors: number,
  processingRtsMs: number[]
): WmResponseSummary {
  const expected = stimulus.steps.map((s) => s.token);
  const { exactMatches, pcuScore, auScore } = scoreSerialRecall(expected, recalledTokens);
  const processingAccuracy = Number((processingCorrect / stimulus.setSize).toFixed(3));
  const minProcAcc = stimulus.setSize <= 2 ? 0.5 : 0.74;
  const recallThreshold = stimulus.setSize <= 4 ? 1.0 : 0.8;
  const isCorrect = pcuScore >= recallThreshold && processingAccuracy >= minProcAcc;

  return {
    isCorrect,
    pcuScore,
    auScore,
    processingAccuracy,
    speedErrors,
    processingRtsMs,
    expectedLabel: expected.join(' → '),
    recalledLabel: recalledTokens.map((t) => t ?? '—').join(' → '),
    detailNote: `PCU ${Math.round(pcuScore * 100)}% (${exactMatches}/${stimulus.setSize}) · AU ${auScore} · Math ${processingCorrect}/${stimulus.setSize}${speedErrors > 0 ? ` (${speedErrors} timeout)` : ''}`,
  };
}

export function scoreSymmetrySpan(
  stimulus: SymmetrySpanStimulus,
  recalledCells: ([number, number] | null)[],
  processingCorrect: number,
  speedErrors: number,
  processingRtsMs: number[]
): WmResponseSummary {
  const expected = stimulus.steps.map((s) => s.targetCell);
  const { exactMatches, pcuScore, auScore } = scoreSerialRecall(
    expected,
    recalledCells,
    (a, b) => a[0] === b[0] && a[1] === b[1]
  );
  const processingAccuracy = Number((processingCorrect / stimulus.setSize).toFixed(3));
  const minProcAcc = stimulus.setSize <= 2 ? 0.5 : 0.74;
  const recallThreshold = stimulus.setSize <= 4 ? 1.0 : 0.8;
  const isCorrect = pcuScore >= recallThreshold && processingAccuracy >= minProcAcc;

  const fmtCell = (c: [number, number] | null) => (c ? `R${c[0] + 1}C${c[1] + 1}` : '—');
  return {
    isCorrect,
    pcuScore,
    auScore,
    processingAccuracy,
    speedErrors,
    processingRtsMs,
    expectedLabel: expected.map(fmtCell).join(' → '),
    recalledLabel: recalledCells.map(fmtCell).join(' → '),
    detailNote: `PCU ${Math.round(pcuScore * 100)}% (${exactMatches}/${stimulus.setSize}) · AU ${auScore} · Symmetry ${processingCorrect}/${stimulus.setSize}${speedErrors > 0 ? ` (${speedErrors} timeout)` : ''}`,
  };
}

export function scoreNBack(
  stimulus: NBackStimulus,
  pressedMatchByStep: boolean[]
): WmResponseSummary {
  let scorable = 0;
  let correctDecisions = 0;
  let hits = 0;
  let totalTargets = 0;
  let falseAlarms = 0;
  let lureTotal = 0;
  let lureRejections = 0;

  for (let i = stimulus.n; i < stimulus.steps.length; i++) {
    const step = stimulus.steps[i];
    const pressed = Boolean(pressedMatchByStep[i]);
    scorable += 1;
    if (step.isTarget) {
      totalTargets += 1;
      if (pressed) {
        hits += 1;
        correctDecisions += 1;
      }
    } else {
      if (step.lureType !== 'none') {
        lureTotal += 1;
        if (!pressed) lureRejections += 1;
      }
      if (!pressed) {
        correctDecisions += 1;
      } else {
        falseAlarms += 1;
      }
    }
  }

  const pcuScore = scorable > 0 ? Number((correctDecisions / scorable).toFixed(3)) : 0;
  const auScore = scorable > 0 && correctDecisions === scorable ? 1 : 0;
  const hitRate = totalTargets > 0 ? hits / totalTargets : 1;
  const isCorrect = pcuScore >= 0.8 && hitRate >= 0.5 && falseAlarms <= 1;

  return {
    isCorrect,
    pcuScore,
    auScore,
    processingAccuracy: pcuScore,
    speedErrors: 0,
    lureRejections,
    lureTotal,
    processingRtsMs: [],
    expectedLabel: `${totalTargets} targets (${stimulus.n}-back)`,
    recalledLabel: `${hits}/${totalTargets} hits · ${falseAlarms} FA`,
    detailNote: `Accuracy ${Math.round(pcuScore * 100)}% (${correctDecisions}/${scorable}) · Hits ${hits}/${totalTargets} · Lures rejected ${lureRejections}/${lureTotal}`,
  };
}

export function scoreMemoryUpdating(
  stimulus: MemoryUpdatingStimulus,
  recalledValues: (number | null)[]
): WmResponseSummary {
  const { exactMatches, pcuScore, auScore } = scoreSerialRecall(
    stimulus.finalValues,
    recalledValues
  );
  // 100% exact for 2..4 boxes; at least 4/5 (80%) for 5 boxes
  const isCorrect = pcuScore >= 0.8;

  return {
    isCorrect,
    pcuScore,
    auScore,
    processingAccuracy: null,
    speedErrors: 0,
    processingRtsMs: [],
    expectedLabel: stimulus.finalValues.join(' · '),
    recalledLabel: recalledValues.map((v) => (v === null ? '—' : String(v))).join(' · '),
    detailNote: `PCU ${Math.round(pcuScore * 100)}% (${exactMatches}/${stimulus.boxCount} boxes exact) · AU ${auScore}`,
  };
}

export function scoreSpatialSpan(
  stimulus: SpatialSpanStimulus,
  recalledBlockIds: (number | null)[]
): WmResponseSummary {
  const { exactMatches, pcuScore, auScore } = scoreSerialRecall(
    stimulus.expectedOrder,
    recalledBlockIds
  );
  const isCorrect = pcuScore >= 0.8;

  return {
    isCorrect,
    pcuScore,
    auScore,
    processingAccuracy: null,
    speedErrors: 0,
    processingRtsMs: [],
    expectedLabel: stimulus.expectedOrder.map((id) => `#${id + 1}`).join(' → '),
    recalledLabel: recalledBlockIds.map((id) => (id === null ? '—' : `#${id + 1}`)).join(' → '),
    detailNote: `${stimulus.direction === 'backward' ? 'Backward' : 'Forward'} PCU ${Math.round(pcuScore * 100)}% (${exactMatches}/${stimulus.expectedOrder.length}) · AU ${auScore}`,
  };
}
