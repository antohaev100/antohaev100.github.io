import { difficultyToTier, tierToBaseDifficulty } from './psychometrics';
import type {
  FillStyle,
  InnerShape,
  LogicAxis,
  LogicOp,
  LogicOrder,
  MatrixCellSpec,
  MatrixItem,
  OuterFrameLayer,
  PrimaryShape,
  RuleFamily,
  ScaleSize,
} from './types';

// Mulberry32 deterministic PRNG
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function shuffle<T>(rng: () => number, items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickDistinct<T>(rng: () => number, items: readonly T[], count: number): T[] {
  return shuffle(rng, items).slice(0, count);
}

const ALL_SHAPES: readonly PrimaryShape[] = [
  'circle',
  'square',
  'triangle',
  'diamond',
  'hexagon',
  'cross',
];

const DIRECTIONAL_SHAPES: readonly PrimaryShape[] = ['triangle', 'chevron', 'pentagon'];
const FILLS: readonly FillStyle[] = ['solid', 'striped', 'outline', 'tinted'];
const DISTINCT_FILLS_3: readonly FillStyle[] = ['solid', 'striped', 'outline'];
const SIZES: readonly ScaleSize[] = ['sm', 'md', 'lg'];
const INNER_SHAPES: readonly InnerShape[] = ['dot', 'square', 'triangle', 'plus', 'ring'];
const FRAME_SHAPES: readonly OuterFrameLayer['shape'][] = ['square', 'circle', 'diamond'];

const SHAPE_NAMES: Record<PrimaryShape, string> = {
  circle: 'Circle',
  square: 'Square',
  triangle: 'Triangle',
  diamond: 'Diamond',
  hexagon: 'Hexagon',
  pentagon: 'Pentagon',
  chevron: 'Chevron',
  cross: 'Cross',
};

const FILL_NAMES: Record<FillStyle, string> = {
  solid: 'Solid',
  striped: 'Hatched',
  tinted: 'Shaded',
  outline: 'Outline',
};

/**
 * Normalizes rotation angle taking shape rotational symmetry into account so
 * visually indistinguishable cells always serialize identically.
 */
function canonicalRotation(shape: PrimaryShape, rot: number): number {
  const norm = ((rot % 360) + 360) % 360;
  switch (shape) {
    case 'circle':
      return 0;
    case 'square':
    case 'diamond':
    case 'cross':
      return norm % 90;
    case 'hexagon':
      return norm % 60;
    case 'triangle':
    case 'chevron':
    case 'pentagon':
      return norm;
  }
}

export function serializeCell(cell: MatrixCellSpec): string {
  const parts: string[] = [];
  if (cell.frame && cell.frame.shape !== 'none') {
    parts.push(`F:${cell.frame.shape}:${cell.frame.dashed ? 1 : 0}`);
  }
  if (cell.primary) {
    const rot = canonicalRotation(cell.primary.shape, cell.primary.rotation);
    parts.push(
      `P:${cell.primary.shape}:${cell.primary.fill}:${cell.primary.size}:${rot}:${cell.primary.count}`
    );
  }
  if (cell.inner && cell.inner.shape !== 'none') {
    const innerRot =
      cell.inner.shape === 'triangle'
        ? ((cell.inner.rotation % 360) + 360) % 360
        : 0;
    parts.push(`I:${cell.inner.shape}:${cell.inner.fill}:${innerRot}`);
  }
  if (cell.satellite) {
    parts.push(
      `S:${((cell.satellite.position % 8) + 8) % 8}:${cell.satellite.shape}:${
        cell.satellite.filled ? 1 : 0
      }`
    );
  }
  if (cell.pipGrid) {
    parts.push(
      `G:${cell.pipGrid.pipStyle}:${cell.pipGrid.cells.map((b) => (b ? '1' : '0')).join('')}`
    );
  }
  if (cell.radial) {
    parts.push(
      `R:${cell.radial.outerRing ? 1 : 0}:${cell.radial.centerDot ? 1 : 0}:${cell.radial.spokes
        .map((b) => (b ? '1' : '0'))
        .join('')}`
    );
  }
  return parts.join('|');
}

function cloneCell(cell: MatrixCellSpec): MatrixCellSpec {
  return {
    primary: cell.primary ? { ...cell.primary } : undefined,
    inner: cell.inner ? { ...cell.inner } : undefined,
    satellite: cell.satellite ? { ...cell.satellite } : undefined,
    pipGrid: cell.pipGrid
      ? { pipStyle: cell.pipGrid.pipStyle, cells: [...cell.pipGrid.cells] }
      : undefined,
    radial: cell.radial
      ? {
          outerRing: cell.radial.outerRing,
          centerDot: cell.radial.centerDot,
          spokes: [...cell.radial.spokes],
        }
      : undefined,
    frame: cell.frame ? { ...cell.frame } : undefined,
  };
}

/**
 * Helper to create a Latin-square / Distribution-of-3 index for cell (r, c).
 * shift = 1 (left-diagonal cyclic) or 2 (right-diagonal cyclic).
 */
function dist3Index(r: number, c: number, shift: 1 | 2): number {
  return (c + r * shift) % 3;
}

export function applyLogicOp(a: boolean[], b: boolean[], op: LogicOp): boolean[] {
  return a.map((va, idx) => {
    const vb = b[idx];
    switch (op) {
      case 'xor':
        return va !== vb;
      case 'xnor':
        return va === vb;
      case 'or':
        return va || vb;
      case 'and':
        return va && vb;
      case 'diff':
        return va && !vb;
      case 'rdiff':
        return !va && vb;
    }
  });
}

function countTrue(arr: boolean[]): number {
  return arr.reduce((acc, v) => acc + (v ? 1 : 0), 0);
}

/**
 * Generates a single non-trivial boolean logic triplet (3 boolean arrays of length N)
 * arranged according to `order`, with all 3 cells distinct & informative.
 */
function generateLogicTriplet(
  rng: () => number,
  length: number,
  op: LogicOp,
  order: LogicOrder,
  minActive: number,
  maxActive: number
): [boolean[], boolean[], boolean[]] {
  const makeMask = (k: number) => {
    const clampedK = Math.max(1, Math.min(length - 1, k));
    const idxs = pickDistinct(
      rng,
      Array.from({ length }, (_, i) => i),
      clampedK
    );
    const arr = new Array<boolean>(length).fill(false);
    for (const idx of idxs) arr[idx] = true;
    return arr;
  };

  for (let attempt = 0; attempt < 90; attempt++) {
    let k1: number;
    let k2: number;

    if (op === 'and') {
      k1 = Math.min(length - 1, minActive + 2 + Math.floor(rng() * 2));
      k2 = Math.min(length - 1, minActive + 2 + Math.floor(rng() * 2));
    } else if (op === 'diff') {
      k1 = Math.min(length - 1, minActive + 2 + Math.floor(rng() * 2));
      k2 = minActive + Math.floor(rng() * Math.max(1, maxActive - minActive));
    } else if (op === 'rdiff') {
      k1 = minActive + Math.floor(rng() * Math.max(1, maxActive - minActive));
      k2 = Math.min(length - 1, minActive + 2 + Math.floor(rng() * 2));
    } else {
      k1 = minActive + Math.floor(rng() * Math.max(1, maxActive - minActive + 1));
      k2 = minActive + Math.floor(rng() * Math.max(1, maxActive - minActive + 1));
    }

    const inA = makeMask(k1);
    const inB = makeMask(k2);
    const out = applyLogicOp(inA, inB, op);

    const nOut = countTrue(out);
    const sA = inA.map((v) => (v ? 1 : 0)).join('');
    const sB = inB.map((v) => (v ? 1 : 0)).join('');
    const sOut = out.map((v) => (v ? 1 : 0)).join('');

    if (
      nOut >= minActive &&
      nOut <= length - 1 &&
      sA !== sB &&
      sA !== sOut &&
      sB !== sOut
    ) {
      if (order === '1_2_to_0') return [out, inA, inB];
      if (order === '0_2_to_1') return [inA, out, inB];
      return [inA, inB, out];
    }
  }

  // Deterministic clean fallback if random draw didn't satisfy constraints
  const inA = Array.from({ length }, (_, i) => i % 2 === 0 || (op === 'diff' && i < 3));
  const inB = Array.from({ length }, (_, i) => i < Math.ceil(length / 2) && !(op === 'diff' && i === 0));
  const out = applyLogicOp(inA, inB, op);
  if (order === '1_2_to_0') return [out, inA, inB];
  if (order === '0_2_to_1') return [inA, out, inB];
  return [inA, inB, out];
}

interface LogicGridResult {
  masks: boolean[][]; // 9 masks in row-major order (0..8)
  targetVisiblePair: [boolean[], boolean[]];
}

/**
 * Generates all 9 boolean masks for a 3x3 matrix along either rows or columns,
 * using the specified operator and operand order.
 */
function generateLogicGrid(
  rng: () => number,
  length: number,
  op: LogicOp,
  axis: LogicAxis,
  order: LogicOrder,
  minActive: number,
  maxActive: number
): LogicGridResult {
  const masks: boolean[][] = new Array(9);
  for (let line = 0; line < 3; line++) {
    const [m0, m1, m2] = generateLogicTriplet(rng, length, op, order, minActive, maxActive);
    if (axis === 'row') {
      masks[line * 3 + 0] = m0;
      masks[line * 3 + 1] = m1;
      masks[line * 3 + 2] = m2;
    } else {
      masks[0 * 3 + line] = m0;
      masks[1 * 3 + line] = m1;
      masks[2 * 3 + line] = m2;
    }
  }
  const targetVisiblePair: [boolean[], boolean[]] =
    axis === 'row' ? [masks[6], masks[7]] : [masks[2], masks[5]];
  return { masks, targetVisiblePair };
}

function pickLogicConfig(
  rng: () => number,
  allowedOps: readonly LogicOp[],
  allowMixedAxis: boolean,
  allowMixedOrder: boolean
): { op: LogicOp; axis: LogicAxis; order: LogicOrder } {
  const op = pick(rng, allowedOps);
  const axis: LogicAxis = allowMixedAxis ? pick(rng, ['row', 'col'] as const) : 'row';
  // Only bijective ops (xor, xnor) guarantee a unique solution when cell[8] is an operand
  const isInvertible = op === 'xor' || op === 'xnor';
  const order: LogicOrder =
    allowMixedOrder && isInvertible
      ? pick(rng, ['0_1_to_2', '1_2_to_0', '0_2_to_1'] as const)
      : '0_1_to_2';
  return { op, axis, order };
}

const LOGIC_OP_NAMES: Record<LogicOp, string> = {
  xor: 'XOR (Exclusive-OR)',
  xnor: 'XNOR (Equivalence)',
  or: 'OR (Union)',
  and: 'AND (Intersection)',
  diff: 'Set Difference (A \\ B)',
  rdiff: 'Reverse Difference (B \\ A)',
};

const LOGIC_OP_SHORT: Record<LogicOp, string> = {
  xor: 'XOR',
  xnor: 'XNOR',
  or: 'OR',
  and: 'AND',
  diff: 'A\\B',
  rdiff: 'B\\A',
};

function describeLogicRule(
  op: LogicOp,
  axis: LogicAxis,
  order: LogicOrder,
  elementNoun: string
): string {
  const unit = axis === 'row' ? 'Column' : 'Row';
  const dirPhrase = axis === 'row' ? 'across each row' : 'down each column';
  const opShort = LOGIC_OP_SHORT[op];
  const opFull = LOGIC_OP_NAMES[op];

  if (order === '1_2_to_0') {
    return `${elementNoun}: ${unit} 2 ${opShort} ${unit} 3 = ${unit} 1 ${dirPhrase} (${opFull})`;
  }
  if (order === '0_2_to_1') {
    return `${elementNoun}: ${unit} 1 ${opShort} ${unit} 3 = ${unit} 2 ${dirPhrase} (${opFull})`;
  }
  return `${elementNoun}: ${unit} 1 ${opShort} ${unit} 2 = ${unit} 3 ${dirPhrase} (${opFull})`;
}

function getCompetingLogicOps(op: LogicOp): LogicOp[] {
  const pool: LogicOp[] = ['xor', 'or', 'and', 'xnor', 'diff'];
  return pool.filter((candidate) => candidate !== op);
}

interface GeneratedRaw {
  cells: MatrixCellSpec[];
  ruleFamily: RuleFamily;
  ruleCount: number;
  ruleSummary: string[];
  discrimination: number;
  buildDistractors: (rng: () => number) => { cell: MatrixCellSpec; label: string }[];
}

/**
 * Generates candidate mutations of a target cell for fallback distractor filling,
 * strictly preserving structural coherence with the matrix's active layers.
 */
function mutateCell(
  rng: () => number,
  target: MatrixCellSpec,
  severity: 1 | 2
): MatrixCellSpec {
  const m = cloneCell(target);
  const ops: (() => void)[] = [];

  if (m.primary) {
    ops.push(() => {
      const others = ALL_SHAPES.filter((s) => s !== m.primary!.shape);
      m.primary!.shape = pick(rng, others);
    });
    ops.push(() => {
      const others = FILLS.filter((f) => f !== m.primary!.fill);
      m.primary!.fill = pick(rng, others);
    });
    ops.push(() => {
      const others = SIZES.filter((sz) => sz !== m.primary!.size);
      m.primary!.size = pick(rng, others);
    });
    if (DIRECTIONAL_SHAPES.includes(m.primary.shape)) {
      ops.push(() => {
        const delta = pick(rng, [90, 180, 270]);
        m.primary!.rotation = (m.primary!.rotation + delta) % 360;
      });
    }
    if (m.primary.count > 1 || rng() < 0.35) {
      ops.push(() => {
        const counts = [1, 2, 3, 4].filter((c) => c !== m.primary!.count);
        m.primary!.count = pick(rng, counts);
      });
    }
  }

  if (m.inner && m.inner.shape !== 'none') {
    ops.push(() => {
      const others = INNER_SHAPES.filter((s) => s !== m.inner!.shape);
      m.inner!.shape = pick(rng, others);
    });
    ops.push(() => {
      m.inner!.fill = m.inner!.fill === 'solid' ? 'outline' : 'solid';
    });
  }

  if (m.satellite) {
    ops.push(() => {
      const step = pick(rng, [1, 2, 3, 4, 6]);
      m.satellite!.position = (m.satellite!.position + step) % 8;
    });
    ops.push(() => {
      m.satellite!.filled = !m.satellite!.filled;
    });
  }

  if (m.pipGrid) {
    ops.push(() => {
      const idx = Math.floor(rng() * 9);
      m.pipGrid!.cells[idx] = !m.pipGrid!.cells[idx];
    });
    ops.push(() => {
      const [i1, i2] = pickDistinct(rng, [0, 1, 2, 3, 4, 5, 6, 7, 8], 2);
      m.pipGrid!.cells[i1] = !m.pipGrid!.cells[i1];
      m.pipGrid!.cells[i2] = !m.pipGrid!.cells[i2];
    });
  }

  if (m.radial) {
    ops.push(() => {
      const idx = Math.floor(rng() * 8);
      m.radial!.spokes[idx] = !m.radial!.spokes[idx];
    });
    ops.push(() => {
      const [i1, i2] = pickDistinct(rng, [0, 1, 2, 3, 4, 5, 6, 7], 2);
      m.radial!.spokes[i1] = !m.radial!.spokes[i1];
      m.radial!.spokes[i2] = !m.radial!.spokes[i2];
    });
  }

  if (m.frame && m.frame.shape !== 'none') {
    ops.push(() => {
      const others = FRAME_SHAPES.filter((f) => f !== m.frame!.shape);
      m.frame!.shape = pick(rng, others);
    });
  }

  const chosen = pickDistinct(rng, ops, Math.min(severity, ops.length));
  for (const fn of chosen) fn();
  return m;
}

// ---------- TIER GENERATORS (0 to 11) ----------

/** Tier 0 (b ≈ -2.55): Baseline identity — constant figure per row (single attribute match) */
function genTier0(rng: () => number): GeneratedRaw {
  const shapes3 = pickDistinct(rng, ALL_SHAPES, 3);
  const fills3 = shuffle(rng, DISTINCT_FILLS_3);
  const cells: MatrixCellSpec[] = [];

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      cells.push({
        primary: {
          shape: shapes3[r],
          fill: fills3[r],
          size: 'md',
          rotation: 0,
          count: 1,
        },
      });
    }
  }
  const target = cells[8];
  return {
    cells,
    ruleFamily: 'progression',
    ruleCount: 1,
    ruleSummary: [
      `Constant in Row: Every cell in Row 3 contains the same ${FILL_NAMES[fills3[2]].toLowerCase()} ${SHAPE_NAMES[shapes3[2]].toLowerCase()}`,
    ],
    discrimination: 1.15,
    buildDistractors: (r) => {
      const list: { cell: MatrixCellSpec; label: string }[] = [
        { cell: cloneCell(cells[5]), label: 'Repetition (Above)' },
        { cell: cloneCell(cells[2]), label: 'Repetition (Row 1)' },
      ];
      for (const s of pickDistinct(rng, ALL_SHAPES.filter((x) => x !== shapes3[2]), 4)) {
        for (const f of DISTINCT_FILLS_3) {
          const cand = cloneCell(target);
          cand.primary!.shape = s;
          cand.primary!.fill = f;
          list.push({ cell: cand, label: 'Different Figure' });
        }
      }
      return shuffle(r, list);
    },
  };
}

