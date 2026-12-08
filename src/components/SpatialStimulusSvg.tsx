import type {
  CubeGlyphType,
  CubeNetOption,
  CubeNetStimulus,
  IsometricCubeFace,
  MentalRotationOption,
  PaperFoldingOption,
  PaperFoldingStimulus,
  Point2D,
  PuzzlePieceSpec,
  SpatialStimulus,
  Vec3,
  VisualPuzzleOption,
  VisualPuzzleStimulus,
} from '../engine/types';

// ============================================================================
// 1. 3D Polycube Renderer (Mental Rotation — Exact Lattice Depth Order + Locked Lighting)
// ============================================================================
function degToRad(d: number): number {
  return (d * Math.PI) / 180;
}

function buildRotationMatrixXYZ(rotDeg: Vec3): [Vec3, Vec3, Vec3] {
  const [rx, ry, rz] = rotDeg.map(degToRad);
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);

  // R = Rz * Ry * Rx
  return [
    [cy * cz, cz * sx * sy - cx * sz, cx * cz * sy + sx * sz],
    [cy * sz, cx * cz + sx * sy * sz, cx * sy * sz - cz * sx],
    [-sy, cy * sx, cx * cy],
  ];
}

function applyMat3(m: [Vec3, Vec3, Vec3], v: Vec3): Vec3 {
  return [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
  ];
}

const CUBE_FACE_DEFS: {
  normal: Vec3;
  verts: Vec3[];
}[] = [
  {
    normal: [1, 0, 0],
    verts: [
      [0.5, -0.5, -0.5],
      [0.5, 0.5, -0.5],
      [0.5, 0.5, 0.5],
      [0.5, -0.5, 0.5],
    ],
  },
  {
    normal: [-1, 0, 0],
    verts: [
      [-0.5, -0.5, 0.5],
      [-0.5, 0.5, 0.5],
      [-0.5, 0.5, -0.5],
      [-0.5, -0.5, -0.5],
    ],
  },
  {
    normal: [0, 1, 0],
    verts: [
      [-0.5, 0.5, -0.5],
      [-0.5, 0.5, 0.5],
      [0.5, 0.5, 0.5],
      [0.5, 0.5, -0.5],
    ],
  },
  {
    normal: [0, -1, 0],
    verts: [
      [-0.5, -0.5, 0.5],
      [-0.5, -0.5, -0.5],
      [0.5, -0.5, -0.5],
      [0.5, -0.5, 0.5],
    ],
  },
  {
    normal: [0, 0, 1],
    verts: [
      [-0.5, -0.5, 0.5],
      [0.5, -0.5, 0.5],
      [0.5, 0.5, 0.5],
      [-0.5, 0.5, 0.5],
    ],
  },
  {
    normal: [0, 0, -1],
    verts: [
      [0.5, -0.5, -0.5],
      [-0.5, -0.5, -0.5],
      [-0.5, 0.5, -0.5],
      [0.5, 0.5, -0.5],
    ],
  },
];

// Locked camera-space light vector so shadows/highlights never reveal object orientation
const LOCKED_LIGHT: Vec3 = [0.34, -0.54, 0.77];

function shadeFromViewNormal(n: Vec3): string {
  const ndotl = Math.max(
    0,
    n[0] * LOCKED_LIGHT[0] + n[1] * LOCKED_LIGHT[1] + n[2] * LOCKED_LIGHT[2]
  );
  // Crisp clinical blue-slate matte reflectance
  const lightness = Math.round(58 + ndotl * 34); // 58%..92%
  return `hsl(214, 24%, ${lightness}%)`;
}

