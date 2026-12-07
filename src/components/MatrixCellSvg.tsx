import { useId } from 'react';
import type {
  FillStyle,
  InnerCoreLayer,
  MatrixCellSpec,
  OuterFrameLayer,
  PipGridLayer,
  PrimaryShape,
  RadialSpokeLayer,
  SatelliteLayer,
  ScaleSize,
} from '../engine/types';

interface MatrixCellSvgProps {
  cell: MatrixCellSpec;
  className?: string;
  label?: string;
}

const INK = '#0F172A';
const TINT_FILL = '#CBD5E1';
const GUIDE_STROKE = '#CBD5E1';

function sizeToRadius(size: ScaleSize, count: number): number {
  const base = size === 'sm' ? 14 : size === 'md' ? 22 : 30;
  if (count === 1) return base;
  if (count === 2) return Math.min(base, 14);
  if (count === 3) return Math.min(base, 12.5);
  return Math.min(base, 11.5);
}

function getCountOffsets(count: number): [number, number][] {
  switch (count) {
    case 2:
      return [
        [-19, 0],
        [19, 0],
      ];
    case 3:
      return [
        [0, -16],
        [-18, 15],
        [18, 15],
      ];
    case 4:
      return [
        [-17, -17],
        [17, -17],
        [-17, 17],
        [17, 17],
      ];
    default:
      return [[0, 0]];
  }
}

function polygonPoints(sides: number, radius: number, startAngleDeg = -90): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const rad = ((startAngleDeg + (i * 360) / sides) * Math.PI) / 180;
    pts.push(`${(Math.cos(rad) * radius).toFixed(2)},${(Math.sin(rad) * radius).toFixed(2)}`);
  }
  return pts.join(' ');
}

function resolveFill(fill: FillStyle, patternId: string): string {
  switch (fill) {
    case 'solid':
      return INK;
    case 'striped':
      return `url(#${patternId})`;
    case 'tinted':
      return TINT_FILL;
    case 'outline':
      return '#FFFFFF';
  }
}

const ORIENTATION_DOT_SHAPES = new Set<PrimaryShape>([
  'circle',
  'diamond',
  'hexagon',
  'pentagon',
  'cross',
]);

function renderOrientationDot(shape: PrimaryShape, r: number, fillStyle: FillStyle) {
  if (!ORIENTATION_DOT_SHAPES.has(shape)) return null;
  const dotR = Math.max(2.1, r * 0.14);
  const dotY = -r * 0.64;
  const isSolid = fillStyle === 'solid';
  return (
    <circle
      cx={0}
      cy={dotY}
      r={dotR}
      fill={isSolid ? '#FFFFFF' : INK}
      stroke={isSolid ? 'none' : '#FFFFFF'}
      strokeWidth={isSolid ? 0 : 0.9}
    />
  );
}

function renderPrimaryShape(
  shape: PrimaryShape,
  r: number,
  fillAttr: string,
  strokeWidth: number
) {
  switch (shape) {
    case 'circle':
      return <circle cx={0} cy={0} r={r} fill={fillAttr} stroke={INK} strokeWidth={strokeWidth} />;
    case 'square':
      return (
        <rect
          x={-r * 0.88}
          y={-r * 0.88}
          width={r * 1.76}
          height={r * 1.76}
          rx={1.5}
          fill={fillAttr}
          stroke={INK}
          strokeWidth={strokeWidth}
        />
      );
    case 'diamond':
      return (
        <polygon
          points={`0,${-r * 1.05} ${r * 0.92},0 0,${r * 1.05} ${-r * 0.92},0`}
          fill={fillAttr}
          stroke={INK}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      );
    case 'triangle':
      // Tall crisp isosceles triangle pointing UP at 0 deg so every 45/90 deg rotation is unmistakable
      return (
        <polygon
          points={`0,${-r * 1.08} ${r * 0.92},${r * 0.84} ${-r * 0.92},${r * 0.84}`}
          fill={fillAttr}
          stroke={INK}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      );
    case 'pentagon':
      return (
        <polygon
          points={polygonPoints(5, r * 1.04, -90)}
          fill={fillAttr}
          stroke={INK}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      );
    case 'hexagon':
      return (
        <polygon
          points={polygonPoints(6, r * 1.02, -90)}
          fill={fillAttr}
          stroke={INK}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      );
    case 'chevron':
      // Unmistakable asymmetric pointer/arrowhead pointing UP at 0 deg
      return (
        <polygon
          points={`0,${-r * 1.08} ${r * 0.96},${r * 0.85} 0,${r * 0.34} ${-r * 0.96},${r * 0.85}`}
          fill={fillAttr}
          stroke={INK}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      );
    case 'cross': {
      const arm = r * 0.36;
      const len = r * 0.96;
      return (
        <polygon
          points={[
            `${-arm},${-len}`,
            `${arm},${-len}`,
            `${arm},${-arm}`,
            `${len},${-arm}`,
            `${len},${arm}`,
            `${arm},${arm}`,
            `${arm},${len}`,
            `${-arm},${len}`,
            `${-arm},${arm}`,
            `${-len},${arm}`,
            `${-len},${-arm}`,
            `${-arm},${-arm}`,
          ].join(' ')}
          fill={fillAttr}
          stroke={INK}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      );
    }
  }
}