/** Tier 1 (b ≈ -2.0): Single simple rule — constant shape per row + count progression 1→2→3, or simple distribution-of-3 shape */
function genTier1(rng: () => number): GeneratedRaw {
  const variant = rng() < 0.5 ? 'count' : 'distShape';
  const shapes3 = pickDistinct(rng, ALL_SHAPES, 3);
  const fill = pick(rng, DISTINCT_FILLS_3);
  const cells: MatrixCellSpec[] = [];

  if (variant === 'count') {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        cells.push({
          primary: {
            shape: shapes3[r],
            fill,
            size: 'md',
            rotation: 0,
            count: c + 1,
          },
        });
      }
    }
    const target = cells[8];
    return {
      cells,
      ruleFamily: 'progression',
      ruleCount: 1,
      ruleSummary: [
        `Shape stays constant across each row (Row 3: ${SHAPE_NAMES[shapes3[2]]})`,
        'Element count increases by +1 from left to right (1 → 2 → 3)',
      ],
      discrimination: 1.2,
      buildDistractors: (r) => {
        const list: { cell: MatrixCellSpec; label: string }[] = [
          { cell: cloneCell(cells[7]), label: 'Repetition (Left)' },
          { cell: cloneCell(cells[5]), label: 'Repetition (Above)' },
        ];
        for (const s of shapes3) {
          for (const cnt of [1, 2, 3, 4]) {
            const cand = cloneCell(target);
            cand.primary!.shape = s;
            cand.primary!.count = cnt;
            list.push({ cell: cand, label: s === target.primary!.shape ? 'Near Miss (Count)' : 'Wrong Shape' });
          }
        }
        return shuffle(r, list);
      },
    };
  }

  // Simple distribution of 3 shapes
  const shift: 1 | 2 = rng() < 0.5 ? 1 : 2;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      cells.push({
        primary: {
          shape: shapes3[dist3Index(r, c, shift)],
          fill,
          size: 'md',
          rotation: 0,
          count: 1,
        },
      });
    }
  }
  const target = cells[8];
  return {
    cells,
    ruleFamily: 'distribution',
    ruleCount: 1,
    ruleSummary: [
      `Distribution of 3 shapes: every row and column contains one ${SHAPE_NAMES[shapes3[0]]}, one ${SHAPE_NAMES[shapes3[1]]}, and one ${SHAPE_NAMES[shapes3[2]]}`,
    ],
    discrimination: 1.25,
    buildDistractors: (r) => {
      const list: { cell: MatrixCellSpec; label: string }[] = [
        { cell: cloneCell(cells[7]), label: 'Repetition (Left)' },
        { cell: cloneCell(cells[5]), label: 'Repetition (Above)' },
      ];
      for (const s of ALL_SHAPES) {
        for (const f of DISTINCT_FILLS_3) {
          const cand = cloneCell(target);
          cand.primary!.shape = s;
          cand.primary!.fill = f;
          list.push({ cell: cand, label: f === fill ? 'Wrong Shape' : 'Wrong Shading' });
        }
      }
      return shuffle(r, list);
    },
  };
}

