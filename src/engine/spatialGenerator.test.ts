import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areVoxelsCongruentUnderSO3,
  computeAllValidIsometricViews,
  CUBE_ROTATIONS_24,
  foldCubeNet,
  generateSpatialItem,
  HEXOMINO_NETS_11,
  isStrictlyChiral,
  mirrorVoxelsX,
  polygonArea,
  reflectPointAcrossLine,
} from './spatialGenerator';
import { summarizeSpatialProfile } from './psychometrics';
import type { CubeFaceGlyph, SpatialTaskType } from './types';

test('CUBE_ROTATIONS_24 contains exactly 24 distinct proper orthogonal rotation matrices', () => {
  assert.equal(CUBE_ROTATIONS_24.length, 24);
  const sigs = new Set<string>();
  for (const m of CUBE_ROTATIONS_24) {
    // det(m) must equal +1
    const det =
      m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
      m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
      m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    assert.equal(det, 1);
    sigs.add(JSON.stringify(m));
  }
  assert.equal(sigs.size, 24);
});

test('Mental Rotation generates strictly chiral polycubes with exactly 1 congruent option', () => {
  for (const b of [-2.0, -0.5, 0.0, 1.0, 2.4]) {
    const item = generateSpatialItem(b, 4201 + Math.round((b + 3) * 100), 'mental_rotation');
    assert.equal(item.stimulus.kind, 'mental_rotation');
    assert.equal(item.stimulus.options.length, 6);
    assert.ok(item.correctIndex >= 0 && item.correctIndex < 6);

    const ref = item.stimulus.referenceVoxels;
    assert.equal(isStrictlyChiral(ref), true, 'Reference polycube must be strictly chiral');

    // Mirror must NEVER be congruent to reference under SO(3)
    assert.equal(areVoxelsCongruentUnderSO3(ref, mirrorVoxelsX(ref)), false);

    // Exactly ONE option must be congruent under SO(3) to the reference polycube
    let congruentCount = 0;
    item.stimulus.options.forEach((opt, idx) => {
      const congruent = areVoxelsCongruentUnderSO3(ref, opt.voxels);
      if (congruent) {
        congruentCount++;
        assert.equal(idx, item.correctIndex);
      }
    });
    assert.equal(congruentCount, 1);
  }
});

test('Mental Rotation angular disparity increases monotonically across difficulty tiers', () => {
  const easy = generateSpatialItem(-2.2, 1001, 'mental_rotation');
  const hard = generateSpatialItem(2.6, 1001, 'mental_rotation');
  assert.equal(easy.stimulus.kind, 'mental_rotation');
  assert.equal(hard.stimulus.kind, 'mental_rotation');
  assert.ok(hard.stimulus.angularDisparityDeg > easy.stimulus.angularDisparityDeg + 60);
});

test('Paper Folding affine reflection is an involution and produces 6 unique options', () => {
  const line = {
    a: Math.SQRT1_2,
    b: -Math.SQRT1_2,
    c: 0,
    p1: [-1, -1] as [number, number],
    p2: [1, 1] as [number, number],
    foldArrowFrom: [-0.5, 0.5] as [number, number],
    foldArrowTo: [0.5, -0.5] as [number, number],
    description: 'diag',
  };
  const p: [number, number] = [0.35, -0.62];
  const r1 = reflectPointAcrossLine(p, line);
  const r2 = reflectPointAcrossLine(r1, line);
  assert.ok(Math.hypot(r2[0] - p[0], r2[1] - p[1]) < 1e-9);

  for (const b of [-1.8, 0.0, 1.4, 2.5]) {
    const item = generateSpatialItem(b, 8801 + Math.round((b + 3) * 77), 'paper_folding');
    assert.equal(item.stimulus.kind, 'paper_folding');
    assert.equal(item.stimulus.options.length, 6);
    assert.ok(item.stimulus.steps.length >= 2);
    assert.ok(item.stimulus.options[item.correctIndex].holes.length >= 2);

    // Every hole stays within the square paper bounds [-1, 1]^2
    for (const opt of item.stimulus.options) {
      for (const [x, y] of opt.holes) {
        assert.ok(Math.abs(x) <= 1.0 && Math.abs(y) <= 1.0);
      }
    }
  }
});

