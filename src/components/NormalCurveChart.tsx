interface NormalCurveChartProps {
  iq: number;
  iqLow: number;
  iqHigh: number;
  percentile: number;
  compact?: boolean;
}

function gaussianY(iq: number): number {
  const z = (iq - 100) / 15;
  return Math.exp(-0.5 * z * z);
}

export function NormalCurveChart({
  iq,
  iqLow,
  iqHigh,
  percentile,
  compact = false,
}: NormalCurveChartProps) {
  const width = 340;
  const height = compact ? 128 : 156;
  const padLeft = 18;
  const padRight = 18;
  const padTop = 22;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const minIq = 55;
  const maxIq = 160;
  const clampIq = (val: number) => Math.max(minIq, Math.min(maxIq, val));
  const xForIq = (val: number) =>
    padLeft + ((clampIq(val) - minIq) / (maxIq - minIq)) * plotW;
  const yForIq = (val: number) =>
    padTop + plotH - gaussianY(val) * (plotH - 6);

  // Full curve polyline
  const steps = 90;
  const curvePts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const val = minIq + (i / steps) * (maxIq - minIq);
    curvePts.push(`${xForIq(val).toFixed(2)},${yForIq(val).toFixed(2)}`);
  }

  // Shaded area under curve up to current IQ (represents cumulative percentile)
  const clampedCurrent = clampIq(iq);
  const fillPts: string[] = [`${xForIq(minIq).toFixed(2)},${(padTop + plotH).toFixed(2)}`];
  const fillSteps = Math.max(2, Math.round(((clampedCurrent - minIq) / (maxIq - minIq)) * steps));
  for (let i = 0; i <= fillSteps; i++) {
    const val = minIq + (i / fillSteps) * (clampedCurrent - minIq);
    fillPts.push(`${xForIq(val).toFixed(2)},${yForIq(val).toFixed(2)}`);
  }
  fillPts.push(`${xForIq(clampedCurrent).toFixed(2)},${(padTop + plotH).toFixed(2)}`);

  const markerX = xForIq(iq);
  const markerY = yForIq(clampIq(iq));
  const meanX = xForIq(100);
  const ciLeftX = xForIq(iqLow);
  const ciRightX = xForIq(iqHigh);

  const ticks = [55, 70, 85, 100, 115, 130, 145, 160];

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block"
        role="img"
        aria-label={`Normal distribution showing IQ ${iq} at the ${percentile.toFixed(1)}th percentile`}
      >
        {/* 95% Confidence Interval band */}
        <rect
          x={ciLeftX}
          y={padTop}
          width={Math.max(2, ciRightX - ciLeftX)}
          height={plotH}
          fill="#DBEAFE"
          opacity={0.55}
        />

        {/* Shaded cumulative percentile area */}
        <polygon points={fillPts.join(' ')} fill="#1D4ED8" opacity={0.14} />

        {/* Baseline axis */}
        <line
          x1={padLeft}
          y1={padTop + plotH}
          x2={width - padRight}
          y2={padTop + plotH}
          stroke="#CBD5E1"
          strokeWidth={1}
        />

        {/* 50th percentile (IQ 100) reference dashed line */}
        <line
          x1={meanX}
          y1={padTop}
          x2={meanX}
          y2={padTop + plotH}
          stroke="#94A3B8"
          strokeWidth={1}
          strokeDasharray="3 3"
        />

        {/* Gaussian bell curve stroke */}
        <polyline
          points={curvePts.join(' ')}
          fill="none"
          stroke="#334155"
          strokeWidth={1.75}
          strokeLinecap="round"
        />

        {/* Live IQ vertical indicator */}
        <line
          x1={markerX}
          y1={padTop - 2}
          x2={markerX}
          y2={padTop + plotH}
          stroke="#1D4ED8"
          strokeWidth={2}
        />
        <circle cx={markerX} cy={markerY} r={4} fill="#1D4ED8" stroke="#FFFFFF" strokeWidth={1.5} />

        {/* Floating IQ callout above marker */}
        <text
          x={Math.max(36, Math.min(width - 36, markerX))}
          y={13}
          textAnchor="middle"
          className="fill-blue-700 font-mono text-[10px] font-semibold"
        >
          {`IQ ${iq}`}
        </text>

        {/* X-axis IQ ticks */}
        {ticks.map((t) => {
          const tx = xForIq(t);
          return (
            <g key={t}>
              <line
                x1={tx}
                y1={padTop + plotH}
                x2={tx}
                y2={padTop + plotH + 4}
                stroke="#94A3B8"
                strokeWidth={1}
              />
              <text
                x={tx}
                y={height - 6}
                textAnchor="middle"
                className={`font-mono text-[10px] ${
                  t === 100 ? 'fill-slate-700 font-semibold' : 'fill-slate-400'
                }`}
              >
                {t}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
