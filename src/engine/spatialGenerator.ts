import { difficultyToTier, tierToBaseDifficulty } from './psychometrics';
import type {
  CubeFaceGlyph,
  CubeGlyphType,
  CubeNetCell,
  CubeNetOption,
  CubeNetStimulus,
  FoldLine,
  IsometricCubeFace,
  MentalRotationOption,
  MentalRotationStimulus,
  PaperFoldingOption,
  PaperFoldingStimulus,
  PaperFoldStep,
  Point2D,
  PuzzlePieceSpec,
  SpatialItem,
  SpatialSubfactor,
  SpatialTaskFilter,
  SpatialTaskType,
  Vec3,
  VisualPuzzleOption,
  VisualPuzzleStimulus,
} from './types';

// ============================================================================
// Deterministic Seeded PRNG (Mulberry32)
// ============================================================================
class Rng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0 || 1;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }

  shuffle<T>(arr: readonly T[]): T[] {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
}

// ============================================================================
// Linear Algebra & 3D Discrete Rotation Group (24 Proper Rotations of the Cube)
// ============================================================================
export type Mat3 = [Vec3, Vec3, Vec3];

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function mulMat3Vec3(m: Mat3, v: Vec3): Vec3 {
  return [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
  ];
}

function eqVec3(a: Vec3, b: Vec3): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

function negVec3(v: Vec3): Vec3 {
  return [v[0] === 0 ? 0 : -v[0], v[1] === 0 ? 0 : -v[1], v[2] === 0 ? 0 : -v[2]];
}

const SIGNED_AXES: Vec3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

// All 24 proper orthogonal rotation matrices (det = +1) on Z^3
export const CUBE_ROTATIONS_24: Mat3[] = (() => {
  const mats: Mat3[] = [];
  for (const xAxis of SIGNED_AXES) {
    for (const yAxis of SIGNED_AXES) {
      if (dot3(xAxis, yAxis) !== 0) continue;
      const zAxis = cross3(xAxis, yAxis);
      mats.push([
        [xAxis[0], yAxis[0], zAxis[0]],
        [xAxis[1], yAxis[1], zAxis[1]],
        [xAxis[2], yAxis[2], zAxis[2]],
      ]);
    }
  }
  return mats;
})();

export function normalizeVoxels(voxels: Vec3[]): Vec3[] {
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  for (const [x, y, z] of voxels) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
  }
  const shifted: Vec3[] = voxels.map(([x, y, z]) => [x - minX, y - minY, z - minZ]);
  shifted.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  return shifted;
}

export function serializeVoxels(voxels: Vec3[]): string {
  return normalizeVoxels(voxels)
    .map(([x, y, z]) => `${x},${y},${z}`)
    .join(';');
}

export function canonicalVoxelSignature(voxels: Vec3[]): string {
  let best = '';
  for (const r of CUBE_ROTATIONS_24) {
    const rotated = voxels.map((v) => mulMat3Vec3(r, v));
    const sig = serializeVoxels(rotated);
    if (best === '' || sig < best) {
      best = sig;
    }
  }
  return best;
}

export function mirrorVoxelsX(voxels: Vec3[]): Vec3[] {
  return normalizeVoxels(voxels.map(([x, y, z]) => [-x, y, z]));
}

export function areVoxelsCongruentUnderSO3(a: Vec3[], b: Vec3[]): boolean {
  if (a.length !== b.length) return false;
  return canonicalVoxelSignature(a) === canonicalVoxelSignature(b);
}

export function isStrictlyChiral(voxels: Vec3[]): boolean {
  return !areVoxelsCongruentUnderSO3(voxels, mirrorVoxelsX(voxels));
}

// ============================================================================
// PIPELINE 1: Mental Rotation (Shepard-Metzler / Vandenberg-Kuse Paradigm, SR)
// ============================================================================
const DIRS_3D: Vec3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

function voxelKey(v: Vec3): string {
  return `${v[0]},${v[1]},${v[2]}`;
}

interface PolycubeSkeleton {
  voxels: Vec3[];
  segments: { dir: Vec3; length: number }[];
  bendCount: number;
}

function generateChiralPolycube(
  rng: Rng,
  targetCubes: number,
  targetBends: number
): PolycubeSkeleton {
  for (let attempt = 0; attempt < 220; attempt++) {
    const voxels: Vec3[] = [[0, 0, 0]];
    const occupied = new Set<string>([voxelKey([0, 0, 0])]);
    const segments: { dir: Vec3; length: number }[] = [];
    let cur: Vec3 = [0, 0, 0];
    let prevDir: Vec3 | null = null;
    let remaining = targetCubes - 1;
    let valid = true;

    const numSegs = targetBends + 1;
    for (let segIdx = 0; segIdx < numSegs; segIdx++) {
      const segsLeft = numSegs - segIdx;
      const minLen = segIdx === 0 ? 2 : 1;
      const maxPossible = Math.max(minLen, remaining - (segsLeft - 1));
      const segLen =
        segsLeft === 1
          ? remaining
          : Math.min(maxPossible, rng.int(minLen, Math.min(3, maxPossible)));

      if (segLen <= 0) {
        valid = false;
        break;
      }

      const candidateDirs = rng.shuffle(
        DIRS_3D.filter((d) => !prevDir || dot3(d, prevDir) === 0)
      );

      let chosenDir: Vec3 | null = null;
      for (const dir of candidateDirs) {
        let ok = true;
        let probe: Vec3 = cur;
        const added: Vec3[] = [];

        for (let step = 0; step < segLen; step++) {
          const next: Vec3 = [probe[0] + dir[0], probe[1] + dir[1], probe[2] + dir[2]];
          const key = voxelKey(next);
          if (occupied.has(key)) {
            ok = false;
            break;
          }
          // Prevent unintended face-touching with any voxel other than the immediate predecessor
          for (const adj of DIRS_3D) {
            const nb: Vec3 = [next[0] + adj[0], next[1] + adj[1], next[2] + adj[2]];
            if (eqVec3(nb, probe)) continue;
            if (occupied.has(voxelKey(nb))) {
              ok = false;
              break;
            }
          }
          if (!ok) break;
          added.push(next);
          probe = next;
        }

        if (ok) {
          for (const v of added) {
            voxels.push(v);
            occupied.add(voxelKey(v));
          }
          cur = probe;
          chosenDir = dir;
          segments.push({ dir, length: segLen });
          remaining -= segLen;
          break;
        }
      }

      if (!chosenDir) {
        valid = false;
        break;
      }
      prevDir = chosenDir;
    }

    if (!valid || voxels.length !== targetCubes) continue;

    // Require spanning all 3 axes (true 3D figure, never planar) and strict chirality
    const xs = new Set(voxels.map((v) => v[0])).size;
    const ys = new Set(voxels.map((v) => v[1])).size;
    const zs = new Set(voxels.map((v) => v[2])).size;
    if (xs < 2 || ys < 2 || zs < 2) continue;

    if (isStrictlyChiral(voxels)) {
      return {
        voxels: normalizeVoxels(voxels),
        segments,
        bendCount: segments.length - 1,
      };
    }
  }

  // Deterministic guaranteed-chiral Shepard-Metzler fallback (10 cubes, 3 bends)
  const fallback: Vec3[] = [
    [0, 0, 0],
    [1, 0, 0],
    [2, 0, 0],
    [2, 1, 0],
    [2, 2, 0],
    [2, 2, 1],
    [2, 2, 2],
    [1, 2, 2],
    [0, 2, 2],
    [0, 2, 3],
  ];
  return {
    voxels: normalizeVoxels(fallback),
    segments: [
      { dir: [1, 0, 0], length: 2 },
      { dir: [0, 1, 0], length: 2 },
      { dir: [0, 0, 1], length: 2 },
      { dir: [-1, 0, 0], length: 2 },
      { dir: [0, 0, 1], length: 1 },
    ],
    bendCount: 4,
  };
}

