import { useState } from 'react';
import { thetaToIq } from '../engine/psychometrics';

export interface TrajectoryPoint {
  trialNumber: number;
  iqAfter: number;
  difficulty: number;
  tier: number;
  isCorrect: boolean;
}

interface AdaptiveTrajectoryChartProps {
  points: TrajectoryPoint[];
  totalPlannedItems?: number | null;
  currentTargetDifficulty?: number;
  height?: number;
}

export function AdaptiveTrajectoryChart({
  points,
  totalPlannedItems,
  currentTargetDifficulty,
  height = 148,
}: AdaptiveTrajectoryChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 340;
  const padLeft = 32;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 24;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const minIq = 55;
  const maxIq = 160;
  const maxX = Math.max(totalPlannedItems ?? points.length + 2, points.length + 1, 6);

  const xForStep = (step: number) => padLeft + (step / maxX) * plotW;
  const yForIq = (val: number) => {
    const clamped = Math.max(minIq, Math.min(maxIq, val));
    return padTop + plotH - ((clamped - minIq) / (maxIq - minIq)) * plotH;
  };

  // Start point at Trial 0 = IQ 100 (50th percentile)
  const iqCoords: [number, number][] = [
    [xForStep(0), yForIq(100)],
    ...points.map((p): [number, number] => [xForStep(p.trialNumber), yForIq(p.iqAfter)]),
  ];

  const diffCoords: [number, number][] = points.map((p) => [
    xForStep(p.trialNumber),
    yForIq(thetaToIq(p.difficulty)),
  ]);

  const yTicks = [70, 100, 130];
  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="w-full">
      <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-blue-700 inline-block" aria-hidden="true" />
            Est. IQ
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-0 border-t border-dashed border-slate-400 inline-block"
              aria-hidden="true"
            />
            Item Level
          </span>
        </div>
        {hoveredPoint ? (
          <span className="font-mono tabular-nums text-slate-700">
            {`#${hoveredPoint.trialNumber} · IQ ${hoveredPoint.iqAfter} · ${
              hoveredPoint.isCorrect ? 'Correct' : 'Missed'
            }`}
          </span>
        ) : (
          <span className="font-mono tabular-nums text-slate-400">
            {`Start: 50th pct`}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block"
        role="img"
        aria-label="Adaptive difficulty and real-time IQ trajectory across items"
      >
        {/* Horizontal gridlines */}
        {yTicks.map((tick) => {
          const y = yForIq(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={tick === 100 ? '#CBD5E1' : '#F1F5F9'}
                strokeWidth={1}
                strokeDasharray={tick === 100 ? '4 3' : undefined}
              />
              <text
                x={padLeft - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[9.5px]"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Item difficulty dashed path */}
        {diffCoords.length >= 2 && (
          <polyline
            points={diffCoords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}
            fill="none"
            stroke="#94A3B8"
            strokeWidth={1.25}
            strokeDasharray="3 3"
          />
        )}

        {/* Active next target difficulty marker */}
        {typeof currentTargetDifficulty === 'number' &&
          (totalPlannedItems == null || points.length < totalPlannedItems) && (
          <circle
            cx={xForStep(points.length + 1)}
            cy={yForIq(thetaToIq(currentTargetDifficulty))}
            r={3.5}
            fill="#FFFFFF"
            stroke="#1D4ED8"
            strokeWidth={1.6}
            strokeDasharray="2 1"
          />
        )}

        {/* Real-time Estimated IQ solid line */}
        <polyline
          points={iqCoords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}
          fill="none"
          stroke="#1D4ED8"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Origin dot at Trial 0, IQ 100 */}
        <circle cx={xForStep(0)} cy={yForIq(100)} r={3} fill="#64748B" />

        {/* Individual trial markers (difficulty & outcome) */}
        {points.map((p, idx) => {
          const cx = xForStep(p.trialNumber);
          const cyIq = yForIq(p.iqAfter);
          const cyDiff = yForIq(thetaToIq(p.difficulty));
          const isHovered = hoveredIdx === idx;

          return (
            <g
              key={p.trialNumber}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              {/* Subtle vertical link between item difficulty and resulting IQ */}
              <line
                x1={cx}
                y1={cyDiff}
                x2={cx}
                y2={cyIq}
                stroke="#E2E8F0"
                strokeWidth={1}
              />
              {/* Outcome dot at item difficulty */}
              <circle
                cx={cx}
                cy={cyDiff}
                r={isHovered ? 4.2 : 3}
                fill={p.isCorrect ? '#059669' : '#FFFFFF'}
                stroke={p.isCorrect ? '#059669' : '#DC2626'}
                strokeWidth={1.6}
              />
              {/* IQ trajectory node */}
              <circle
                cx={cx}
                cy={cyIq}
                r={isHovered ? 4 : 2.6}
                fill="#1D4ED8"
              />
            </g>
          );
        })}

        {/* X-axis label */}
        <text
          x={padLeft}
          y={height - 6}
          textAnchor="start"
          className="fill-slate-400 font-mono text-[9.5px]"
        >
          0
        </text>
        <text
          x={padLeft + plotW / 2}
          y={height - 6}
          textAnchor="middle"
          className="fill-slate-400 font-mono text-[9.5px]"
        >
          {totalPlannedItems != null ? `Item ${points.length}/${totalPlannedItems}` : `Item ${points.length}`}
        </text>
        <text
          x={width - padRight}
          y={height - 6}
          textAnchor="end"
          className="fill-slate-400 font-mono text-[9.5px]"
        >
          {totalPlannedItems ?? maxX}
        </text>
      </svg>
    </div>
  );
}