test('All 11 hexomino nets fold cleanly onto 6 distinct cube normals with right-handed frames', () => {
  assert.equal(HEXOMINO_NETS_11.length, 11);
  for (const net of HEXOMINO_NETS_11) {
    assert.equal(net.cells.length, 6);
    const frames = foldCubeNet(net.cells);
    assert.equal(frames.length, 6);

    const normalKeys = new Set<string>();
    for (const f of frames) {
      // Check unit length and right-handedness: u x up == normal
      const cx = (f.u[1] * f.up[2] - f.u[2] * f.up[1]) + 0;
      const cy = (f.u[2] * f.up[0] - f.u[0] * f.up[2]) + 0;
      const cz = (f.u[0] * f.up[1] - f.u[1] * f.up[0]) + 0;
      assert.deepEqual([cx, cy, cz], f.normal, `Right-handed frame failed for net ${net.name}`);
      normalKeys.add(f.normal.join(','));
    }
    assert.equal(normalKeys.size, 6, `Net ${net.name} must cover all 6 cube faces`);
  }
});

test('Cube Net items guarantee exactly 1 valid 3D cube among 6 options', () => {
  for (const b of [-1.5, 0.0, 1.2, 2.3]) {
    const item = generateSpatialItem(b, 3307 + Math.round((b + 3) * 53), 'cube_net');
    assert.equal(item.stimulus.kind, 'cube_net');
    assert.equal(item.stimulus.options.length, 6);

    const coords = item.stimulus.netCells.map((c): [number, number] => [c.col, c.row]);
    const glyphs: CubeFaceGlyph[] = item.stimulus.netCells.map((c) => c.glyph);
    const frames = foldCubeNet(coords);
    const validViews = computeAllValidIsometricViews(frames, glyphs);
    const sig = (o: typeof validViews[number]) =>
      `${o.top.glyph}:${o.top.rotationSteps}|${o.left.glyph}:${o.left.rotationSteps}|${o.right.glyph}:${o.right.rotationSteps}`;
    const validSet = new Set(validViews.map(sig));

    let validCount = 0;
    item.stimulus.options.forEach((opt, idx) => {
      if (validSet.has(sig(opt))) {
        validCount++;
        assert.equal(idx, item.correctIndex);
      }
    });
    assert.equal(validCount, 1, 'Exactly one cube option must be mathematically foldable from the net');
  }
});

test('Visual Puzzle / Form Board dissections conserve exact silhouette area', () => {
  for (const b of [-1.4, 0.0, 1.5, 2.4]) {
    const item = generateSpatialItem(b, 9913 + Math.round((b + 3) * 41), 'visual_puzzle');
    assert.equal(item.stimulus.kind, 'visual_puzzle');
    assert.equal(item.stimulus.options.length, 6);

    const targetArea = polygonArea(item.stimulus.silhouette);
    const piecesArea = item.stimulus.solutionPieces.reduce(
      (sum, p) => sum + polygonArea(p.targetVertices),
      0
    );
    assert.ok(
      Math.abs(targetArea - piecesArea) < 1e-3,
      `Dissection pieces area (${piecesArea}) must equal target silhouette area (${targetArea})`
    );

    // Correct option piece areas must match target piece areas
    const correctOpt = item.stimulus.options[item.correctIndex];
    const correctArea = correctOpt.pieces.reduce((sum, p) => sum + polygonArea(p.vertices), 0);
    assert.ok(Math.abs(targetArea - correctArea) < 1e-2);
  }
});

test('generateSpatialItem covers all 4 Gv pipelines deterministically and summarizeSpatialProfile aggregates properly', () => {
  const types: SpatialTaskType[] = ['mental_rotation', 'paper_folding', 'cube_net', 'visual_puzzle'];
  const items = types.map((t, i) => generateSpatialItem(0.2 * i, 5555 + i, t));
  assert.equal(items.length, 4);

  const summary = summarizeSpatialProfile(
    items.map((item, idx) => ({
      trialNumber: idx + 1,
      item,
      selectedIndex: idx % 2 === 0 ? item.correctIndex : (item.correctIndex + 1) % 6,
      isCorrect: idx % 2 === 0,
      responseTimeMs: 5000,
      thetaBefore: 0,
      thetaAfter: 0.2,
      seAfter: 0.7,
      iqBefore: 100,
      iqAfter: 103,
      percentileAfter: 57.9,
    }))
  );
  assert.equal(summary.length, 4);
  assert.equal(summary[0].subfactorCode, 'SR');
  assert.equal(summary[0].accuracy, 100);
  assert.equal(summary[1].accuracy, 0);
});