function buildFromSegments(segments: { dir: Vec3; length: number }[]): Vec3[] | null {
  const voxels: Vec3[] = [[0, 0, 0]];
  const occupied = new Set<string>([voxelKey([0, 0, 0])]);
  let cur: Vec3 = [0, 0, 0];

  for (const seg of segments) {
    for (let step = 0; step < seg.length; step++) {
      const next: Vec3 = [cur[0] + seg.dir[0], cur[1] + seg.dir[1], cur[2] + seg.dir[2]];
      const key = voxelKey(next);
      if (occupied.has(key)) return null;
      for (const adj of DIRS_3D) {
        const nb: Vec3 = [next[0] + adj[0], next[1] + adj[1], next[2] + adj[2]];
        if (eqVec3(nb, cur)) continue;
        if (occupied.has(voxelKey(nb))) return null;
      }
      voxels.push(next);
      occupied.add(key);
      cur = next;
    }
  }
  return normalizeVoxels(voxels);
}

function generateDistortedPolycube(
  rng: Rng,
  base: PolycubeSkeleton,
  forbiddenSigs: Set<string>
): Vec3[] | null {
  const indices = rng.shuffle(base.segments.map((_, idx) => idx));
  for (const idx of indices) {
    const origDir = base.segments[idx].dir;
    const prevDir = idx > 0 ? base.segments[idx - 1].dir : null;
    const altDirs = rng.shuffle(
      DIRS_3D.filter(
        (d) =>
          !eqVec3(d, origDir) &&
          (!prevDir || dot3(d, prevDir) === 0)
      )
    );
    for (const altDir of altDirs) {
      const mutated = base.segments.map((s, i) =>
        i === idx ? { ...s, dir: altDir } : s
      );
      const built = buildFromSegments(mutated);
      if (!built) continue;
      const sig = canonicalVoxelSignature(built);
      if (!forbiddenSigs.has(sig)) {
        return built;
      }
    }
  }
  // Fallback: shift one unit length between two arms
  for (let i = 0; i < base.segments.length; i++) {
    for (let j = 0; j < base.segments.length; j++) {
      if (i === j || base.segments[i].length <= 1) continue;
      const mutated = base.segments.map((s, idx) =>
        idx === i
          ? { ...s, length: s.length - 1 }
          : idx === j
            ? { ...s, length: s.length + 1 }
            : s
      );
      const built = buildFromSegments(mutated);
      if (!built) continue;
      const sig = canonicalVoxelSignature(built);
      if (!forbiddenSigs.has(sig)) {
        return built;
      }
    }
  }
  return null;
}

function generateMentalRotationItem(tier: number, difficulty: number, seed: number): SpatialItem {
  const rng = new Rng(seed);
  const cubeCount = tier <= 2 ? 8 : tier <= 5 ? 9 : tier <= 8 ? 10 : 11;
  const bendCount = tier <= 3 ? 3 : tier <= 8 ? 4 : 4;

  const base = generateChiralPolycube(rng, cubeCount, bendCount);
  const mirrored = mirrorVoxelsX(base.voxels);

  // Reference view angle: clear 3/4 isometric perspective with crisp depth separation
  const refRx = rng.pick([22, 26, -24, 28]);
  const refRy = rng.pick([32, -34, 38, -30]);
  const refRz = rng.pick([-8, 6, 10, -10]);
  const refRot: Vec3 = [refRx, refRy, refRz];

  // Angular disparity scales monotonically with IRT difficulty (35 deg -> 170 deg)
  const baseDisparity = Math.round(40 + (tier / 11) * 125 + rng.int(-8, 8));
  const angularDisparityDeg = Math.max(35, Math.min(172, baseDisparity));

  // Distribute angular disparity across axes (mostly Y-axis yaw for easy, full 3D compound SO(3) for hard)
  const signY = rng.pick([1, -1]);
  const signX = rng.pick([1, -1]);
  const signZ = rng.pick([1, -1]);
  let targetRot: Vec3;
  if (tier <= 2) {
    targetRot = [refRx + signX * 6, refRy + signY * angularDisparityDeg, refRz];
  } else if (tier <= 6) {
    const dy = Math.round(angularDisparityDeg * 0.78);
    const dx = Math.round(angularDisparityDeg * 0.34);
    targetRot = [refRx + signX * dx, refRy + signY * dy, refRz + signZ * 18];
  } else {
    const dy = Math.round(angularDisparityDeg * 0.65);
    const dx = Math.round(angularDisparityDeg * 0.52);
    const dz = Math.round(angularDisparityDeg * 0.45);
    targetRot = [refRx + signX * dx, refRy + signY * dy, refRz + signZ * dz];
  }

  const forbiddenSigs = new Set<string>([canonicalVoxelSignature(base.voxels)]);
  const mirrorSig = canonicalVoxelSignature(mirrored);

  // Build 5 distinct distractors: mix of chiral enantiomorphs & limb distortions
  const distractorEntries: { opt: MentalRotationOption; label: string }[] = [];
  const usedMirrorAngles = new Set<number>();

  // 2 chiral enantiomorphs (3 at high tiers for stricter chirality discrimination)
  const mirrorCount = tier >= 6 ? 3 : 2;
  for (let i = 0; i < mirrorCount; i++) {
    let yaw = ((refRy + (i + 1) * 65 + rng.int(-15, 15)) % 360 + 360) % 360;
    while (usedMirrorAngles.has(Math.round(yaw / 20))) {
      yaw = (yaw + 47) % 360;
    }
    usedMirrorAngles.add(Math.round(yaw / 20));
    distractorEntries.push({
      opt: {
        voxels: mirrored,
        rotationDeg: [
          refRx + rng.pick([-28, -16, 18, 30]),
          yaw - 180,
          refRz + rng.pick([-25, 12, 28, -14]),
        ],
        isMirrored: true,
        isDistorted: false,
      },
      label: 'Reflected Enantiomorph (Mirror Twin)',
    });
  }
  forbiddenSigs.add(mirrorSig);

  // Fill remaining distractors with structurally distorted limbs
  while (distractorEntries.length < 5) {
    const dist = generateDistortedPolycube(rng, base, forbiddenSigs);
    if (dist) {
      forbiddenSigs.add(canonicalVoxelSignature(dist));
      distractorEntries.push({
        opt: {
          voxels: dist,
          rotationDeg: [
            refRx + rng.int(-45, 45),
            refRy + rng.pick([-120, -75, 65, 110, 155]) + rng.int(-12, 12),
            refRz + rng.int(-35, 35),
          ],
          isMirrored: false,
          isDistorted: true,
        },
        label: 'Structural Limb Distortion',
      });
    } else {
      // Fallback: additional distinctly rotated enantiomorph
      distractorEntries.push({
        opt: {
          voxels: mirrored,
          rotationDeg: [
            refRx + rng.int(-50, 50),
            refRy + 90 + distractorEntries.length * 42,
            refRz + rng.int(-40, 40),
          ],
          isMirrored: true,
          isDistorted: false,
        },
        label: 'Reflected Enantiomorph (Mirror Twin)',
      });
    }
  }

  const allEntries: { opt: MentalRotationOption; label: string; isCorrect: boolean }[] = [
    {
      opt: {
        voxels: base.voxels,
        rotationDeg: targetRot,
        isMirrored: false,
        isDistorted: false,
      },
      label: 'Correct SO(3) Rotation',
      isCorrect: true,
    },
    ...distractorEntries.map((d) => ({ ...d, isCorrect: false })),
  ];

  const shuffled = rng.shuffle(allEntries);
  const correctIndex = shuffled.findIndex((e) => e.isCorrect);

  const stimulus: MentalRotationStimulus = {
    kind: 'mental_rotation',
    referenceVoxels: base.voxels,
    referenceRotationDeg: refRot,
    angularDisparityDeg,
    bendCount: base.bendCount,
    cubeCount: base.voxels.length,
    options: shuffled.map((e) => e.opt),
  };

  return {
    id: `gv-mr-${tier}-${seed.toString(36)}`,
    seed,
    tier,
    difficulty,
    discrimination: Number((1.15 + tier * 0.055).toFixed(2)),
    guessing: Number((1 / 6).toFixed(4)),
    taskType: 'mental_rotation',
    subfactor: 'SR',
    prompt: 'Which 3D figure is a rigid rotation of the reference polycube?',
    transformationSummary: [
      `Target skeleton: ${base.voxels.length} connected unit cubes with ${base.bendCount} orthogonal 90° bends (strictly chiral).`,
      `Rigid SO(3) angular disparity: Δθ ≈ ${angularDisparityDeg}° from reference orientation.`,
      `Distractors combine mirror-reflected enantiomorphs (x → −x) and structurally altered limb bends under uniform locked lighting.`,
    ],
    stimulus,
    correctIndex,
    distractorTypes: shuffled.map((e) => e.label),
  };
}