/** Tier 2 (b ≈ -1.45): Quantitative size progression or 90° directional rotation across rows */
function genTier2(rng: () => number): GeneratedRaw {
  const variant = rng() < 0.5 ? 'rotation' : 'size';
  const cells: MatrixCellSpec[] = [];

  if (variant === 'rotation') {
    const shape = pick(rng, DIRECTIONAL_SHAPES);
    const fill = pick(rng, DISTINCT_FILLS_3);
    const step = rng() < 0.5 ? 90 : -90;
    const rowStarts = [0, 90, 180];

    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        cells.push({
          primary: {
            shape,
            fill,
            size: 'lg',
            rotation: ((rowStarts[r] + c * step) % 360 + 360) % 360,
            count: 1,
          },
        });
      }
    }
    const target = cells[8];
    return {
      cells,
      ruleFamily: 'rotation',
      ruleCount: 1,
      ruleSummary: [
        `${SHAPE_NAMES[shape]} rotates ${step > 0 ? '90° clockwise' : '90° counter-clockwise'} across each row`,
        'Each subsequent row starts +90° further rotated than the previous row',
      ],
      discrimination: 1.3,
      buildDistractors: (r) => {
        const list: { cell: MatrixCellSpec; label: string }[] = [];
        for (const angle of [0, 45, 90, 135, 180, 225, 270, 315]) {
          const cand = cloneCell(target);
          cand.primary!.rotation = angle;
          list.push({ cell: cand, label: 'Near Miss (Angle)' });
        }
        for (const f of DISTINCT_FILLS_3) {
          const cand = cloneCell(target);
          cand.primary!.fill = f;
          list.push({ cell: cand, label: 'Wrong Shading' });
        }
        return shuffle(r, list);
      },
    };
  }

  // Size progression across rows + constant shape per row
  const shapes3 = pickDistinct(rng, ALL_SHAPES, 3);
  const fill = pick(rng, DISTINCT_FILLS_3);
  const ascending = rng() < 0.5;
  const sizeOrder: ScaleSize[] = ascending ? ['sm', 'md', 'lg'] : ['lg', 'md', 'sm'];

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      cells.push({
        primary: {
          shape: shapes3[r],
          fill,
          size: sizeOrder[c],
          rotation: 0,
          count: 1,
        },
      });
    }
  }
  const target = cells[8];
  return {
    cells,
    ruleFamily: 'progression',
    ruleCount: 1,
    ruleSummary: [
      `Shape remains constant in each row (Row 3: ${SHAPE_NAMES[shapes3[2]]})`,
      `Figure size progresses ${ascending ? 'Small → Medium → Large' : 'Large → Medium → Small'} from left to right`,
    ],
    discrimination: 1.25,
    buildDistractors: (r) => {
      const list: { cell: MatrixCellSpec; label: string }[] = [
        { cell: cloneCell(cells[7]), label: 'Repetition (Left)' },
        { cell: cloneCell(cells[5]), label: 'Repetition (Above)' },
      ];
      for (const s of shapes3) {
        for (const sz of SIZES) {
          const cand = cloneCell(target);
          cand.primary!.shape = s;
          cand.primary!.size = sz;
          list.push({ cell: cand, label: 'Near Miss (Size/Shape)' });
        }
      }
      return shuffle(r, list);
    },
  };
}