export function Polycube3DSvg({
  voxels,
  rotationDeg,
  className = 'w-full h-full',
  label = '3D polycube figure',
}: {
  voxels: Vec3[];
  rotationDeg: Vec3;
  className?: string;
  label?: string;
}) {
  const mat = buildRotationMatrixXYZ(rotationDeg);
  const occupied = new Set(voxels.map(([x, y, z]) => `${x},${y},${z}`));

  // Compute centroid for centering
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const [x, y, z] of voxels) {
    cx += x;
    cy += y;
    cz += z;
  }
  const nV = Math.max(1, voxels.length);
  cx /= nV;
  cy /= nV;
  cz /= nV;

  // Exact orthographic back-to-front ordering on Z^3:
  // camera looks along -Z in view space, so view direction in object space is row 2 of mat: mat[2]
  const viewDir: Vec3 = [mat[2][0], mat[2][1], mat[2][2]];
  const sortedVoxels = [...voxels].sort((a, b) => {
    const da = a[0] * viewDir[0] + a[1] * viewDir[1] + a[2] * viewDir[2];
    const db = b[0] * viewDir[0] + b[1] * viewDir[1] + b[2] * viewDir[2];
    return da - db;
  });

  // Precompute rotated face normals & visibility (constant across all voxels!)
  const visibleFaces = CUBE_FACE_DEFS.map((fd) => {
    const rn = applyMat3(mat, fd.normal);
    return { ...fd, rn, fill: shadeFromViewNormal(rn) };
  }).filter((fd) => fd.rn[2] > 0.02);

  // Project all visible quads and compute tight 2D bounding box
  const quads: { pts: Point2D[]; fill: string }[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const [vx, vy, vz] of sortedVoxels) {
    for (const fd of visibleFaces) {
      const nKey = `${vx + fd.normal[0]},${vy + fd.normal[1]},${vz + fd.normal[2]}`;
      if (occupied.has(nKey)) continue; // Internal face

      const pts: Point2D[] = fd.verts.map(([dx, dy, dz]) => {
        const p = applyMat3(mat, [vx + dx - cx, vy + dy - cy, vz + dz - cz]);
        const sx = p[0];
        const sy = -p[1]; // SVG Y points downward
        if (sx < minX) minX = sx;
        if (sx > maxX) maxX = sx;
        if (sy < minY) minY = sy;
        if (sy > maxY) maxY = sy;
        return [sx, sy];
      });
      quads.push({ pts, fill: fd.fill });
    }
  }

  const span = Math.max(maxX - minX, maxY - minY, 3.2);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  const scale = 76 / span;

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label={label}
    >
      {quads.map((q, idx) => {
        const d = q.pts
          .map(
            ([x, y]) =>
              `${(50 + (x - midX) * scale).toFixed(2)},${(50 + (y - midY) * scale).toFixed(2)}`
          )
          .join(' ');
        return (
          <polygon
            key={idx}
            points={d}
            fill={q.fill}
            stroke="#1e293b"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
        );
      })}
    </svg>
  );
}

// ============================================================================
// 2. Paper Folding Test (PFT) Stimulus & Option Renderers
// ============================================================================
function polyToSvgPoints(poly: Point2D[], size: number, pad: number): string {
  const half = (size - pad * 2) / 2;
  const cx = size / 2;
  const cy = size / 2;
  return poly
    .map(([x, y]) => `${(cx + x * half).toFixed(2)},${(cy + y * half).toFixed(2)}`)
    .join(' ');
}

function mapPaperPt(pt: Point2D, size: number, pad: number): Point2D {
  const half = (size - pad * 2) / 2;
  return [size / 2 + pt[0] * half, size / 2 + pt[1] * half];
}