// ============================================================================
// PIPELINE 2: Paper Folding Test (PFT — Affine Reflection Chain, Vz)
// ============================================================================
interface LayeredPolygon {
  poly: Point2D[];
  history: FoldLine[];
}

export function reflectPointAcrossLine(p: Point2D, line: FoldLine): Point2D {
  const denom = line.a * line.a + line.b * line.b;
  const dist = (line.a * p[0] + line.b * p[1] + line.c) / denom;
  return [p[0] - 2 * dist * line.a, p[1] - 2 * dist * line.b];
}

export function polygonArea(poly: Point2D[]): number {
  if (poly.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) * 0.5;
}

export function clipPolygonHalfPlane(
  poly: Point2D[],
  a: number,
  b: number,
  c: number,
  keepPositive: boolean
): Point2D[] {
  if (poly.length < 3) return [];
  const sign = keepPositive ? 1 : -1;
  const eps = 1e-7;
  const evalPt = (p: Point2D) => sign * (a * p[0] + b * p[1] + c);

  const out: Point2D[] = [];
  for (let i = 0; i < poly.length; i++) {
    const curr = poly[i];
    const prev = poly[(i + poly.length - 1) % poly.length];
    const currVal = evalPt(curr);
    const prevVal = evalPt(prev);
    const currIn = currVal >= -eps;
    const prevIn = prevVal >= -eps;

    if (currIn !== prevIn) {
      const denom = prevVal - currVal;
      if (Math.abs(denom) > 1e-9) {
        const t = prevVal / denom;
        out.push([prev[0] + t * (curr[0] - prev[0]), prev[1] + t * (curr[1] - prev[1])]);
      }
    }
    if (currIn) {
      out.push(curr);
    }
  }

  // Remove near-duplicate vertices
  const cleaned: Point2D[] = [];
  for (const pt of out) {
    const last = cleaned[cleaned.length - 1];
    if (!last || Math.hypot(pt[0] - last[0], pt[1] - last[1]) > 1e-5) {
      cleaned.push(pt);
    }
  }
  if (
    cleaned.length > 1 &&
    Math.hypot(
      cleaned[0][0] - cleaned[cleaned.length - 1][0],
      cleaned[0][1] - cleaned[cleaned.length - 1][1]
    ) < 1e-5
  ) {
    cleaned.pop();
  }
  return cleaned.length >= 3 && polygonArea(cleaned) > 1e-4 ? cleaned : [];
}

export function pointInConvexPolygon(p: Point2D, poly: Point2D[]): boolean {
  if (poly.length < 3) return false;
  let pos = 0;
  let neg = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    const cross = (x2 - x1) * (p[1] - y1) - (y2 - y1) * (p[0] - x1);
    if (cross > 1e-6) pos++;
    else if (cross < -1e-6) neg++;
  }
  return pos === 0 || neg === 0;
}

function minDistanceToPolygonEdges(p: Point2D, poly: Point2D[]): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 1e-9 ? Math.max(0, Math.min(1, ((p[0] - x1) * dx + (p[1] - y1) * dy) / lenSq)) : 0;
    const projX = x1 + t * dx;
    const projY = y1 + t * dy;
    const d = Math.hypot(p[0] - projX, p[1] - projY);
    if (d < best) best = d;
  }
  return best;
}

const FOLD_CATALOG: {
  id: string;
  line: FoldLine;
  complexity: number; // 1 = orthogonal half, 2 = diagonal half, 3 = quarter / corner fold
}[] = [
  {
    id: 'v_right_to_left',
    complexity: 1,
    line: {
      a: -1,
      b: 0,
      c: 0,
      p1: [0, -1],
      p2: [0, 1],
      foldArrowFrom: [0.65, 0],
      foldArrowTo: [-0.65, 0],
      description: 'Fold right half over left across vertical midline (x = 0)',
    },
  },
  {
    id: 'v_left_to_right',
    complexity: 1,
    line: {
      a: 1,
      b: 0,
      c: 0,
      p1: [0, -1],
      p2: [0, 1],
      foldArrowFrom: [-0.65, 0],
      foldArrowTo: [0.65, 0],
      description: 'Fold left half over right across vertical midline (x = 0)',
    },
  },
  {
    id: 'h_bottom_to_top',
    complexity: 1,
    line: {
      a: 0,
      b: -1,
      c: 0,
      p1: [-1, 0],
      p2: [1, 0],
      foldArrowFrom: [0, 0.65],
      foldArrowTo: [0, -0.65],
      description: 'Fold bottom half upward across horizontal midline (y = 0)',
    },
  },
  {
    id: 'h_top_to_bottom',
    complexity: 1,
    line: {
      a: 0,
      b: 1,
      c: 0,
      p1: [-1, 0],
      p2: [1, 0],
      foldArrowFrom: [0, -0.65],
      foldArrowTo: [0, 0.65],
      description: 'Fold top half downward across horizontal midline (y = 0)',
    },
  },
  {
    id: 'diag_tr_to_bl',
    complexity: 2,
    line: {
      a: -Math.SQRT1_2,
      b: Math.SQRT1_2,
      c: 0,
      p1: [-1, -1],
      p2: [1, 1],
      foldArrowFrom: [0.55, -0.55],
      foldArrowTo: [-0.55, 0.55],
      description: 'Fold upper-right corner diagonally to lower-left (y = x)',
    },
  },
  {
    id: 'diag_bl_to_tr',
    complexity: 2,
    line: {
      a: Math.SQRT1_2,
      b: -Math.SQRT1_2,
      c: 0,
      p1: [-1, -1],
      p2: [1, 1],
      foldArrowFrom: [-0.55, 0.55],
      foldArrowTo: [0.55, -0.55],
      description: 'Fold lower-left corner diagonally to upper-right (y = x)',
    },
  },
  {
    id: 'diag_tl_to_br',
    complexity: 2,
    line: {
      a: Math.SQRT1_2,
      b: Math.SQRT1_2,
      c: 0,
      p1: [-1, 1],
      p2: [1, -1],
      foldArrowFrom: [-0.55, -0.55],
      foldArrowTo: [0.55, 0.55],
      description: 'Fold upper-left corner diagonally to lower-right (y = −x)',
    },
  },
  {
    id: 'diag_br_to_tl',
    complexity: 2,
    line: {
      a: -Math.SQRT1_2,
      b: -Math.SQRT1_2,
      c: 0,
      p1: [-1, 1],
      p2: [1, -1],
      foldArrowFrom: [0.55, 0.55],
      foldArrowTo: [-0.55, -0.55],
      description: 'Fold lower-right corner diagonally to upper-left (y = −x)',
    },
  },
  {
    id: 'quarter_left_in',
    complexity: 3,
    line: {
      a: 1,
      b: 0,
      c: 0.5,
      p1: [-0.5, -1],
      p2: [-0.5, 1],
      foldArrowFrom: [-0.82, 0],
      foldArrowTo: [-0.18, 0],
      description: 'Fold left strip inward across x = −0.5',
    },
  },
  {
    id: 'quarter_right_in',
    complexity: 3,
    line: {
      a: -1,
      b: 0,
      c: 0.5,
      p1: [0.5, -1],
      p2: [0.5, 1],
      foldArrowFrom: [0.82, 0],
      foldArrowTo: [0.18, 0],
      description: 'Fold right strip inward across x = +0.5',
    },
  },
  {
    id: 'quarter_top_in',
    complexity: 3,
    line: {
      a: 0,
      b: 1,
      c: 0.5,
      p1: [-1, -0.5],
      p2: [1, -0.5],
      foldArrowFrom: [0, -0.82],
      foldArrowTo: [0, -0.18],
      description: 'Fold top strip downward across y = −0.5',
    },
  },
  {
    id: 'quarter_bottom_in',
    complexity: 3,
    line: {
      a: 0,
      b: -1,
      c: 0.5,
      p1: [-1, 0.5],
      p2: [1, 0.5],
      foldArrowFrom: [0, 0.82],
      foldArrowTo: [0, 0.18],
      description: 'Fold bottom strip upward across y = +0.5',
    },
  },
];