/** Tier 3 (b ≈ -0.85): Two coordinated rules — Row-constant shape + Dist-3 shading OR Orbiting satellite */
function genTier3(rng: () => number): GeneratedRaw {
  const shapes3 = pickDistinct(rng, ALL_SHAPES, 3);
  const fills3 = shuffle(rng, DISTINCT_FILLS_3);
  const cells: MatrixCellSpec[] = [];

  if (rng() < 0.5) {
    const shift: 1 | 2 = rng() < 0.5 ? 1 : 2;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        cells.push({
          primary: {
            shape: shapes3[r],
            fill: fills3[dist3Index(r, c, shift)],
            size: 'md',
            rotation: 0,
            count: 1,
          },
        });
      }
    }
    const target = cells[8];
    return {
      cells,
      ruleFamily: 'distribution',
      ruleCount: 2,
      ruleSummary: [
        `Shape is constant in each row (Row 3: ${SHAPE_NAMES[shapes3[2]]})`,
        `Shading follows a Distribution of 3 (${fills3.map((f) => FILL_NAMES[f]).join(', ')}) in every row and column`,
      ],
      discrimination: 1.35,
      buildDistractors: (r) => {
        const list: { cell: MatrixCellSpec; label: string }[] = [
          { cell: cloneCell(cells[7]), label: 'Repetition (Left)' },
          { cell: cloneCell(cells[5]), label: 'Repetition (Above)' },
        ];
        for (const s of shapes3) {
          for (const f of FILLS) {
            const cand = cloneCell(target);
            cand.primary!.shape = s;
            cand.primary!.fill = f;
            list.push({ cell: cand, label: s === target.primary!.shape ? 'Near Miss (Shading)' : 'Incomplete Correlate' });
          }
        }
        return shuffle(r, list);
      },
    };
  }

  // Orbiting satellite marker + shape progression
  const satShape = pick(rng, ['dot', 'square'] as const);
  const startPos = Math.floor(rng() * 4) * 2; // 0, 2, 4, 6
  const dir = rng() < 0.5 ? 2 : -2; // 90 deg steps around perimeter
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      cells.push({
        primary: {
          shape: shapes3[c],
          fill: 'outline',
          size: 'md',
          rotation: 0,
          count: 1,
        },
        satellite: {
          position: ((startPos + (r * 2 + c) * dir) % 8 + 8) % 8,
          shape: satShape,
          filled: true,
        },
      });
    }
  }
  const target = cells[8];
  return {
    cells,
    ruleFamily: 'rotation',
    ruleCount: 2,
    ruleSummary: [
      `Central shape is constant in each column (Column 3: ${SHAPE_NAMES[shapes3[2]]})`,
      `Orbital marker advances 90° ${dir > 0 ? 'clockwise' : 'counter-clockwise'} across each row`,
    ],
    discrimination: 1.4,
    buildDistractors: (r) => {
      const list: { cell: MatrixCellSpec; label: string }[] = [
        { cell: cloneCell(cells[7]), label: 'Repetition (Left)' },
        { cell: cloneCell(cells[5]), label: 'Repetition (Above)' },
      ];
      for (const pos of [0, 2, 4, 6]) {
        for (const s of shapes3) {
          const cand = cloneCell(target);
          cand.primary!.shape = s;
          cand.satellite!.position = pos;
          list.push({ cell: cand, label: s === target.primary!.shape ? 'Near Miss (Orbit)' : 'Incomplete Correlate' });
        }
      }
      return shuffle(r, list);
    },
  };
}

/** Tier 4 (b ≈ -0.35): Classic SGMT 2-relation — Distribution-of-3 Shape + Distribution-of-3 Shading */
function genTier4(rng: () => number): GeneratedRaw {
  const shapes3 = pickDistinct(rng, ALL_SHAPES, 3);
  const fills3 = shuffle(rng, DISTINCT_FILLS_3);
  const shiftShape: 1 | 2 = rng() < 0.5 ? 1 : 2;
  const shiftFill: 1 | 2 = shiftShape === 1 ? 2 : 1; // Independent diagonal shifts!
  const cells: MatrixCellSpec[] = [];

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      cells.push({
        primary: {
          shape: shapes3[dist3Index(r, c, shiftShape)],
          fill: fills3[dist3Index(r, c, shiftFill)],
          size: 'md',
          rotation: 0,
          count: 1,
        },
      });
    }
  }

  const target = cells[8];
  return {
    cells,
    ruleFamily: 'distribution',
    ruleCount: 2,
    ruleSummary: [
      `Shape: Distribution of 3 (${shapes3.map((s) => SHAPE_NAMES[s]).join(', ')}) shifting ${shiftShape === 1 ? 'left' : 'right'} per row`,
      `Shading: Independent Distribution of 3 (${fills3.map((f) => FILL_NAMES[f]).join(', ')}) shifting in the opposite direction`,
    ],
    discrimination: 1.5,
    buildDistractors: (r) => {
      const list: { cell: MatrixCellSpec; label: string }[] = [
        { cell: cloneCell(cells[7]), label: 'Repetition (Left)' },
        { cell: cloneCell(cells[5]), label: 'Repetition (Above)' },
        { cell: cloneCell(cells[4]), label: 'Repetition (Center)' },
      ];
      // All 9 combinations of shapes3 x fills3 provide crisp near-miss distractors
      for (const s of shapes3) {
        for (const f of fills3) {
          const cand = cloneCell(target);
          cand.primary!.shape = s;
          cand.primary!.fill = f;
          const label =
            s === target.primary!.shape
              ? 'Near Miss (Shading)'
              : f === target.primary!.fill
                ? 'Near Miss (Shape)'
                : 'Wrong Principle';
          list.push({ cell: cand, label });
        }
      }
      return shuffle(r, list);
    },
  };
}

/**
 * Tier 5 (b ≈ 0.00 — 50th Percentile Starting Calibration Item!):
 * Two coordinated rules: Distribution-of-3 Shape/Fill + Size Progression or 90° Rotation.
 */
function genTier5(rng: () => number): GeneratedRaw {
  const cells: MatrixCellSpec[] = [];

  if (rng() < 0.5) {
    // Dist-3 Directional Shape + 90° Rotation progression + Constant Shading per column
    const shape = pick(rng, DIRECTIONAL_SHAPES);
    const fills3 = shuffle(rng, DISTINCT_FILLS_3);
    const shiftFill: 1 | 2 = rng() < 0.5 ? 1 : 2;
    const step = rng() < 0.5 ? 90 : -90;
    const baseAngle = pick(rng, [0, 90, 180, 270]);

    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        cells.push({
          primary: {
            shape,
            fill: fills3[dist3Index(r, c, shiftFill)],
            size: 'lg',
            rotation: ((baseAngle + (r + c) * step) % 360 + 360) % 360,
            count: 1,
          },
        });
      }
    }
    const target = cells[8];
    return {
      cells,
      ruleFamily: 'rotation',
      ruleCount: 2,
      ruleSummary: [
        `${SHAPE_NAMES[shape]} rotates ${step > 0 ? '90° clockwise' : '90° counter-clockwise'} across every row and down every column`,
        `Shading follows a Distribution of 3 (${fills3.map((f) => FILL_NAMES[f]).join(', ')})`,
      ],
      discrimination: 1.55,
      buildDistractors: (r) => {
        const list: { cell: MatrixCellSpec; label: string }[] = [
          { cell: cloneCell(cells[7]), label: 'Repetition (Left)' },
          { cell: cloneCell(cells[5]), label: 'Repetition (Above)' },
        ];
        for (const ang of [0, 90, 180, 270]) {
          for (const f of fills3) {
            const cand = cloneCell(target);
            cand.primary!.rotation = ang;
            cand.primary!.fill = f;
            list.push({
              cell: cand,
              label:
                ang === target.primary!.rotation
                  ? 'Near Miss (Shading)'
                  : f === target.primary!.fill
                    ? 'Near Miss (Rotation)'
                    : 'Wrong Principle',
            });
          }
        }
        return shuffle(r, list);
      },
    };
  }

  // Dist-3 Shape + Dist-3 Size + Count OR Shading
  const shapes3 = pickDistinct(rng, ALL_SHAPES, 3);
  const fills3 = shuffle(rng, DISTINCT_FILLS_3);
  const shiftShape: 1 | 2 = rng() < 0.5 ? 1 : 2;
  const shiftSize: 1 | 2 = shiftShape === 1 ? 2 : 1;

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      cells.push({
        primary: {
          shape: shapes3[dist3Index(r, c, shiftShape)],
          fill: fills3[r],
          size: SIZES[dist3Index(r, c, shiftSize)],
          rotation: 0,
          count: 1,
        },
      });
    }
  }
  const target = cells[8];
  return {
    cells,
    ruleFamily: 'composition',
    ruleCount: 2,
    ruleSummary: [
      `Shape: Distribution of 3 (${shapes3.map((s) => SHAPE_NAMES[s]).join(', ')}) across rows and columns`,
      'Scale: Distribution of 3 sizes (Small, Medium, Large) shifting along the opposite diagonal',
      `Row 3 maintains ${FILL_NAMES[fills3[2]]} shading throughout`,
    ],
    discrimination: 1.55,
    buildDistractors: (r) => {
      const list: { cell: MatrixCellSpec; label: string }[] = [
        { cell: cloneCell(cells[7]), label: 'Repetition (Left)' },
        { cell: cloneCell(cells[5]), label: 'Repetition (Above)' },
      ];
      for (const s of shapes3) {
        for (const sz of SIZES) {
          const cand = cloneCell(target);
          cand.primary!.shape = s;
          cand.primary!.size = sz;
          list.push({
            cell: cand,
            label:
              s === target.primary!.shape
                ? 'Near Miss (Size)'
                : sz === target.primary!.size
                  ? 'Near Miss (Shape)'
                  : 'Wrong Principle',
          });
        }
      }
      return shuffle(r, list);
    },
  };
}