function renderInnerCore(inner: InnerCoreLayer, onDarkSurface: boolean) {
  if (inner.shape === 'none') return null;
  const fg = onDarkSurface ? '#FFFFFF' : INK;
  const bg = onDarkSurface ? INK : '#FFFFFF';
  const fill = inner.fill === 'solid' ? fg : bg;

  return (
    <g transform={`translate(50, 50) rotate(${inner.rotation})`}>
      {inner.shape === 'dot' && (
        <circle cx={0} cy={0} r={6.5} fill={fill} stroke={fg} strokeWidth={2.2} />
      )}
      {inner.shape === 'ring' && (
        <circle cx={0} cy={0} r={8.5} fill="none" stroke={fg} strokeWidth={2.4} />
      )}
      {inner.shape === 'square' && (
        <rect x={-6.5} y={-6.5} width={13} height={13} fill={fill} stroke={fg} strokeWidth={2.2} />
      )}
      {inner.shape === 'triangle' && (
        <polygon
          points="0,-8 7.5,6.5 -7.5,6.5"
          fill={fill}
          stroke={fg}
          strokeWidth={2.2}
          strokeLinejoin="round"
        />
      )}
      {inner.shape === 'plus' && (
        <g stroke={fg} strokeWidth={2.6} strokeLinecap="round">
          <line x1={-6.5} y1={0} x2={6.5} y2={0} />
          <line x1={0} y1={-6.5} x2={0} y2={6.5} />
        </g>
      )}
    </g>
  );
}

function renderSatellite(sat: SatelliteLayer) {
  // Position 0 = North (-90 deg), increments by 45 deg clockwise
  const angleRad = (((sat.position * 45 - 90) % 360) * Math.PI) / 180;
  const orbitR = 40;
  const cx = 50 + Math.cos(angleRad) * orbitR;
  const cy = 50 + Math.sin(angleRad) * orbitR;
  const fill = sat.filled ? INK : '#FFFFFF';

  return (
    <g transform={`translate(${cx.toFixed(2)}, ${cy.toFixed(2)})`}>
      {sat.shape === 'dot' && (
        <circle cx={0} cy={0} r={4.6} fill={fill} stroke={INK} strokeWidth={2} />
      )}
      {sat.shape === 'square' && (
        <rect x={-4.4} y={-4.4} width={8.8} height={8.8} fill={fill} stroke={INK} strokeWidth={2} />
      )}
      {sat.shape === 'diamond' && (
        <polygon
          points="0,-5.8 5.8,0 0,5.8 -5.8,0"
          fill={fill}
          stroke={INK}
          strokeWidth={2}
          strokeLinejoin="round"
        />
      )}
    </g>
  );
}

function renderOuterFrame(frame: OuterFrameLayer) {
  if (frame.shape === 'none') return null;
  const dash = frame.dashed ? '5 4' : undefined;
  return (
    <g transform="translate(50, 50)" fill="none" stroke="#475569" strokeWidth={2} strokeDasharray={dash}>
      {frame.shape === 'square' && <rect x={-37} y={-37} width={74} height={74} rx={2} />}
      {frame.shape === 'circle' && <circle cx={0} cy={0} r={38} />}
      {frame.shape === 'diamond' && <polygon points="0,-41 41,0 0,41 -41,0" strokeLinejoin="round" />}
    </g>
  );
}