export function applyFoldToLayers(
  layers: LayeredPolygon[],
  line: FoldLine
): { nextLayers: LayeredPolygon[]; movedArea: number; keptArea: number } {
  const nextLayers: LayeredPolygon[] = [];
  let movedArea = 0;
  let keptArea = 0;

  for (const layer of layers) {
    const stationary = clipPolygonHalfPlane(layer.poly, line.a, line.b, line.c, true);
    const moving = clipPolygonHalfPlane(layer.poly, line.a, line.b, line.c, false);

    if (stationary.length >= 3) {
      keptArea += polygonArea(stationary);
      nextLayers.push({
        poly: stationary,
        history: layer.history,
      });
    }
    if (moving.length >= 3) {
      movedArea += polygonArea(moving);
      const reflected = moving.map((pt) => reflectPointAcrossLine(pt, line));
      nextLayers.push({
        poly: reflected,
        history: [...layer.history, line],
      });
    }
  }

  return { nextLayers, movedArea, keptArea };
}

export function traceUnfoldedHoles(
  layers: LayeredPolygon[],
  punches: Point2D[],
  skipFoldIndex = -1
): Point2D[] {
  const raw: Point2D[] = [];
  for (const punch of punches) {
    for (const layer of layers) {
      if (!pointInConvexPolygon(punch, layer.poly)) continue;
      let pt: Point2D = [punch[0], punch[1]];
      for (let i = layer.history.length - 1; i >= 0; i--) {
        if (i === skipFoldIndex) continue;
        pt = reflectPointAcrossLine(pt, layer.history[i]);
      }
      if (Math.abs(pt[0]) <= 0.96 && Math.abs(pt[1]) <= 0.96) {
        raw.push(pt);
      }
    }
  }
  return dedupePoints(raw, 0.06);
}

function dedupePoints(pts: Point2D[], eps: number): Point2D[] {
  const out: Point2D[] = [];
  for (const p of pts) {
    if (!out.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < eps)) {
      out.push([Number(p[0].toFixed(4)), Number(p[1].toFixed(4))]);
    }
  }
  out.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return out;
}

function holeSetSignature(pts: Point2D[]): string {
  return dedupePoints(pts, 0.08)
    .map(([x, y]) => `${Math.round(x * 12)},${Math.round(y * 12)}`)
    .join('|');
}

function minPairwiseDistance(pts: Point2D[]): number {
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
      if (d < best) best = d;
    }
  }
  return best;
}

function generatePaperFoldingItem(tier: number, difficulty: number, seed: number): SpatialItem {
  const rng = new Rng(seed);
  const foldCount = tier <= 3 ? 2 : tier <= 8 ? 3 : 3;
  const punchCount = tier >= 9 ? 2 : 1;
  const maxComplexity = tier <= 2 ? 1 : tier <= 6 ? 2 : 3;

  const baseSquare: Point2D[] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];

  let chosenSteps: PaperFoldStep[] = [];
  let finalLayers: LayeredPolygon[] = [];
  let chosenPunches: Point2D[] = [];
  let trueHoles: Point2D[] = [];

  for (let attempt = 0; attempt < 120; attempt++) {
    let layers: LayeredPolygon[] = [{ poly: baseSquare, history: [] }];
    const steps: PaperFoldStep[] = [];
    const usedIds = new Set<string>();
    const eligible = FOLD_CATALOG.filter((f) => f.complexity <= maxComplexity);
    let ok = true;

    for (let f = 0; f < foldCount; f++) {
      // On mid/high tiers encourage at least one diagonal or quarter fold
      const pool =
        f === foldCount - 1 && tier >= 4 && !steps.some((s) => Math.abs(s.foldLine.a) > 0.1 && Math.abs(s.foldLine.b) > 0.1)
          ? eligible.filter((e) => e.complexity >= 2 && !usedIds.has(e.id))
          : eligible.filter((e) => !usedIds.has(e.id));

      const candidates = rng.shuffle(pool.length > 0 ? pool : eligible);
      let applied = false;

      for (const cand of candidates) {
        const { nextLayers, movedArea, keptArea } = applyFoldToLayers(layers, cand.line);
        // Require a real visible fold (both moved and stationary regions non-trivial)
        if (movedArea > 0.18 && keptArea > 0.18) {
          steps.push({
            polygonsBefore: layers.map((l) => l.poly),
            polygonsAfter: nextLayers.map((l) => l.poly),
            foldLine: cand.line,
          });
          layers = nextLayers;
          usedIds.add(cand.id);
          applied = true;
          break;
        }
      }

      if (!applied) {
        ok = false;
        break;
      }
    }

    if (!ok) continue;

    // Sample candidate punch points on a clean interior grid
    const gridPts: Point2D[] = [];
    for (let gx = -0.78; gx <= 0.78; gx += 0.13) {
      for (let gy = -0.78; gy <= 0.78; gy += 0.13) {
        const pt: Point2D = [Number(gx.toFixed(3)), Number(gy.toFixed(3))];
        const containing = layers.filter((l) => pointInConvexPolygon(pt, l.poly));
        if (containing.length < 2) continue;
        const minEdgeDist = Math.min(
          ...containing.map((l) => minDistanceToPolygonEdges(pt, l.poly))
        );
        if (minEdgeDist >= 0.13) {
          gridPts.push(pt);
        }
      }
    }

    if (gridPts.length < punchCount) continue;

    const shuffledPts = rng.shuffle(gridPts);
    const punches: Point2D[] = [shuffledPts[0]];
    if (punchCount === 2) {
      const second = shuffledPts.find(
        (p) => Math.hypot(p[0] - punches[0][0], p[1] - punches[0][1]) >= 0.34
      );
      if (!second) continue;
      punches.push(second);
    }

    const holes = traceUnfoldedHoles(layers, punches);
    if (
      holes.length >= 2 &&
      holes.length <= 10 &&
      minPairwiseDistance(holes) >= 0.2
    ) {
      chosenSteps = steps;
      finalLayers = layers;
      chosenPunches = punches;
      trueHoles = holes;
      break;
    }
  }

  // Deterministic guaranteed fallback if random search didn't hit
  if (chosenSteps.length === 0) {
    const f1 = FOLD_CATALOG[0].line;
    const f2 = FOLD_CATALOG[2].line;
    const l0: LayeredPolygon[] = [{ poly: baseSquare, history: [] }];
    const r1 = applyFoldToLayers(l0, f1);
    const r2 = applyFoldToLayers(r1.nextLayers, f2);
    chosenSteps = [
      { polygonsBefore: l0.map((l) => l.poly), polygonsAfter: r1.nextLayers.map((l) => l.poly), foldLine: f1 },
      { polygonsBefore: r1.nextLayers.map((l) => l.poly), polygonsAfter: r2.nextLayers.map((l) => l.poly), foldLine: f2 },
    ];
    finalLayers = r2.nextLayers;
    chosenPunches = [[-0.45, -0.55]];
    trueHoles = traceUnfoldedHoles(finalLayers, chosenPunches);
  }

  const creases: [Point2D, Point2D][] = chosenSteps.map((s) => [s.foldLine.p1, s.foldLine.p2]);
  const trueSig = holeSetSignature(trueHoles);
  const usedSigs = new Set<string>([trueSig]);

  const distractors: { holes: Point2D[]; label: string }[] = [];

  const tryAddDistractor = (pts: Point2D[], label: string) => {
    const cleaned = dedupePoints(
      pts.filter((p) => Math.abs(p[0]) <= 0.92 && Math.abs(p[1]) <= 0.92),
      0.08
    );
    if (cleaned.length < 2 || cleaned.length > 12) return;
    if (minPairwiseDistance(cleaned) < 0.16) return;
    const sig = holeSetSignature(cleaned);
    if (usedSigs.has(sig)) return;
    usedSigs.add(sig);
    distractors.push({ holes: cleaned, label });
  };

  // Distractor 1: Omitted reflection step
  for (let skipIdx = 0; skipIdx < chosenSteps.length; skipIdx++) {
    const omitted = traceUnfoldedHoles(finalLayers, chosenPunches, skipIdx);
    tryAddDistractor(omitted, 'Omitted Reflection Step');
  }

  // Distractor 2: Wrong symmetry axis (rotate unfolded pattern 90° or mirror across wrong diagonal)
  tryAddDistractor(
    trueHoles.map(([x, y]) => [-y, x]),
    'Rotated Symmetry Axis (90°)'
  );
  tryAddDistractor(
    trueHoles.map(([x, y]) => [y, x]),
    'Diagonal Axis Swap'
  );
  tryAddDistractor(
    trueHoles.map(([x, y]) => [-x, y]),
    'Horizontal Mirror Error'
  );
  tryAddDistractor(
    trueHoles.map(([x, y]) => [x, -y]),
    'Vertical Mirror Error'
  );

  // Distractor 3: Missing hole or spurious duplicated mirror hole
  if (trueHoles.length >= 3) {
    tryAddDistractor(trueHoles.slice(1), 'Omitted Symmetric Hole');
    tryAddDistractor(trueHoles.slice(0, -1), 'Omitted Symmetric Hole');
  }
  const extraMirrorX = [...trueHoles, ...trueHoles.map(([x, y]): Point2D => [-x, y])];
  tryAddDistractor(extraMirrorX, 'Spurious Reflection Duplication');
  const extraMirrorY = [...trueHoles, ...trueHoles.map(([x, y]): Point2D => [x, -y])];
  tryAddDistractor(extraMirrorY, 'Spurious Reflection Duplication');

  // Distractor 4: Perturbed punch coordinates propagated through exact inverse reflections
  const offsets: Point2D[] = [
    [0.24, 0],
    [-0.24, 0],
    [0, 0.24],
    [0, -0.24],
    [0.2, -0.2],
    [-0.2, 0.2],
  ];
  for (const [dx, dy] of rng.shuffle(offsets)) {
    if (distractors.length >= 5) break;
    const shifted = trueHoles.map(([x, y]): Point2D => [
      Math.max(-0.84, Math.min(0.84, x + dx * (x >= 0 ? 1 : -1))),
      Math.max(-0.84, Math.min(0.84, y + dy * (y >= 0 ? 1 : -1))),
    ]);
    tryAddDistractor(shifted, 'Shifted Hole Alignment');
  }

  // Emergency deterministic fill to always guarantee 5 unique distractors
  let fallbackShift = 0.16;
  while (distractors.length < 5) {
    const shifted = trueHoles.map(([x, y], idx): Point2D => [
      Math.max(-0.84, Math.min(0.84, x + (idx % 2 === 0 ? fallbackShift : -fallbackShift))),
      Math.max(-0.84, Math.min(0.84, y + fallbackShift * 0.7)),
    ]);
    tryAddDistractor(shifted, 'Asymmetric Hole Perturbation');
    fallbackShift += 0.11;
    if (fallbackShift > 0.8) {
      distractors.push({
        holes: [[-0.5, -0.5], [0.5, 0.5]],
        label: 'Asymmetric Hole Perturbation',
      });
    }
  }

  const allEntries: { opt: PaperFoldingOption; label: string; isCorrect: boolean }[] = [
    {
      opt: { holes: trueHoles, creases },
      label: 'Exact Inverse Fold Unfolding',
      isCorrect: true,
    },
    ...distractors.slice(0, 5).map((d) => ({
      opt: { holes: d.holes, creases },
      label: d.label,
      isCorrect: false,
    })),
  ];

  const shuffled = rng.shuffle(allEntries);
  const correctIndex = shuffled.findIndex((e) => e.isCorrect);

  const stimulus: PaperFoldingStimulus = {
    kind: 'paper_folding',
    steps: chosenSteps,
    finalPolygons: finalLayers.map((l) => l.poly),
    punches: chosenPunches,
    options: shuffled.map((e) => e.opt),
  };

  return {
    id: `gv-pft-${tier}-${seed.toString(36)}`,
    seed,
    tier,
    difficulty,
    discrimination: Number((1.2 + tier * 0.05).toFixed(2)),
    guessing: Number((1 / 6).toFixed(4)),
    taskType: 'paper_folding',
    subfactor: 'Vz_fold',
    prompt: 'The square sheet is folded in sequence and punched. Which unfolded sheet matches the holes?',
    transformationSummary: [
      ...chosenSteps.map((s, idx) => `Fold ${idx + 1}: ${s.foldLine.description}.`),
      `Inverse reflection chain ∏ Tₖ⁻¹ unfolds ${chosenPunches.length} punch${chosenPunches.length > 1 ? 'es' : ''} across active layers into ${trueHoles.length} symmetric holes.`,
    ],
    stimulus,
    correctIndex,
    distractorTypes: shuffled.map((e) => e.label),
  };
}