/** Tier 6 (b ≈ +0.45): Visuospatial Union (OR) on 3x3 Pip Grid OR Nested Inner Core + Outer Shape */
function genTier6(rng: () => number): GeneratedRaw {
  const cells: MatrixCellSpec[] = [];

  if (rng() < 0.55) {
    // 3x3 Pip Grid Logic across rows or columns
    const pipStyle = pick(rng, ['dot', 'square'] as const);
    const { op, axis, order } = pickLogicConfig(rng, ['or', 'and', 'xor'], true, false);
    const { masks, targetVisiblePair } = generateLogicGrid(rng, 9, op, axis, order, 2, 4);
    for (let i = 0; i < 9; i++) {
      cells.push({ pipGrid: { cells: masks[i], pipStyle } });
    }
    const target = cells[8];
    const [visA, visB] = targetVisiblePair;
    return {
      cells,
      ruleFamily: 'logic',
      ruleCount: 1,
      ruleSummary: [
        describeLogicRule(op, axis, order, '3×3 Lattice'),
        'Apply the same boolean rule uniformly to every position in the 3×3 grid',
      ],
      discrimination: 1.6,
      buildDistractors: (r) => {
        const list: { cell: MatrixCellSpec; label: string }[] = [
          ...getCompetingLogicOps(op).slice(0, 2).map((altOp) => ({
            cell: { pipGrid: { cells: applyLogicOp(visA, visB, altOp), pipStyle } },
            label: `Wrong Principle (${LOGIC_OP_SHORT[altOp]})`,
          })),
          { cell: cloneCell(cells[7]), label: 'Repetition (Left)' },
          { cell: cloneCell(cells[5]), label: 'Repetition (Above)' },
        ];
        // Single-pip flips (near misses)
        for (let i = 0; i < 9; i++) {
          const cand = cloneCell(target);
          cand.pipGrid!.cells[i] = !cand.pipGrid!.cells[i];
          list.push({ cell: cand, label: 'Near Miss (1 Cell)' });
        }
        return shuffle(r, list);
      },
    };
  }

  // Nested Inner Core + Outer Shape dual distribution
  const outerShapes = pickDistinct(rng, ['circle', 'square', 'hexagon', 'diamond'] as const, 3);
  const innerShapes = pickDistinct(rng, ['dot', 'square', 'triangle', 'plus'] as const, 3);
  const shiftOut: 1 | 2 = rng() < 0.5 ? 1 : 2;
  const shiftIn: 1 | 2 = shiftOut === 1 ? 2 : 1;

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      cells.push({
        primary: {
          shape: outerShapes[dist3Index(r, c, shiftOut)],
          fill: 'outline',
          size: 'lg',
          rotation: 0,
          count: 1,
        },
        inner: {
          shape: innerShapes[dist3Index(r, c, shiftIn)],
          fill: (r + c) % 2 === 0 ? 'solid' : 'outline',
          rotation: 0,
        },
      });
    }
  }
  const target = cells[8];
  return {
    cells,
    ruleFamily: 'composition',
    ruleCount: 3,
    ruleSummary: [
      `Outer shape: Distribution of 3 (${outerShapes.map((s) => SHAPE_NAMES[s]).join(', ')})`,
      'Inner core figure: Independent Distribution of 3 along the opposite diagonal',
      'Inner core fill alternates Solid / Outline in a checkerboard pattern across the matrix',
    ],
    discrimination: 1.6,
    buildDistractors: (r) => {
      const list: { cell: MatrixCellSpec; label: string }[] = [
        { cell: cloneCell(cells[7]), label: 'Repetition (Left)' },
        { cell: cloneCell(cells[5]), label: 'Repetition (Above)' },
      ];
      for (const os of outerShapes) {
        for (const ins of innerShapes) {
          for (const inf of ['solid', 'outline'] as const) {
            const cand = cloneCell(target);
            cand.primary!.shape = os;
            cand.inner!.shape = ins;
            cand.inner!.fill = inf;
            list.push({ cell: cand, label: 'Near Miss (Layer)' });
          }
        }
      }
      return shuffle(r, list);
    },
  };
}

/** Tier 7 (b ≈ +0.90): Full SGMT 3-Relation — Dist-3 Shape + Dist-3 Fill + Size or Satellite Orbit */
function genTier7(rng: () => number): GeneratedRaw {
  const shapes3 = pickDistinct(rng, ALL_SHAPES, 3);
  const fills3 = shuffle(rng, DISTINCT_FILLS_3);
  const shift1: 1 | 2 = rng() < 0.5 ? 1 : 2;
  const shift2: 1 | 2 = shift1 === 1 ? 2 : 1;
  const satStart = Math.floor(rng() * 8);
  const satStepCol = pick(rng, [1, 2, -1, -2]);
  const satStepRow = pick(rng, [1, 2]);
  const satShape = pick(rng, ['dot', 'square', 'diamond'] as const);
  const cells: MatrixCellSpec[] = [];

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      cells.push({
        primary: {
          shape: shapes3[dist3Index(r, c, shift1)],
          fill: fills3[dist3Index(r, c, shift2)],
          size: 'md',
          rotation: 0,
          count: 1,
        },
        satellite: {
          position: ((satStart + c * satStepCol + r * satStepRow) % 8 + 8) % 8,
          shape: satShape,
          filled: true,
        },
      });
    }
  }

  const target = cells[8];
  const stepDeg = Math.abs(satStepCol) * 45;
  return {
    cells,
    ruleFamily: 'composition',
    ruleCount: 3,
    ruleSummary: [
      `Shape: Distribution of 3 (${shapes3.map((s) => SHAPE_NAMES[s]).join(', ')})`,
      `Shading: Independent Distribution of 3 (${fills3.map((f) => FILL_NAMES[f]).join(', ')}) along opposite diagonal`,
      `Satellite marker advances ${stepDeg}° ${satStepCol > 0 ? 'clockwise' : 'counter-clockwise'} across columns and +${satStepRow * 45}° per row`,
    ],
    discrimination: 1.7,
    buildDistractors: (r) => {
      // High-precision near-miss distractors (differ on only 1 of the 3 rules)
      const nearMisses: { cell: MatrixCellSpec; label: string }[] = [];
      for (const s of shapes3) {
        if (s !== target.primary!.shape) {
          const cand = cloneCell(target);
          cand.primary!.shape = s;
          nearMisses.push({ cell: cand, label: 'Near Miss (Shape)' });
        }
      }
      for (const f of fills3) {
        if (f !== target.primary!.fill) {
          const cand = cloneCell(target);
          cand.primary!.fill = f;
          nearMisses.push({ cell: cand, label: 'Near Miss (Shading)' });
        }
      }
      for (const delta of [1, -1, 2, -2, 4]) {
        const cand = cloneCell(target);
        cand.satellite!.position = ((target.satellite!.position + delta) % 8 + 8) % 8;
        nearMisses.push({ cell: cand, label: 'Near Miss (Orbit)' });
      }
      // Also include 2-rule difference lures
      const candCombo = cloneCell(target);
      candCombo.primary!.shape = shapes3.find((s) => s !== target.primary!.shape)!;
      candCombo.primary!.fill = fills3.find((f) => f !== target.primary!.fill)!;
      nearMisses.push({ cell: candCombo, label: 'Incomplete Correlate' });
      return shuffle(r, nearMisses);
    },
  };
}