export function PaperFoldingStimulusSvg({
  stimulus,
  compact = false,
}: {
  stimulus: PaperFoldingStimulus;
  compact?: boolean;
}) {
  const frameCount = stimulus.steps.length + 1;
  const boxSize = 86;
  const gap = 22;
  const pad = 10;
  const totalW = frameCount * boxSize + (frameCount - 1) * gap + 12;
  const totalH = boxSize + 24;

  return (
    <svg
      viewBox={`0 0 ${totalW} ${totalH}`}
      className={compact ? 'w-full h-auto max-h-[120px]' : 'w-full h-auto max-h-[155px]'}
      role="img"
      aria-label={`Paper folding sequence with ${stimulus.steps.length} folds and ${stimulus.punches.length} hole punch`}
    >
      <defs>
        <marker
          id="pft-fold-arrow"
          viewBox="0 0 8 8"
          refX="6"
          refY="4"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 7 4 L 0 7 z" fill="#1d4ed8" />
        </marker>
      </defs>

      {stimulus.steps.map((step, idx) => {
        const ox = 6 + idx * (boxSize + gap);
        const oy = 6;
        const p1 = mapPaperPt(step.foldLine.p1, boxSize, pad);
        const p2 = mapPaperPt(step.foldLine.p2, boxSize, pad);
        const aFrom = mapPaperPt(step.foldLine.foldArrowFrom, boxSize, pad);
        const aTo = mapPaperPt(step.foldLine.foldArrowTo, boxSize, pad);
        const ctrlX = (aFrom[0] + aTo[0]) / 2 - (aTo[1] - aFrom[1]) * 0.18;
        const ctrlY = (aFrom[1] + aTo[1]) / 2 + (aTo[0] - aFrom[0]) * 0.18;

        return (
          <g key={idx} transform={`translate(${ox}, ${oy})`}>
            {/* Ghost boundary of original square */}
            <rect
              x={pad}
              y={pad}
              width={boxSize - pad * 2}
              height={boxSize - pad * 2}
              fill="none"
              stroke="#cbd5e1"
              strokeWidth="1"
              strokeDasharray="3 2.5"
            />
            {/* Current paper layers */}
            {step.polygonsBefore.map((poly, pIdx) => (
              <polygon
                key={pIdx}
                points={polyToSvgPoints(poly, boxSize, pad)}
                fill={pIdx === 0 ? '#ffffff' : '#e2e8f0'}
                fillOpacity={0.92}
                stroke="#334155"
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
            ))}
            {/* Fold crease line */}
            <line
              x1={p1[0]}
              y1={p1[1]}
              x2={p2[0]}
              y2={p2[1]}
              stroke="#1d4ed8"
              strokeWidth="1.4"
              strokeDasharray="3.5 2.5"
            />
            {/* Fold motion arrow */}
            <path
              d={`M ${aFrom[0].toFixed(1)} ${aFrom[1].toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${aTo[0].toFixed(1)} ${aTo[1].toFixed(1)}`}
              fill="none"
              stroke="#1d4ed8"
              strokeWidth="1.5"
              markerEnd="url(#pft-fold-arrow)"
            />
            <text
              x={boxSize / 2}
              y={boxSize + 12}
              textAnchor="middle"
              fontSize="9"
              fontFamily="var(--font-mono)"
              fill="#64748b"
            >
              {`Fold ${idx + 1}`}
            </text>
            {/* Transition arrow to next step */}
            <path
              d={`M ${boxSize + 4} ${boxSize / 2} L ${boxSize + gap - 5} ${boxSize / 2}`}
              stroke="#94a3b8"
              strokeWidth="1.3"
            />
            <path
              d={`M ${boxSize + gap - 9} ${boxSize / 2 - 3.5} L ${boxSize + gap - 4} ${boxSize / 2} L ${boxSize + gap - 9} ${boxSize / 2 + 3.5}`}
              fill="none"
              stroke="#94a3b8"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );
      })}

      {/* Final punched state */}
      <g transform={`translate(${6 + stimulus.steps.length * (boxSize + gap)}, 6)`}>
        <rect
          x={pad}
          y={pad}
          width={boxSize - pad * 2}
          height={boxSize - pad * 2}
          fill="none"
          stroke="#cbd5e1"
          strokeWidth="1"
          strokeDasharray="3 2.5"
        />
        {stimulus.finalPolygons.map((poly, pIdx) => (
          <polygon
            key={pIdx}
            points={polyToSvgPoints(poly, boxSize, pad)}
            fill={pIdx === 0 ? '#f8fafc' : '#e2e8f0'}
            fillOpacity={0.94}
            stroke="#1e293b"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
        ))}
        {stimulus.punches.map((pt, idx) => {
          const [px, py] = mapPaperPt(pt, boxSize, pad);
          return (
            <g key={idx}>
              <circle cx={px} cy={py} r="4.6" fill="#0f172a" />
              <circle cx={px} cy={py} r="6.8" fill="none" stroke="#1d4ed8" strokeWidth="1" />
            </g>
          );
        })}
        <text
          x={boxSize / 2}
          y={boxSize + 12}
          textAnchor="middle"
          fontSize="9"
          fontFamily="var(--font-mono)"
          fontWeight="600"
          fill="#1d4ed8"
        >
          Punch
        </text>
      </g>
    </svg>
  );
}