// ============================================================================
// PIPELINE 3: 3D Surface Unfolding (All 11 Valid Cube Hexomino Nets, Vz)
// ============================================================================
export const HEXOMINO_NETS_11: { name: string; cells: [number, number][] }[] = [
  // Six 1-4-1 nets
  { name: '1-4-1 Cross', cells: [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]] },
  { name: '1-4-1 Offset A', cells: [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2]] },
  { name: '1-4-1 Offset B', cells: [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]] },
  { name: '1-4-1 Offset C', cells: [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [2, 2]] },
  { name: '1-4-1 Offset D', cells: [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [3, 2]] },
  { name: '1-4-1 Centered', cells: [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [2, 2]] },
  // Three 2-3-1 nets
  { name: '2-3-1 Step A', cells: [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [1, 2]] },
  { name: '2-3-1 Step B', cells: [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [2, 2]] },
  { name: '2-3-1 Step C', cells: [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [3, 2]] },
  // One 2-2-2 staircase net
  { name: '2-2-2 Staircase', cells: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]] },
  // One 3-3 split net
  { name: '3-3 Split', cells: [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1], [4, 1]] },
];

export interface FoldedFaceFrame {
  faceId: number;
  normal: Vec3;
  u: Vec3; // local right (+col)
  up: Vec3; // local up (-row)
}

/**
 * Exactly folds any valid 6-cell hexomino net onto the 6 outward faces of a unit cube.
 * Maintains a right-handed orthonormal frame (u × up = normal) for every face.
 */
export function foldCubeNet(cells: [number, number][]): FoldedFaceFrame[] {
  const byKey = new Map<string, number>();
  cells.forEach(([c, r], idx) => byKey.set(`${c},${r}`, idx));

  const frames = new Map<number, FoldedFaceFrame>();
  const queue: number[] = [0];
  frames.set(0, {
    faceId: 0,
    normal: [0, 0, 1],
    u: [1, 0, 0],
    up: [0, 1, 0],
  });

  while (queue.length > 0) {
    const idx = queue.shift()!;
    const [c, r] = cells[idx];
    const f = frames.get(idx)!;

    const neighbors: { dc: number; dr: number; next: () => { normal: Vec3; u: Vec3; up: Vec3 } }[] = [
      // Right (+col): bend right flap back into -normal
      { dc: 1, dr: 0, next: () => ({ normal: f.u, u: negVec3(f.normal), up: f.up }) },
      // Left (-col): bend left flap back into -normal
      { dc: -1, dr: 0, next: () => ({ normal: negVec3(f.u), u: f.normal, up: f.up }) },
      // Up (-row): bend top flap back into -normal
      { dc: 0, dr: -1, next: () => ({ normal: f.up, u: f.u, up: negVec3(f.normal) }) },
      // Down (+row): bend bottom flap back into -normal
      { dc: 0, dr: 1, next: () => ({ normal: negVec3(f.up), u: f.u, up: f.normal }) },
    ];

    for (const nb of neighbors) {
      const nIdx = byKey.get(`${c + nb.dc},${r + nb.dr}`);
      if (nIdx !== undefined && !frames.has(nIdx)) {
        const nextFrame = nb.next();
        frames.set(nIdx, { faceId: nIdx, ...nextFrame });
        queue.push(nIdx);
      }
    }
  }

  return cells.map((_, idx) => frames.get(idx)!);
}

// Compute 3D vector for a glyph's canonical "up" direction after clockwise 90° steps in (u, up) basis
function glyphUpVector3D(u: Vec3, up: Vec3, cwSteps: number): Vec3 {
  const s = ((cwSteps % 4) + 4) % 4;
  if (s === 0) return up;
  if (s === 1) return u;
  if (s === 2) return negVec3(up);
  return negVec3(u);
}