/** Tier 8 (b ≈ +1.35): Visuospatial XOR Logic on 8-Spoke Radial Diagram or 3×3 Lattice */
function genTier8(rng: () => number): GeneratedRaw {
  const cells: MatrixCellSpec[] = [];
  const useRadial = rng() < 0.55;
  const { op, axis, order } = pickLogicConfig(rng, ['xor', 'diff', 'rdiff'], true, true);

  if (useRadial) {
    const outerRing = rng() < 0.7;
    const { masks, targetVisiblePair } = generateLogicGrid(rng, 8, op, axis, order, 2, 5);
    for (let i = 0; i < 9; i++) {
      cells.push({ radial: { spokes: masks[i], outerRing, centerDot: true } });
    }
    const target = cells[8];
    const [visA, visB] = targetVisiblePair;

    return {
      cells,
      ruleFamily: 'logic',
      ruleCount: 2,
      ruleSummary: [
        describeLogicRule(op, axis, order, 'Radial Spokes'),
        'Evaluate the operator across all 8 spoke directions independently',
      ],
      discrimination: 1.75,
      buildDistractors: (r) => {
        const list: { cell: MatrixCellSpec; label: string }[] = [
          ...getCompetingLogicOps(op).slice(0, 2).map((altOp) => ({
            cell: { radial: { spokes: applyLogicOp(visA, visB, altOp), outerRing, centerDot: true } },
            label: `Wrong Principle (${LOGIC_OP_SHORT[altOp]})`,
          })),
          { cell: cloneCell(cells[7]), label: 'Repetition (Left)' },
          { cell: cloneCell(cells[5]), label: 'Repetition (Above)' },
        ];
        // 1-spoke near misses
        for (let i = 0; i < 8; i++) {
          const cand = cloneCell(target);
          cand.radial!.spokes[i] = !cand.radial!.spokes[i];
          list.push({ cell: cand, label: 'Near Miss (1 Spoke)' });
        }
        return shuffle(r, list);
      },
    };
  }

  // 3x3 Pip Grid Logic with mixed axis/order
  const pipStyle = pick(rng, ['dot', 'square'] as const);
  const { masks, targetVisiblePair } = generateLogicGrid(rng, 9, op, axis, order, 3, 5);
  for (let i = 0; i < 9; i++) {
    cells.push({ pipGrid: { cells: masks[i], pipStyle } });
  }
  const target = cells[8];
  const [visA, visB] = targetVisiblePair;
  return {
    cells,
    ruleFamily: 'logic',
    ruleCount: 2,
    ruleSummary: [
      describeLogicRule(op, axis, order, '3×3 Lattice'),
      'Check both row-wise and column-wise alignment to confirm the active operator',
    ],
    discrimination: 1.75,
    buildDistractors: (r) => {
      const list: { cell: MatrixCellSpec; label: string }[] = [
        ...getCompetingLogicOps(op).slice(0, 2).map((altOp) => ({
          cell: { pipGrid: { cells: applyLogicOp(visA, visB, altOp), pipStyle } },
          label: `Wrong Principle (${LOGIC_OP_SHORT[altOp]})`,
        })),
        { cell: cloneCell(cells[7]), label: 'Repetition (Left)' },
        { cell: cloneCell(cells[5]), label: 'Repetition (Above)' },
      ];
      for (let i = 0; i < 9; i++) {
        const cand = cloneCell(target);
        cand.pipGrid!.cells[i] = !cand.pipGrid!.cells[i];
        list.push({ cell: cand, label: 'Near Miss (1 Cell)' });
      }
      return shuffle(r, list);
    },
  };
}

/** Tier 9 (b ≈ +1.85): Dual-layer Hybrid — Radial Logic (mixed op/axis/order) + Independent Outer Frame Dist-3 */
function genTier9(rng: () => number): GeneratedRaw {
  const cells: MatrixCellSpec[] = [];
  const frames3 = shuffle(rng, FRAME_SHAPES);
  const shiftFrame: 1 | 2 = rng() < 0.5 ? 1 : 2;
  const { op, axis, order } = pickLogicConfig(rng, ['xor', 'xnor', 'diff', 'rdiff'], true, true);
  const { masks, targetVisiblePair } = generateLogicGrid(rng, 8, op, axis, order, 2, 5);

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const idx = r * 3 + c;
      cells.push({
        radial: { spokes: masks[idx], outerRing: false, centerDot: true },
        frame: {
          shape: frames3[dist3Index(r, c, shiftFrame)],
          dashed: (r + c) % 2 === 1,
        },
      });
    }
  }

  const target = cells[8];
  const [visA, visB] = targetVisiblePair;

  return {
    cells,
    ruleFamily: 'logic',
    ruleCount: 3,
    ruleSummary: [
      describeLogicRule(op, axis, order, 'Radial Spokes'),
      `Outer Frame: Distribution of 3 (${frames3.join(', ')}) across rows and columns`,
      'Frame Stroke: Alternates Solid / Dashed in a checkerboard parity across the 3×3 matrix',
    ],
    discrimination: 1.8,
    buildDistractors: (r) => {
      const list: { cell: MatrixCellSpec; label: string }[] = [];
      // Balanced Cartesian distractors: combine wrong frame × wrong logic so solving 1 rule doesn't eliminate all lures
      const altSpokesList = getCompetingLogicOps(op)
        .slice(0, 3)
        .map((altOp) => ({
          spokes: applyLogicOp(visA, visB, altOp),
          label: `Wrong Principle (${LOGIC_OP_SHORT[altOp]})`,
        }));
      for (const f of frames3) {
        for (const dashed of [false, true]) {
          if (f !== target.frame!.shape || dashed !== target.frame!.dashed) {
            const cand = cloneCell(target);
            cand.frame = { shape: f, dashed };
            list.push({ cell: cand, label: 'Near Miss (Frame)' });
          }
          for (const alt of altSpokesList.slice(0, 2)) {
            const cand = cloneCell(target);
            cand.frame = { shape: f, dashed };
            cand.radial!.spokes = [...alt.spokes];
            list.push({ cell: cand, label: alt.label });
          }
        }
      }

      // Correct frame, 1-spoke flip
      for (let i = 0; i < 8; i++) {
        const cand = cloneCell(target);
        cand.radial!.spokes[i] = !cand.radial!.spokes[i];
        list.push({ cell: cand, label: 'Near Miss (1 Spoke)' });
      }
      return shuffle(r, list);
    },
  };
}