function renderPipGrid(grid: PipGridLayer, compact: boolean) {
  const spacing = compact ? 18 : 24;
  const start = 50 - spacing;
  const pipR = compact ? 4.8 : 6.4;

  return (
    <g>
      {grid.cells.map((active, idx) => {
        const r = Math.floor(idx / 3);
        const c = idx % 3;
        const x = start + c * spacing;
        const y = start + r * spacing;

        if (!active) {
          return (
            <circle
              key={idx}
              cx={x}
              cy={y}
              r={1.7}
              fill={GUIDE_STROKE}
            />
          );
        }

        if (grid.pipStyle === 'square') {
          return (
            <rect
              key={idx}
              x={x - pipR}
              y={y - pipR}
              width={pipR * 2}
              height={pipR * 2}
              rx={1.2}
              fill={INK}
            />
          );
        }
        return <circle key={idx} cx={x} cy={y} r={pipR} fill={INK} />;
      })}
    </g>
  );
}

function renderRadial(radial: RadialSpokeLayer, compact: boolean) {
  const spokeR = compact ? 25 : 34;

  return (
    <g transform="translate(50, 50)">
      {/* Subtle 8-point geometric reference guide so angles are effortlessly readable */}
      {radial.outerRing ? (
        <circle cx={0} cy={0} r={spokeR} fill="none" stroke="#94A3B8" strokeWidth={1.6} />
      ) : (
        <circle
          cx={0}
          cy={0}
          r={spokeR}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth={1.2}
          strokeDasharray="2 4"
        />
      )}

      {radial.spokes.map((active, idx) => {
        const rad = (((idx * 45 - 90) % 360) * Math.PI) / 180;
        const x2 = Math.cos(rad) * spokeR;
        const y2 = Math.sin(rad) * spokeR;
        if (!active) {
          return (
            <circle
              key={idx}
              cx={(Math.cos(rad) * (spokeR + 0.5)).toFixed(2)}
              cy={(Math.sin(rad) * (spokeR + 0.5)).toFixed(2)}
              r={1.4}
              fill="#CBD5E1"
            />
          );
        }
        return (
          <g key={idx}>
            <line
              x1={0}
              y1={0}
              x2={x2.toFixed(2)}
              y2={y2.toFixed(2)}
              stroke={INK}
              strokeWidth={3.2}
              strokeLinecap="round"
            />
            <circle cx={x2.toFixed(2)} cy={y2.toFixed(2)} r={2.4} fill={INK} />
          </g>
        );
      })}

      {radial.centerDot && <circle cx={0} cy={0} r={4} fill={INK} />}
    </g>
  );
}

export function MatrixCellSvg({ cell, className = 'w-full h-full', label }: MatrixCellSvgProps) {
  const rawId = useId();
  const patternId = `hatch-${rawId.replace(/:/g, '')}`;
  const hasFrame = Boolean(cell.frame && cell.frame.shape !== 'none');

  const primaryOffsets = cell.primary ? getCountOffsets(cell.primary.count) : [];
  const primaryR = cell.primary
    ? sizeToRadius(cell.primary.size, cell.primary.count)
    : 22;
  const fillAttr = cell.primary ? resolveFill(cell.primary.fill, patternId) : INK;
  const onDarkInner = Boolean(cell.primary && cell.primary.fill === 'solid');

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <pattern
          id={patternId}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="6" height="6" fill="#FFFFFF" />
          <line x1="0" y1="0" x2="0" y2="6" stroke={INK} strokeWidth="2.4" />
        </pattern>
      </defs>

      {cell.frame && renderOuterFrame(cell.frame)}

      {cell.primary &&
        primaryOffsets.map(([dx, dy], idx) => (
          <g
            key={idx}
            transform={`translate(${50 + dx}, ${50 + dy}) rotate(${cell.primary!.rotation})`}
          >
            {renderPrimaryShape(
              cell.primary!.shape,
              primaryR,
              fillAttr,
              cell.primary!.count > 1 ? 2.1 : 2.5
            )}
            {renderOrientationDot(cell.primary!.shape, primaryR, cell.primary!.fill)}
          </g>
        ))}

      {cell.pipGrid && renderPipGrid(cell.pipGrid, hasFrame)}
      {cell.radial && renderRadial(cell.radial, hasFrame)}
      {cell.inner && renderInnerCore(cell.inner, onDarkInner)}
      {cell.satellite && renderSatellite(cell.satellite)}
    </svg>
  );
}