// Compute clockwise rotationSteps ∈ {0,1,2,3} of gUp relative to target slot basis (slotU, slotUp)
function rotationStepsInSlot(gUp: Vec3, slotU: Vec3, slotUp: Vec3): number {
  if (eqVec3(gUp, slotUp)) return 0;
  if (eqVec3(gUp, slotU)) return 1;
  if (eqVec3(gUp, negVec3(slotUp))) return 2;
  if (eqVec3(gUp, negVec3(slotU))) return 3;
  return 0;
}

// Canonical isometric view slot bases (all satisfy slotU × slotUp = slotNormal)
const ISO_TOP = { normal: [0, 1, 0] as Vec3, u: [1, 0, 0] as Vec3, up: [0, 0, -1] as Vec3 };
const ISO_LEFT = { normal: [0, 0, 1] as Vec3, u: [1, 0, 0] as Vec3, up: [0, 1, 0] as Vec3 };
const ISO_RIGHT = { normal: [1, 0, 0] as Vec3, u: [0, 0, -1] as Vec3, up: [0, 1, 0] as Vec3 };

export function computeAllValidIsometricViews(
  frames: FoldedFaceFrame[],
  glyphs: CubeFaceGlyph[]
): CubeNetOption[] {
  const views: CubeNetOption[] = [];

  for (const r of CUBE_ROTATIONS_24) {
    const rotated = frames.map((f) => ({
      faceId: f.faceId,
      normal: mulMat3Vec3(r, f.normal),
      u: mulMat3Vec3(r, f.u),
      up: mulMat3Vec3(r, f.up),
    }));

    const topF = rotated.find((f) => eqVec3(f.normal, ISO_TOP.normal))!;
    const leftF = rotated.find((f) => eqVec3(f.normal, ISO_LEFT.normal))!;
    const rightF = rotated.find((f) => eqVec3(f.normal, ISO_RIGHT.normal))!;

    const mapFace = (
      f: typeof topF,
      slot: typeof ISO_TOP
    ): IsometricCubeFace => {
      const g = glyphs[f.faceId];
      const gUp = glyphUpVector3D(f.u, f.up, g.rotationSteps);
      return {
        faceId: f.faceId,
        glyph: g.glyph,
        accent: g.accent,
        rotationSteps: rotationStepsInSlot(gUp, slot.u, slot.up),
      };
    };

    views.push({
      top: mapFace(topF, ISO_TOP),
      left: mapFace(leftF, ISO_LEFT),
      right: mapFace(rightF, ISO_RIGHT),
    });
  }

  return views;
}

function serializeCubeOption(opt: CubeNetOption): string {
  const f = (face: IsometricCubeFace) => `${face.glyph}:${face.accent}:${face.rotationSteps}`;
  return `${f(opt.top)}|${f(opt.left)}|${f(opt.right)}`;
}

const ALL_CUBE_GLYPHS: CubeGlyphType[] = [
  'arrow',
  'l_bracket',
  'half_split',
  't_bar',
  'chevron',
  'corner_dot',
  'notched_disc',
  'flag',
];

function generateCubeNetItem(tier: number, difficulty: number, seed: number): SpatialItem {
  const rng = new Rng(seed);
  // Easy tiers prefer canonical 1-4-1 nets; harder tiers include 2-3-1, 2-2-2, and 3-3 nets
  const netPool =
    tier <= 3
      ? HEXOMINO_NETS_11.slice(0, 6)
      : tier <= 7
        ? HEXOMINO_NETS_11.slice(0, 9)
        : HEXOMINO_NETS_11;
  const chosenNet = rng.pick(netPool);

  // Randomly rotate/mirror the 2D net layout for novelty
  const rot90Count = rng.int(0, 3);
  const flipX = rng.next() < 0.5;
  let transformedCoords: [number, number][] = chosenNet.cells.map(([c, r]) => {
    let x = flipX ? -c : c;
    let y = r;
    for (let k = 0; k < rot90Count; k++) {
      [x, y] = [-y, x];
    }
    return [x, y];
  });
  const minC = Math.min(...transformedCoords.map(([c]) => c));
  const minR = Math.min(...transformedCoords.map(([, r]) => r));
  transformedCoords = transformedCoords.map(([c, r]) => [c - minC, r - minR]);

  // Assign 6 distinct orientation-sensitive geometric glyphs
  const pickedGlyphs = rng.shuffle(ALL_CUBE_GLYPHS).slice(0, 6);
  const accents: ('ink' | 'cobalt' | 'teal')[] = rng.shuffle([
    'ink',
    'ink',
    'cobalt',
    'cobalt',
    'teal',
    'teal',
  ]);
  const faceGlyphs: CubeFaceGlyph[] = pickedGlyphs.map((g, i) => ({
    glyph: g,
    rotationSteps: rng.int(0, 3),
    accent: accents[i],
  }));

  const netCells: CubeNetCell[] = transformedCoords.map(([col, row], idx) => ({
    col,
    row,
    faceId: idx,
    glyph: faceGlyphs[idx],
  }));

  const frames = foldCubeNet(transformedCoords);
  const allValidViews = computeAllValidIsometricViews(frames, faceGlyphs);
  const validSignatures = new Set(allValidViews.map(serializeCubeOption));

  // Pick a target view where the 3 visible faces are spread across the net
  const targetView = rng.pick(allValidViews);

  // Find opposite face map for generating impossible opposite-face distractors
  const oppositeFaceOf = (faceId: number): number => {
    const n = frames[faceId].normal;
    const opp = frames.find((f) => eqVec3(f.normal, negVec3(n)))!;
    return opp.faceId;
  };

  const usedOptionSigs = new Set<string>([serializeCubeOption(targetView)]);
  const distractors: { opt: CubeNetOption; label: string }[] = [];

  const tryAdd = (cand: CubeNetOption, label: string) => {
    const sig = serializeCubeOption(cand);
    if (validSignatures.has(sig) || usedOptionSigs.has(sig)) return;
    usedOptionSigs.add(sig);
    distractors.push({ opt: cand, label });
  };

  // Distractor A: Swap adjacent Left and Right faces (impossible chiral mirror fold!)
  tryAdd(
    { top: targetView.top, left: targetView.right, right: targetView.left },
    'Adjacent Face Swap (Chiral Error)'
  );

  // Distractor B: Rotate one glyph 90° or 180° (subtle orientation error — primary high-tier lure)
  const slots: ('top' | 'left' | 'right')[] = rng.shuffle(['top', 'left', 'right']);
  const rotDeltas = tier >= 5 ? [1, 3, 2] : [2, 1, 3];
  for (const slot of slots) {
    for (const delta of rotDeltas) {
      if (distractors.length >= (tier >= 5 ? 4 : 3)) break;
      const baseView = rng.next() < 0.5 ? targetView : rng.pick(allValidViews);
      const mutated: CubeNetOption = {
        ...baseView,
        [slot]: {
          ...baseView[slot],
          rotationSteps: (baseView[slot].rotationSteps + delta) % 4,
        },
      };
      tryAdd(
        mutated,
        delta === 2 ? '180° Glyph Orientation Error' : '90° Glyph Orientation Error'
      );
    }
  }

  // Distractor C: Opposite face intrusion (impossible adjacency on a cube)
  for (const baseView of rng.shuffle(allValidViews)) {
    if (distractors.length >= 5) break;
    const oppTopId = oppositeFaceOf(baseView.left.faceId);
    const oppGlyph = faceGlyphs[oppTopId];
    tryAdd(
      {
        top: {
          faceId: oppTopId,
          glyph: oppGlyph.glyph,
          accent: oppGlyph.accent,
          rotationSteps: rng.int(0, 3),
        },
        left: baseView.left,
        right: baseView.right,
      },
      'Opposite Faces Adjacent (Impossible Fold)'
    );
  }

  // Distractor D: Additional adjacent face swaps on other corners if needed
  for (const baseView of rng.shuffle(allValidViews)) {
    if (distractors.length >= 5) break;
    tryAdd(
      { top: baseView.left, left: baseView.top, right: baseView.right },
      'Adjacent Face Swap (Chiral Error)'
    );
  }

  const allEntries: { opt: CubeNetOption; label: string; isCorrect: boolean }[] = [
    { opt: targetView, label: 'Valid Folded 3D Cube', isCorrect: true },
    ...distractors.slice(0, 5).map((d) => ({ ...d, isCorrect: false })),
  ];

  const shuffled = rng.shuffle(allEntries);
  const correctIndex = shuffled.findIndex((e) => e.isCorrect);

  const stimulus: CubeNetStimulus = {
    kind: 'cube_net',
    netName: chosenNet.name,
    netCells,
    options: shuffled.map((e) => e.opt),
  };

  return {
    id: `gv-cube-${tier}-${seed.toString(36)}`,
    seed,
    tier,
    difficulty,
    discrimination: Number((1.2 + tier * 0.055).toFixed(2)),
    guessing: Number((1 / 6).toFixed(4)),
    taskType: 'cube_net',
    subfactor: 'Vz_cube',
    prompt: 'Fold the 2D hexomino net outward so the symbols stay visible. Which 3D cube matches?',
    transformationSummary: [
      `Hexomino topology: ${chosenNet.name} net folded via 90° orthogonal face-frame propagation.`,
      `Only Option #${correctIndex + 1} preserves both valid 3-face corner chirality and exact glyph orientations.`,
      `Distractors introduce impossible opposite-face adjacencies, chiral face swaps, or 90°/180° glyph rotations.`,
    ],
    stimulus,
    correctIndex,
    distractorTypes: shuffled.map((e) => e.label),
  };
}