/** Tier 10 (b ≈ +2.35): Apex 4-Rule Composition — 45° Asymmetric Rotation + Dist-3 Fill + Dist-3 Inner Core + Satellite Orbit (or Mixed Logic + Orbit + Frame) */
function genTier10(rng: () => number): GeneratedRaw {
  const cells: MatrixCellSpec[] = [];

  if (rng() < 0.5) {
    // 3x3 Pip Grid Logic (mixed op/axis/order) + Orbiting Satellite + Outer Frame Dist-3
    const pipStyle = pick(rng, ['dot', 'square'] as const);
    const frames3 = shuffle(rng, FRAME_SHAPES);
    const shiftFrame: 1 | 2 = rng() < 0.5 ? 1 : 2;
    const satStart = Math.floor(rng() * 8);
    const satStepCol = pick(rng, [1, -1, 2, -2]);
    const satStepRow = pick(rng, [2, -2]);
    const { op, axis, order } = pickLogicConfig(rng, ['xor', 'xnor', 'diff', 'rdiff'], true, true);
    const { masks, targetVisiblePair } = generateLogicGrid(rng, 9, op, axis, order, 3, 5);

    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const idx = r * 3 + c;
        cells.push({
          pipGrid: { cells: masks[idx], pipStyle },
          frame: {
            shape: frames3[dist3Index(r, c, shiftFrame)],
            dashed: false,
          },
          satellite: {
            position: ((satStart + c * satStepCol + r * satStepRow) % 8 + 8) % 8,
            shape: 'diamond',
            filled: (r + c) % 2 === 0,
          },
        });
      }
    }

    const target = cells[8];
    const [visA, visB] = targetVisiblePair;

    return {
      cells,
      ruleFamily: 'composition',
      ruleCount: 4,
      ruleSummary: [
        describeLogicRule(op, axis, order, '3×3 Inner Lattice'),
        `Outer Frame: Distribution of 3 (${frames3.join(', ')}) across rows and columns`,
        `Perimeter Diamond: Moves ${Math.abs(satStepCol) * 45}° ${satStepCol > 0 ? 'clockwise' : 'counter-clockwise'} per column and ${Math.abs(satStepRow) * 45}° per row`,
        'Perimeter Diamond Fill: Alternates Solid / Outline on every adjacent step',
      ],
      discrimination: 1.85,
      buildDistractors: (r) => {
        const list: { cell: MatrixCellSpec; label: string }[] = [];
        // Balanced Cartesian distractors across frame × orbit × logic × fill
        const altLogics = getCompetingLogicOps(op).slice(0, 2);
        const orbitOffsets = [0, 1, -1, 2];
        for (const f of frames3) {
          for (const d of orbitOffsets) {
            const pos = ((target.satellite!.position + d) % 8 + 8) % 8;
            if (f !== target.frame!.shape || d !== 0) {
              const c = cloneCell(target);
              c.frame!.shape = f;
              c.satellite!.position = pos;
              list.push({ cell: c, label: d === 0 ? 'Near Miss (Frame)' : 'Near Miss (Orbit + Frame)' });
            }
          }
        }
        const wrongFill = cloneCell(target);
        wrongFill.satellite!.filled = !wrongFill.satellite!.filled;
        list.push({ cell: wrongFill, label: 'Near Miss (Marker Fill)' });

        for (const altOp of altLogics) {
          for (const f of frames3.slice(0, 2)) {
            const wrongLogic = cloneCell(target);
            wrongLogic.frame!.shape = f;
            wrongLogic.pipGrid!.cells = applyLogicOp(visA, visB, altOp);
            list.push({ cell: wrongLogic, label: `Wrong Principle (${LOGIC_OP_SHORT[altOp]})` });
          }
        }

        for (let i = 0; i < 9; i++) {
          const c = cloneCell(target);
          c.pipGrid!.cells[i] = !c.pipGrid!.cells[i];
          list.push({ cell: c, label: 'Near Miss (1 Lattice Node)' });
        }
        return shuffle(r, list);
      },
    };
  }

  // 4-rule Geometric Composition: 45° directional rotation + Dist-3 Fill + Dist-3 Inner Core + Orbiting Satellite
  const shape = pick(rng, ['chevron', 'triangle'] as const);
  const fills3 = shuffle(rng, DISTINCT_FILLS_3);
  const inner3 = pickDistinct(rng, ['dot', 'square', 'plus', 'ring'] as const, 3);
  const shiftFill: 1 | 2 = rng() < 0.5 ? 1 : 2;
  const shiftInner: 1 | 2 = shiftFill === 1 ? 2 : 1;
  const rotStart = pick(rng, [0, 45, 90, 180]);
  const rotStepCol = pick(rng, [45, -45]);
  const rotStepRow = pick(rng, [90, -90]);
  const satStart = Math.floor(rng() * 8);
  const satStepCol = -Math.sign(rotStepCol) * 2; // Moves opposite to central figure rotation!

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      cells.push({
        primary: {
          shape,
          fill: fills3[dist3Index(r, c, shiftFill)],
          size: 'lg',
          rotation: ((rotStart + c * rotStepCol + r * rotStepRow) % 360 + 360) % 360,
          count: 1,
        },
        inner: {
          shape: inner3[dist3Index(r, c, shiftInner)],
          fill: fills3[dist3Index(r, c, shiftFill)] === 'solid' ? 'outline' : 'solid',
          rotation: 0,
        },
        satellite: {
          position: ((satStart + c * satStepCol + r) % 8 + 8) % 8,
          shape: 'square',
          filled: true,
        },
      });
    }
  }

  const target = cells[8];
  return {
    cells,
    ruleFamily: 'composition',
    ruleCount: 4,
    ruleSummary: [
      `Central ${SHAPE_NAMES[shape]}: Rotates ${Math.abs(rotStepCol)}° ${rotStepCol > 0 ? 'clockwise' : 'counter-clockwise'} across rows and 90° down columns`,
      `Shading: Distribution of 3 (${fills3.map((f) => FILL_NAMES[f]).join(', ')})`,
      'Inner Core: Independent Distribution of 3 along the opposite diagonal',
      `Satellite Square: Orbits 90° ${satStepCol > 0 ? 'clockwise' : 'counter-clockwise'} across columns (counter-rotating) and +45° per row`,
    ],
    discrimination: 1.85,
    buildDistractors: (r) => {
      const list: { cell: MatrixCellSpec; label: string }[] = [];
      for (const da of [45, -45, 90, 180]) {
        const c = cloneCell(target);
        c.primary!.rotation = ((target.primary!.rotation + da) % 360 + 360) % 360;
        list.push({ cell: c, label: 'Near Miss (Angle)' });
      }
      for (const f of fills3) {
        if (f !== target.primary!.fill) {
          const c = cloneCell(target);
          c.primary!.fill = f;
          c.inner!.fill = f === 'solid' ? 'outline' : 'solid';
          list.push({ cell: c, label: 'Near Miss (Shading)' });
        }
      }
      for (const ins of inner3) {
        if (ins !== target.inner!.shape) {
          const c = cloneCell(target);
          c.inner!.shape = ins;
          list.push({ cell: c, label: 'Near Miss (Inner Core)' });
        }
      }
      for (const ds of [1, -1, 2]) {
        const c = cloneCell(target);
        c.satellite!.position = ((target.satellite!.position + ds) % 8 + 8) % 8;
        list.push({ cell: c, label: 'Near Miss (Orbit)' });
      }
      return shuffle(r, list);
    },
  };
}

/**
 * Tier 11 (b ≈ +2.85): Coupled Apex — Interactive cross-layer rules that resist independent elimination:
 *  - Variant A: Frame stroke parity couples to 3x3 lattice operator (Solid -> XOR, Dashed -> XNOR)
 *               + Modular satellite addition ((Col 1 + Col 2) mod 8 = Col 3) + Frame Dist-3.
 *  - Variant B: Modular count arithmetic (((Col 1 + Col 2 - 1) mod 4) + 1)
 *               + Coupled rotation (rotation = (rowStart + count * 45°) mod 360)
 *               + Main-diagonal shading constancy.
 */