export function PaperFoldingOptionSvg({
  option,
  className = 'w-full h-full',
  label = 'Unfolded paper option',
}: {
  option: PaperFoldingOption;
  className?: string;
  label?: string;
}) {
  const size = 100;
  const pad = 12;
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={label}>
      <rect
        x={pad}
        y={pad}
        width={size - pad * 2}
        height={size - pad * 2}
        rx="2"
        fill="#ffffff"
        stroke="#334155"
        strokeWidth="1.6"
      />
      {/* Faint crease lines for spatial reference */}
      {option.creases.map(([c1, c2], idx) => {
        const p1 = mapPaperPt(c1, size, pad);
        const p2 = mapPaperPt(c2, size, pad);
        return (
          <line
            key={idx}
            x1={p1[0]}
            y1={p1[1]}
            x2={p2[0]}
            y2={p2[1]}
            stroke="#e2e8f0"
            strokeWidth="1"
            strokeDasharray="2.5 2.5"
          />
        );
      })}
      {/* Unfolded punched holes */}
      {option.holes.map((pt, idx) => {
        const [hx, hy] = mapPaperPt(pt, size, pad);
        return <circle key={idx} cx={hx} cy={hy} r="4.6" fill="#0f172a" />;
      })}
    </svg>
  );
}

// ============================================================================
// 3. Cube Net & Isometric 3D Folded Cube Renderers (Exact Basis Mapping)
// ============================================================================
const ACCENT_COLORS: Record<'ink' | 'cobalt' | 'teal', { primary: string; soft: string }> = {
  ink: { primary: '#0f172a', soft: '#94a3b8' },
  cobalt: { primary: '#1d4ed8', soft: '#93c5fd' },
  teal: { primary: '#0f766e', soft: '#5eead4' },
};

function rotateLocalCW(pt: Point2D, cwSteps: number): Point2D {
  const s = ((cwSteps % 4) + 4) % 4;
  const [x, y] = pt;
  if (s === 0) return [x, y];
  if (s === 1) return [y, -x];
  if (s === 2) return [-x, -y];
  return [-y, x];
}