// ============================================================================
// PIPELINE 4: Visual Puzzles / Form Board (Polygon Dissection, CF / SS)
// ============================================================================
function regularPolygon(sides: number, radius: number, offsetDeg = 0): Point2D[] {
  const pts: Point2D[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = ((offsetDeg + (i * 360) / sides) * Math.PI) / 180;
    pts.push([Number((Math.cos(angle) * radius).toFixed(4)), Number((Math.sin(angle) * radius).toFixed(4))]);
  }
  return pts;
}

const SILHOUETTES: { name: string; vertices: Point2D[]; minTier: number }[] = [
  { name: 'Regular Hexagon', vertices: regularPolygon(6, 0.88, 0), minTier: 0 },
  { name: 'Square Frame', vertices: regularPolygon(4, 0.92, 45), minTier: 0 },
  { name: 'Regular Pentagon', vertices: regularPolygon(5, 0.9, -90), minTier: 0 },
  {
    name: 'Chamfered Hexagon',
    vertices: [
      [-0.55, -0.82],
      [0.55, -0.82],
      [0.9, -0.15],
      [0.65, 0.82],
      [-0.65, 0.82],
      [-0.9, -0.15],
    ],
    minTier: 3,
  },
  { name: 'Regular Octagon', vertices: regularPolygon(8, 0.88, 22.5), minTier: 3 },
  {
    name: 'Asymmetric Pentagon',
    vertices: [
      [-0.35, -0.88],
      [0.72, -0.62],
      [0.88, 0.35],
      [-0.18, 0.88],
      [-0.86, 0.15],
    ],
    minTier: 6,
  },
  {
    name: 'Irregular Hexagon',
    vertices: [
      [-0.6, -0.78],
      [0.42, -0.86],
      [0.9, -0.08],
      [0.52, 0.8],
      [-0.45, 0.84],
      [-0.88, 0.1],
    ],
    minTier: 6,
  },
];

function polygonCentroid(poly: Point2D[]): Point2D {
  let cx = 0;
  let cy = 0;
  for (const [x, y] of poly) {
    cx += x;
    cy += y;
  }
  return [cx / poly.length, cy / poly.length];
}

function centerPolygon(poly: Point2D[]): Point2D[] {
  const [cx, cy] = polygonCentroid(poly);
  return poly.map(([x, y]) => [Number((x - cx).toFixed(4)), Number((y - cy).toFixed(4))]);
}

function rotatePolygon(poly: Point2D[], deg: number): Point2D[] {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return poly.map(([x, y]) => [
    Number((x * cos - y * sin).toFixed(4)),
    Number((x * sin + y * cos).toFixed(4)),
  ]);
}

function minInteriorAngleDeg(poly: Point2D[]): number {
  let minDeg = 180;
  for (let i = 0; i < poly.length; i++) {
    const prev = poly[(i + poly.length - 1) % poly.length];
    const curr = poly[i];
    const next = poly[(i + 1) % poly.length];
    const v1x = prev[0] - curr[0];
    const v1y = prev[1] - curr[1];
    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];
    const d1 = Math.hypot(v1x, v1y);
    const d2 = Math.hypot(v2x, v2y);
    if (d1 < 1e-5 || d2 < 1e-5) return 0;
    const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (d1 * d2)));
    const deg = (Math.acos(cos) * 180) / Math.PI;
    if (deg < minDeg) minDeg = deg;
  }
  return minDeg;
}

export function partitionPolygon(
  silhouette: Point2D[],
  pieceCount: number,
  rng: Rng
): Point2D[][] {
  const totalArea = polygonArea(silhouette);

  for (let attempt = 0; attempt < 90; attempt++) {
    let pieces: Point2D[][] = [silhouette];
    let ok = true;

    while (pieces.length < pieceCount) {
      // Split the largest piece along a clean randomized cutting line near its centroid
      pieces.sort((a, b) => polygonArea(b) - polygonArea(a));
      const target = pieces[0];
      const [cx, cy] = polygonCentroid(target);
      let splitDone = false;

      for (let cutTry = 0; cutTry < 30; cutTry++) {
        const theta = rng.next() * Math.PI;
        const a = Math.cos(theta);
        const b = Math.sin(theta);
        const offset = (rng.next() - 0.5) * 0.28;
        const c = -(a * cx + b * cy) + offset;

        const p1 = clipPolygonHalfPlane(target, a, b, c, true);
        const p2 = clipPolygonHalfPlane(target, a, b, c, false);

        const minAreaRatio = pieceCount === 3 ? 0.21 : 0.16;
        if (
          p1.length >= 3 &&
          p2.length >= 3 &&
          polygonArea(p1) >= totalArea * minAreaRatio &&
          polygonArea(p2) >= totalArea * minAreaRatio &&
          minInteriorAngleDeg(p1) >= 40 &&
          minInteriorAngleDeg(p2) >= 40
        ) {
          pieces = [p1, p2, ...pieces.slice(1)];
          splitDone = true;
          break;
        }
      }

      if (!splitDone) {
        ok = false;
        break;
      }
    }

    if (ok && pieces.length === pieceCount) {
      return pieces;
    }
  }

  // Deterministic fallback dissection of the silhouette
  const cut1 = clipPolygonHalfPlane(silhouette, 1, 0.25, 0.05, true);
  const cut2 = clipPolygonHalfPlane(silhouette, 1, 0.25, 0.05, false);
  const cut2a = clipPolygonHalfPlane(cut2, -0.2, 1, 0, true);
  const cut2b = clipPolygonHalfPlane(cut2, -0.2, 1, 0, false);
  const base = [cut1, cut2a, cut2b].filter((p) => p.length >= 3);
  if (pieceCount === 4 && base[0]) {
    const c1a = clipPolygonHalfPlane(base[0], 0.15, 1, 0.05, true);
    const c1b = clipPolygonHalfPlane(base[0], 0.15, 1, 0.05, false);
    if (c1a.length >= 3 && c1b.length >= 3) {
      return [c1a, c1b, base[1], base[2]];
    }
  }
  return base;
}

function distortPieceAspectRatio(verts: Point2D[], sx: number, sy: number): Point2D[] {
  return centerPolygon(verts.map(([x, y]) => [x * sx, y * sy]));
}

function distortPieceShear(verts: Point2D[], shearK: number): Point2D[] {
  return centerPolygon(verts.map(([x, y]) => [x + shearK * y, y]));
}

function distortPieceVertexShift(verts: Point2D[], idx: number, factor: number): Point2D[] {
  const out = verts.map((v, i): Point2D =>
    i === idx ? [v[0] * factor, v[1] * factor] : [v[0], v[1]]
  );
  return centerPolygon(out);
}