function genTier11(rng: () => number): GeneratedRaw {
  const cells: MatrixCellSpec[] = [];

  if (rng() < 0.5) {
    const pipStyle = pick(rng, ['dot', 'square'] as const);
    const frames3 = shuffle(rng, FRAME_SHAPES);
    const shiftFrame: 1 | 2 = rng() < 0.5 ? 1 : 2;
    const solidIsEven = rng() < 0.5;

    for (let r = 0; r < 3; r++) {
      const isDashedRow = solidIsEven ? r % 2 === 1 : r % 2 === 0;
      const rowOp: LogicOp = isDashedRow ? 'xnor' : 'xor';
      const [m0, m1, m2] = generateLogicTriplet(rng, 9, rowOp, '0_1_to_2', 3, 5);
      const masks = [m0, m1, m2];

      const p0 = Math.floor(rng() * 8);
      const p1 = 1 + Math.floor(rng() * 7);
      const p2 = (p0 + p1) % 8;
      const positions = [p0, p1, p2];

      for (let c = 0; c < 3; c++) {
        cells.push({
          pipGrid: { cells: masks[c], pipStyle },
          frame: {
            shape: frames3[dist3Index(r, c, shiftFrame)],
            dashed: isDashedRow,
          },
          satellite: {
            position: positions[c],
            shape: 'diamond',
            filled: !isDashedRow,
          },
        });
      }
    }

    const target = cells[8];
    const r3a = cells[6].pipGrid!.cells;
    const r3b = cells[7].pipGrid!.cells;
    const targetOp: LogicOp = target.frame!.dashed ? 'xnor' : 'xor';
    const altOp: LogicOp = targetOp === 'xor' ? 'xnor' : 'xor';

    return {
      cells,
      ruleFamily: 'composition',
      ruleCount: 4,
      ruleSummary: [
        'Coupled Rule: Outer frame stroke governs the 3×3 lattice operator — Solid rows use XOR, Dashed rows use XNOR',
        'Modular Orbit: Satellite position in Column 3 equals (Column 1 + Column 2) mod 8 around the 8-point compass',
        `Outer Frame: Distribution of 3 (${frames3.join(', ')}) across rows and columns`,
        'Stroke & Marker Fill: Rows alternate Solid/Filled vs. Dashed/Outline',
      ],
      discrimination: 1.95,
      buildDistractors: (r) => {
        const list: { cell: MatrixCellSpec; label: string }[] = [];
        const logicVariants: { cells: boolean[]; label: string }[] = [
          { cells: [...target.pipGrid!.cells], label: 'Near Miss (Orbit/Frame)' },
          { cells: applyLogicOp(r3a, r3b, altOp), label: `Wrong Coupled Op (${LOGIC_OP_SHORT[altOp]})` },
          { cells: applyLogicOp(r3a, r3b, 'or'), label: 'Wrong Principle (OR)' },
          { cells: applyLogicOp(r3a, r3b, 'and'), label: 'Wrong Principle (AND)' },
        ];
        const posOffsets = [0, 1, -1, 2];

        // Balanced Cartesian grid: 4 logic variants × 4 positions across frames
        for (let lvIdx = 0; lvIdx < logicVariants.length; lvIdx++) {
          const lv = logicVariants[lvIdx];
          for (const d of posOffsets) {
            for (const f of frames3.slice(0, 2)) {
              const pos = ((target.satellite!.position + d) % 8 + 8) % 8;
              if (lvIdx === 0 && d === 0 && f === target.frame!.shape) continue;
              const cand = cloneCell(target);
              cand.pipGrid!.cells = [...lv.cells];
              cand.satellite!.position = pos;
              cand.frame!.shape = f;
              list.push({ cell: cand, label: lv.label });
            }
          }
        }
        return shuffle(r, list);
      },
    };
  }

  // Variant B: Modular Count + Coupled Rotation + Main-Diagonal Shading
  const shape = pick(rng, ['chevron', 'triangle'] as const);
  const fills3 = shuffle(rng, DISTINCT_FILLS_3);
  const baseAngles = [0, 90, 180];

  for (let r = 0; r < 3; r++) {
    const c0 = 1 + Math.floor(rng() * 4);
    const c1 = 1 + Math.floor(rng() * 4);
    const c2 = ((c0 + c1 - 1) % 4) + 1;
    const counts = [c0, c1, c2];

    for (let c = 0; c < 3; c++) {
      const cnt = counts[c];
      const diagIdx = ((c - r) % 3 + 3) % 3; // Constant along main diagonals!
      cells.push({
        primary: {
          shape,
          fill: fills3[diagIdx],
          size: 'md',
          rotation: ((baseAngles[r] + cnt * 45) % 360 + 360) % 360,
          count: cnt,
        },
      });
    }
  }

  const target = cells[8];
  return {
    cells,
    ruleFamily: 'composition',
    ruleCount: 3,
    ruleSummary: [
      'Modular Count: Column 3 count equals ((Column 1 + Column 2 − 1) mod 4) + 1 (wrapping 1–4)',
      `Coupled Rotation: Each ${SHAPE_NAMES[shape].toLowerCase()} rotates by its own count × 45° from the row baseline`,
      `Main-Diagonal Shading: Shading (${fills3.map((f) => FILL_NAMES[f]).join(', ')}) stays constant along every top-left to bottom-right diagonal`,
    ],
    discrimination: 1.95,
    buildDistractors: (r) => {
      const list: { cell: MatrixCellSpec; label: string }[] = [];
      const countChoices = [1, 2, 3, 4];
      const angleOffsets = [0, 45, -45, 90];
      for (const cnt of countChoices) {
        for (const da of angleOffsets) {
          for (const fill of fills3) {
            const rot = ((target.primary!.rotation + da) % 360 + 360) % 360;
            if (cnt === target.primary!.count && da === 0 && fill === target.primary!.fill) continue;
            const cand = cloneCell(target);
            cand.primary!.count = cnt;
            cand.primary!.rotation = rot;
            cand.primary!.fill = fill;
            list.push({
              cell: cand,
              label: cnt !== target.primary!.count ? 'Wrong Modular Count' : 'Near Miss (Coupled Angle/Fill)',
            });
          }
        }
      }
      return shuffle(r, list);
    },
  };
}

const TIER_GENERATORS: Record<number, (rng: () => number) => GeneratedRaw> = {
  0: genTier0,
  1: genTier1,
  2: genTier2,
  3: genTier3,
  4: genTier4,
  5: genTier5,
  6: genTier6,
  7: genTier7,
  8: genTier8,
  9: genTier9,
  10: genTier10,
  11: genTier11,
};

/**
 * Generates a fully validated, procedurally constructed 3x3 Raven/matRiks/SGMT matrix item
 * calibrated to targetDifficulty (IRT b parameter in [-2.2, +2.5]).
 * Guarantees:
 *  - Exactly 9 matrix cells (0..7 stimulus, 8 target)
 *  - Strictly unique response options (8 for Tiers 1-5, 12 for Tiers 6-8, 16 for Tiers 9-10)
 *  - Correct answer placed uniformly at random among options
 */
export function generateMatrixItem(
  targetDifficulty: number,
  seed: number = Math.floor(Math.random() * 1_000_000_000)
): MatrixItem {
  const rng = createRng(seed);
  const tier = difficultyToTier(targetDifficulty);
  const gen = TIER_GENERATORS[tier] ?? genTier5;
  const raw = gen(rng);

  const optionCount = tier >= 9 ? 16 : tier >= 6 ? 12 : 8;
  const neededDistractors = optionCount - 1;

  const targetCell = raw.cells[8];
  const targetKey = serializeCell(targetCell);

  const seenKeys = new Set<string>([targetKey]);
  const distractors: { cell: MatrixCellSpec; label: string }[] = [];

  // Pull structured domain-authentic distractors first
  const candidates = raw.buildDistractors(rng);
  for (const cand of candidates) {
    if (distractors.length >= neededDistractors) break;
    const key = serializeCell(cand.cell);
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      distractors.push(cand);
    }
  }

  // Fallback structured mutations if fewer than neededDistractors unique distractors were found
  let safety = 0;
  while (distractors.length < neededDistractors && safety < 320) {
    safety++;
    const severity: 1 | 2 = tier >= 6 && safety < 90 ? 1 : 2;
    const mutated = mutateCell(rng, targetCell, severity);
    const key = serializeCell(mutated);
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      distractors.push({ cell: mutated, label: 'Systematic Variant' });
    }
  }

  // Combine target + distractors and shuffle cleanly
  const combined = [
    { cell: cloneCell(targetCell), label: 'Correct', isTarget: true },
    ...distractors.slice(0, neededDistractors).map((d) => ({ ...d, isTarget: false })),
  ];
  const shuffled = shuffle(rng, combined);
  const correctIndex = shuffled.findIndex((x) => x.isTarget);

  // Calibrate exact item difficulty around tier base + small bounded variation
  const baseB = tierToBaseDifficulty(tier);
  const jitter = (rng() - 0.5) * 0.16;
  const calibratedB = Number(
    Math.max(-2.8, Math.min(3.1, (baseB * 0.7 + targetDifficulty * 0.3) + jitter)).toFixed(2)
  );

  return {
    id: `mtx-${tier}-${seed.toString(36)}`,
    seed,
    tier,
    difficulty: calibratedB,
    discrimination: raw.discrimination,
    guessing: Number((1 / optionCount).toFixed(4)),
    ruleFamily: raw.ruleFamily,
    ruleCount: raw.ruleCount,
    ruleSummary: raw.ruleSummary,
    cells: raw.cells,
    options: shuffled.map((x) => x.cell),
    correctIndex,
    distractorTypes: shuffled.map((x) => x.label),
  };
}