function renderProjectedGlyph(
  glyph: CubeGlyphType,
  rotationSteps: number,
  accent: 'ink' | 'cobalt' | 'teal',
  mapLocal: (s: number, t: number) => Point2D,
  keyPrefix: string
) {
  const col = ACCENT_COLORS[accent];
  const m = (s: number, t: number): Point2D => {
    const [rs, rt] = rotateLocalCW([s, t], rotationSteps);
    return mapLocal(rs, rt);
  };
  const poly = (pts: Point2D[]) =>
    pts
      .map(([s, t]) => {
        const [x, y] = m(s, t);
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(' ');

  switch (glyph) {
    case 'arrow':
      return (
        <polygon
          key={keyPrefix}
          points={poly([
            [0, 0.68],
            [0.52, 0.08],
            [0.2, 0.08],
            [0.2, -0.62],
            [-0.2, -0.62],
            [-0.2, 0.08],
            [-0.52, 0.08],
          ])}
          fill={col.primary}
        />
      );
    case 'l_bracket':
      return (
        <polygon
          key={keyPrefix}
          points={poly([
            [-0.52, 0.6],
            [-0.14, 0.6],
            [-0.14, -0.22],
            [0.54, -0.22],
            [0.54, -0.6],
            [-0.52, -0.6],
          ])}
          fill={col.primary}
        />
      );
    case 'half_split':
      return (
        <g key={keyPrefix}>
          <polygon
            points={poly([
              [-0.62, 0.62],
              [0.62, 0.62],
              [0.62, 0.0],
              [-0.62, 0.0],
            ])}
            fill={col.primary}
          />
          <polygon
            points={poly([
              [-0.62, 0.0],
              [0.62, 0.0],
              [0.62, -0.62],
              [-0.62, -0.62],
            ])}
            fill={col.soft}
            fillOpacity="0.45"
          />
          <polygon
            points={poly([
              [-0.16, -0.18],
              [0.16, -0.18],
              [0.16, -0.46],
              [-0.16, -0.46],
            ])}
            fill={col.primary}
          />
        </g>
      );
    case 't_bar':
      return (
        <polygon
          key={keyPrefix}
          points={poly([
            [-0.58, 0.56],
            [0.58, 0.56],
            [0.58, 0.22],
            [0.18, 0.22],
            [0.18, -0.58],
            [-0.18, -0.58],
            [-0.18, 0.22],
            [-0.58, 0.22],
          ])}
          fill={col.primary}
        />
      );
    case 'chevron':
      return (
        <polygon
          key={keyPrefix}
          points={poly([
            [0, 0.62],
            [0.58, -0.18],
            [0.58, -0.56],
            [0, 0.22],
            [-0.58, -0.56],
            [-0.58, -0.18],
          ])}
          fill={col.primary}
        />
      );
    case 'corner_dot':
      return (
        <g key={keyPrefix}>
          <polygon
            points={poly([
              [-0.56, 0.56],
              [0.56, 0.56],
              [0.56, 0.3],
              [-0.56, 0.3],
            ])}
            fill={col.primary}
          />
          <polygon
            points={poly([
              [-0.52, -0.1],
              [-0.12, -0.1],
              [-0.12, -0.5],
              [-0.52, -0.5],
            ])}
            fill={col.primary}
          />
        </g>
      );
    case 'notched_disc': {
      // Octagonal disc with a deep top-right notch so orientation is unambiguous
      const ring: Point2D[] = [
        [-0.52, 0.22],
        [-0.22, 0.54],
        [0.18, 0.54],
        [0.08, 0.08],
        [0.54, 0.16],
        [0.54, -0.22],
        [0.22, -0.54],
        [-0.22, -0.54],
        [-0.54, -0.22],
      ];
      return <polygon key={keyPrefix} points={poly(ring)} fill={col.primary} />;
    }
    case 'flag':
      return (
        <polygon
          key={keyPrefix}
          points={poly([
            [-0.44, -0.6],
            [-0.44, 0.62],
            [0.54, 0.26],
            [-0.14, -0.06],
            [-0.14, -0.6],
          ])}
          fill={col.primary}
        />
      );
  }
}

export function CubeNetStimulusSvg({
  stimulus,
  compact = false,
}: {
  stimulus: CubeNetStimulus;
  compact?: boolean;
}) {
  const maxCol = Math.max(...stimulus.netCells.map((c) => c.col));
  const maxRow = Math.max(...stimulus.netCells.map((c) => c.row));
  const cellSize = 44;
  const pad = 10;
  const w = (maxCol + 1) * cellSize + pad * 2;
  const h = (maxRow + 1) * cellSize + pad * 2;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={compact ? 'w-full h-auto max-h-[120px]' : 'w-full h-auto max-h-[168px]'}
      role="img"
      aria-label={`2D cube hexomino net (${stimulus.netName})`}
    >
      {stimulus.netCells.map((cell) => {
        const x0 = pad + cell.col * cellSize;
        const y0 = pad + cell.row * cellSize;
        const cx = x0 + cellSize / 2;
        const cy = y0 + cellSize / 2;
        const r = cellSize * 0.44;
        return (
          <g key={cell.faceId}>
            <rect
              x={x0}
              y={y0}
              width={cellSize}
              height={cellSize}
              fill="#ffffff"
              stroke="#334155"
              strokeWidth="1.5"
            />
            {renderProjectedGlyph(
              cell.glyph.glyph,
              cell.glyph.rotationSteps,
              cell.glyph.accent,
              (s, t) => [cx + s * r, cy - t * r],
              `net-${cell.faceId}`
            )}
          </g>
        );
      })}
    </svg>
  );
}

const COS30 = Math.cos(Math.PI / 6);
const SIN30 = 0.5;

function projectIso3D(p: Vec3, scale = 25, cx = 50, cy = 51): Point2D {
  return [
    cx + scale * (p[0] * COS30 - p[2] * COS30),
    cy + scale * (p[0] * SIN30 + p[2] * SIN30 - p[1]),
  ];
}

function renderIsoFace(
  face: IsometricCubeFace,
  normal: Vec3,
  u: Vec3,
  up: Vec3,
  fillBg: string,
  slotKey: string
) {
  const mapPoint = (s: number, t: number): Point2D =>
    projectIso3D([
      normal[0] + s * u[0] + t * up[0],
      normal[1] + s * u[1] + t * up[1],
      normal[2] + s * u[2] + t * up[2],
    ]);

  const corners: Point2D[] = [
    mapPoint(-1, -1),
    mapPoint(1, -1),
    mapPoint(1, 1),
    mapPoint(-1, 1),
  ];

  return (
    <g key={slotKey}>
      <polygon
        points={corners.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')}
        fill={fillBg}
        stroke="#1e293b"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {renderProjectedGlyph(
        face.glyph,
        face.rotationSteps,
        face.accent,
        (s, t) => mapPoint(s * 0.82, t * 0.82),
        `${slotKey}-g`
      )}
    </g>
  );
}

export function IsometricCubeSvg({
  option,
  className = 'w-full h-full',
  label = '3D folded cube option',
}: {
  option: CubeNetOption;
  className?: string;
  label?: string;
}) {
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={label}>
      {renderIsoFace(option.top, [0, 1, 0], [1, 0, 0], [0, 0, -1], '#ffffff', 'top')}
      {renderIsoFace(option.left, [0, 0, 1], [1, 0, 0], [0, 1, 0], '#f1f5f9', 'left')}
      {renderIsoFace(option.right, [1, 0, 0], [0, 0, -1], [0, 1, 0], '#e2e8f0', 'right')}
    </svg>
  );
}

// ============================================================================
// 4. Visual Puzzles / Form Board Renderers (Uniform Scale Preservation)
// ============================================================================
const PIECE_FILLS = ['#e2e8f0', '#cbd5e1', '#dbeafe', '#ccfbf1'];

export function VisualPuzzleStimulusSvg({
  stimulus,
  showSolutionOverlay = false,
  compact = false,
}: {
  stimulus: VisualPuzzleStimulus;
  showSolutionOverlay?: boolean;
  compact?: boolean;
}) {
  const scale = 40;
  const cx = 50;
  const cy = 50;
  const toPts = (verts: Point2D[]) =>
    verts.map(([x, y]) => `${(cx + x * scale).toFixed(2)},${(cy + y * scale).toFixed(2)}`).join(' ');

  return (
    <svg
      viewBox="0 0 100 100"
      className={compact ? 'w-[108px] h-[108px] mx-auto' : 'w-[144px] h-[144px] mx-auto'}
      role="img"
      aria-label={`Target silhouette: ${stimulus.silhouetteName}`}
    >
      {showSolutionOverlay ? (
        <>
          {stimulus.solutionPieces.map((piece, idx) => (
            <polygon
              key={idx}
              points={toPts(piece.targetVertices)}
              fill={PIECE_FILLS[piece.shade % PIECE_FILLS.length]}
              stroke="#1d4ed8"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          ))}
          <polygon
            points={toPts(stimulus.silhouette)}
            fill="none"
            stroke="#0f172a"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <polygon
          points={toPts(stimulus.silhouette)}
          fill="#1e293b"
          stroke="#0f172a"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export function VisualPuzzleOptionSvg({
  option,
  className = 'w-full h-full',
  label = 'Puzzle piece set option',
}: {
  option: VisualPuzzleOption;
  className?: string;
  label?: string;
}) {
  // Spacious non-overlapping layout with uniform constant scale so proportions & angles remain strictly comparable
  const count = option.pieces.length;
  const centers: Point2D[] =
    count === 3
      ? [
          [32, 48],
          [90, 48],
          [148, 48],
        ]
      : [
          [46, 26],
          [134, 26],
          [46, 70],
          [134, 70],
        ];
  const scale = count === 3 ? 25 : 21;

  return (
    <svg viewBox="0 0 180 96" className={className} role="img" aria-label={label}>
      {option.pieces.map((piece: PuzzlePieceSpec, idx: number) => {
        const [cx, cy] = centers[idx % centers.length];
        const pts = piece.vertices
          .map(([x, y]) => `${(cx + x * scale).toFixed(2)},${(cy + y * scale).toFixed(2)}`)
          .join(' ');
        return (
          <polygon
            key={idx}
            points={pts}
            fill={PIECE_FILLS[piece.shade % PIECE_FILLS.length]}
            stroke="#1e293b"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        );
      })}
    </svg>
  );
}

// ============================================================================
// Unified Dispatchers for Stimulus & Individual Options
// ============================================================================
export function SpatialStimulusPlate({
  stimulus,
  showSolutionOverlay = false,
  compact = false,
}: {
  stimulus: SpatialStimulus;
  showSolutionOverlay?: boolean;
  compact?: boolean;
}) {
  switch (stimulus.kind) {
    case 'mental_rotation':
      return (
        <div className={compact ? 'w-[126px] h-[126px] mx-auto' : 'w-[172px] h-[172px] mx-auto'}>
          <Polycube3DSvg
            voxels={stimulus.referenceVoxels}
            rotationDeg={stimulus.referenceRotationDeg}
            label="Reference 3D polycube stimulus"
          />
        </div>
      );
    case 'paper_folding':
      return <PaperFoldingStimulusSvg stimulus={stimulus} compact={compact} />;
    case 'cube_net':
      return <CubeNetStimulusSvg stimulus={stimulus} compact={compact} />;
    case 'visual_puzzle':
      return (
        <VisualPuzzleStimulusSvg
          stimulus={stimulus}
          showSolutionOverlay={showSolutionOverlay}
          compact={compact}
        />
      );
  }
}

export function SpatialOptionPlate({
  stimulus,
  optionIndex,
  className = 'w-full h-full',
}: {
  stimulus: SpatialStimulus;
  optionIndex: number;
  className?: string;
}) {
  switch (stimulus.kind) {
    case 'mental_rotation': {
      const opt: MentalRotationOption = stimulus.options[optionIndex];
      return (
        <Polycube3DSvg
          voxels={opt.voxels}
          rotationDeg={opt.rotationDeg}
          className={className}
          label={`3D rotation option ${optionIndex + 1}`}
        />
      );
    }
    case 'paper_folding':
      return (
        <PaperFoldingOptionSvg
          option={stimulus.options[optionIndex]}
          className={className}
          label={`Unfolded sheet option ${optionIndex + 1}`}
        />
      );
    case 'cube_net':
      return (
        <IsometricCubeSvg
          option={stimulus.options[optionIndex]}
          className={className}
          label={`Folded 3D cube option ${optionIndex + 1}`}
        />
      );
    case 'visual_puzzle':
      return (
        <VisualPuzzleOptionSvg
          option={stimulus.options[optionIndex]}
          className={className}
          label={`Form board option ${optionIndex + 1}`}
        />
      );
  }
}