function generateVisualPuzzleItem(tier: number, difficulty: number, seed: number): SpatialItem {
  const rng = new Rng(seed);
  const pieceCount = tier >= 7 ? 4 : 3;
  const eligible = SILHOUETTES.filter((s) => s.minTier <= tier);
  const silhouetteSpec = rng.pick(eligible);

  const rawPieces = partitionPolygon(silhouetteSpec.vertices, pieceCount, rng);

  // Build canonical rotated solution pieces
  const rotationAngles =
    tier <= 3
      ? [30, -45, 90, -60, 120, -90]
      : [35, 72, 115, 148, 205, 250, 295, 325];

  const solutionPieces: PuzzlePieceSpec[] = rawPieces.map((targetVerts, idx) => {
    const centered = centerPolygon(targetVerts);
    const rot = rng.pick(rotationAngles);
    return {
      vertices: rotatePolygon(centered, rot),
      targetVertices: targetVerts,
      rotationDeg: rot,
      shade: idx % 4,
    };
  });

  // Distortion severity scales subtly tighter on higher tiers
  const scaleFactor = tier <= 3 ? 1.32 : tier <= 7 ? 1.24 : 1.18;
  const shearAmount = tier <= 3 ? 0.44 : tier <= 7 ? 0.36 : 0.28;
  const vertexScale = tier <= 3 ? 1.38 : tier <= 7 ? 1.28 : 1.21;

  const makeDistractorOption = (
    mutate: (piece: PuzzlePieceSpec, idx: number) => PuzzlePieceSpec
  ): VisualPuzzleOption => ({
    pieces: solutionPieces.map((p, idx) => mutate(p, idx)),
  });

  const idxA = 0;
  const idxB = Math.min(1, solutionPieces.length - 1);
  const idxC = Math.min(2, solutionPieces.length - 1);

  const distractorEntries: { opt: VisualPuzzleOption; label: string }[] = [
    {
      opt: makeDistractorOption((p, idx) =>
        idx === idxA
          ? { ...p, vertices: rotatePolygon(distortPieceAspectRatio(centerPolygon(p.targetVertices), scaleFactor, 1 / scaleFactor), p.rotationDeg + 20) }
          : { ...p, vertices: rotatePolygon(centerPolygon(p.targetVertices), p.rotationDeg + 35) }
      ),
      label: 'Scaled Aspect Ratio Distortion',
    },
    {
      opt: makeDistractorOption((p, idx) =>
        idx === idxB
          ? { ...p, vertices: rotatePolygon(distortPieceShear(centerPolygon(p.targetVertices), shearAmount), p.rotationDeg - 25) }
          : { ...p, vertices: rotatePolygon(centerPolygon(p.targetVertices), p.rotationDeg - 40) }
      ),
      label: 'Modified Edge Angle (Shear)',
    },
    {
      opt: makeDistractorOption((p, idx) =>
        idx === idxC
          ? { ...p, vertices: rotatePolygon(distortPieceVertexShift(centerPolygon(p.targetVertices), 0, vertexScale), p.rotationDeg + 45) }
          : { ...p, vertices: rotatePolygon(centerPolygon(p.targetVertices), p.rotationDeg + 15) }
      ),
      label: 'Altered Corner Proportion',
    },
    {
      opt: makeDistractorOption((p, idx) =>
        idx === idxA || idx === idxB
          ? {
              ...p,
              vertices: rotatePolygon(
                distortPieceAspectRatio(centerPolygon(p.targetVertices), 1 / scaleFactor, scaleFactor),
                p.rotationDeg - 55
              ),
            }
          : p
      ),
      label: 'Dual-Piece Aspect Mismatch',
    },
    {
      opt: makeDistractorOption((p, idx) =>
        idx === idxA
          ? { ...p, vertices: rotatePolygon(distortPieceShear(centerPolygon(p.targetVertices), -shearAmount), p.rotationDeg + 70) }
          : idx === idxC
            ? { ...p, vertices: rotatePolygon(distortPieceVertexShift(centerPolygon(p.targetVertices), 1, 0.72), p.rotationDeg - 30) }
            : p
      ),
      label: 'Compound Angle & Scale Lure',
    },
  ];

  const allEntries: { opt: VisualPuzzleOption; label: string; isCorrect: boolean }[] = [
    {
      opt: { pieces: solutionPieces },
      label: 'Exact Silhouette Partition',
      isCorrect: true,
    },
    ...distractorEntries.map((d) => ({ ...d, isCorrect: false })),
  ];

  const shuffled = rng.shuffle(allEntries);
  const correctIndex = shuffled.findIndex((e) => e.isCorrect);

  const stimulus: VisualPuzzleStimulus = {
    kind: 'visual_puzzle',
    silhouetteName: silhouetteSpec.name,
    silhouette: silhouetteSpec.vertices,
    solutionPieces,
    options: shuffled.map((e) => e.opt),
  };

  return {
    id: `gv-vp-${tier}-${seed.toString(36)}`,
    seed,
    tier,
    difficulty,
    discrimination: Number((1.15 + tier * 0.05).toFixed(2)),
    guessing: Number((1 / 6).toFixed(4)),
    taskType: 'visual_puzzle',
    subfactor: 'CF',
    prompt: `Which set of ${pieceCount} rotated pieces reassembles cleanly into the target silhouette without overlap?`,
    transformationSummary: [
      `Target silhouette (${silhouetteSpec.name}) partitioned by exact cutting planes into ${pieceCount} non-overlapping polygons.`,
      `Each piece in Option #${correctIndex + 1} is rigidly rotated in 2D while preserving exact edge angles and total area.`,
      `Distractors introduce aspect-ratio scaling, affine edge-angle shear, or vertex shifts that prevent exact closure.`,
    ],
    stimulus,
    correctIndex,
    distractorTypes: shuffled.map((e) => e.label),
  };
}

// ============================================================================
// Public Unified Spatial Item Generator
// ============================================================================
const TASK_ROTATION_ORDER: SpatialTaskType[] = [
  'mental_rotation',
  'paper_folding',
  'cube_net',
  'visual_puzzle',
];

export function selectSpatialTaskForTrial(
  trialIndex: number,
  filter: SpatialTaskFilter,
  seed: number
): SpatialTaskType {
  if (filter !== 'all') return filter;
  // Balanced cycling across all 4 Gv paradigms with a deterministic seed offset
  const offset = Math.abs(seed) % TASK_ROTATION_ORDER.length;
  return TASK_ROTATION_ORDER[(trialIndex + offset) % TASK_ROTATION_ORDER.length];
}

export function generateSpatialItem(
  targetDifficulty: number,
  seed: number,
  taskType?: SpatialTaskType
): SpatialItem {
  const tier = difficultyToTier(targetDifficulty);
  const baseB = tierToBaseDifficulty(tier);
  const rng = new Rng(seed ^ 0x9e3779b9);
  const jitter = Number(((rng.next() - 0.5) * 0.24).toFixed(2));
  const difficulty = Number(Math.max(-2.6, Math.min(3.0, baseB + jitter)).toFixed(2));

  const chosenType: SpatialTaskType =
    taskType ?? TASK_ROTATION_ORDER[Math.abs(seed) % TASK_ROTATION_ORDER.length];

  switch (chosenType) {
    case 'mental_rotation':
      return generateMentalRotationItem(tier, difficulty, seed);
    case 'paper_folding':
      return generatePaperFoldingItem(tier, difficulty, seed);
    case 'cube_net':
      return generateCubeNetItem(tier, difficulty, seed);
    case 'visual_puzzle':
      return generateVisualPuzzleItem(tier, difficulty, seed);
  }
}

export const SPATIAL_SUBFACTOR_META: Record<
  SpatialSubfactor,
  { name: string; code: string; taskType: SpatialTaskType }
> = {
  SR: { name: 'Spatial Relations (Mental Rotation)', code: 'SR', taskType: 'mental_rotation' },
  Vz_fold: { name: 'Visualization (Paper Folding)', code: 'Vz', taskType: 'paper_folding' },
  Vz_cube: { name: 'Visualization (Cube Unfolding)', code: 'Vz', taskType: 'cube_net' },
  CF: { name: 'Closure Flexibility (Visual Puzzles)', code: 'CF / SS', taskType: 'visual_puzzle' },
};
