import type { CodingGlyphId, LandoltGlyphSpec, SpeedStimulus } from '../engine/types';

export function CodingGlyphSvg({
  glyph,
  className = 'w-7 h-7',
  strokeColor = '#0f172a',
}: {
  glyph: CodingGlyphId;
  className?: string;
  strokeColor?: string;
}) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      {glyph === 'circle_dot' && (
        <>
          <circle cx="24" cy="24" r="15" stroke={strokeColor} strokeWidth="3.5" />
          <circle cx="24" cy="24" r="4.5" fill={strokeColor} />
        </>
      )}
      {glyph === 'triangle_up' && (
        <polygon points="24,8 40,38 8,38" fill={strokeColor} />
      )}
      {glyph === 'square_diag' && (
        <>
          <rect x="10" y="10" width="28" height="28" stroke={strokeColor} strokeWidth="3.5" />
          <line x1="10" y1="38" x2="38" y2="10" stroke={strokeColor} strokeWidth="3.2" />
        </>
      )}
      {glyph === 'crescent_left' && (
        <path
          d="M31 10 A15 15 0 1 0 31 38 A10.5 10.5 0 1 1 31 10 Z"
          fill={strokeColor}
        />
      )}
      {glyph === 'cross_plus' && (
        <>
          <line x1="24" y1="8" x2="24" y2="40" stroke={strokeColor} strokeWidth="4.5" strokeLinecap="square" />
          <line x1="8" y1="24" x2="40" y2="24" stroke={strokeColor} strokeWidth="4.5" strokeLinecap="square" />
        </>
      )}
      {glyph === 'diamond_hollow' && (
        <polygon points="24,7 41,24 24,41 7,24" stroke={strokeColor} strokeWidth="3.5" />
      )}
      {glyph === 'chevron_down' && (
        <polyline
          points="9,16 24,33 39,16"
          stroke={strokeColor}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {glyph === 'bars_parallel' && (
        <>
          <line x1="9" y1="13" x2="39" y2="13" stroke={strokeColor} strokeWidth="4" strokeLinecap="round" />
          <line x1="9" y1="24" x2="39" y2="24" stroke={strokeColor} strokeWidth="4" strokeLinecap="round" />
          <line x1="9" y1="35" x2="39" y2="35" stroke={strokeColor} strokeWidth="4" strokeLinecap="round" />
        </>
      )}
      {glyph === 'hourglass' && (
        <polygon
          points="11,9 37,9 24,24 37,39 11,39 24,24"
          stroke={strokeColor}
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export function LandoltRingSvg({
  spec,
  className = 'w-11 h-11',
  highlight = false,
}: {
  spec: LandoltGlyphSpec;
  className?: string;
  highlight?: boolean;
}) {
  const strokeWidth = spec.ringWeight === 'thick' ? 6 : 2.8;
  const color = highlight ? '#1d4ed8' : '#0f172a';
  const r = 16;
  // Circumference ~100.53; open gap ~18 units centered on right (0 deg), then rotate by gapAngleDeg
  const circumference = 2 * Math.PI * r;
  const gapLen = 19;
  const dashLen = circumference - gapLen;

  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
      <g transform={`rotate(${spec.gapAngleDeg} 24 24)`}>
        <circle
          cx="24"
          cy="24"
          r={r}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={`${dashLen} ${gapLen}`}
          strokeDashoffset={-gapLen / 2}
          strokeLinecap="butt"
        />
        {spec.doubleRing && (
          <circle
            cx="24"
            cy="24"
            r={9.5}
            stroke={color}
            strokeWidth={spec.ringWeight === 'thick' ? 2.8 : 1.8}
          />
        )}
        {spec.innerMark === 'dot' && (
          <circle cx="24" cy="24" r={3} fill={color} />
        )}
        {spec.innerMark === 'tick' && (
          <line
            x1="24"
            y1="24"
            x2="32"
            y2="24"
            stroke={color}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        )}
      </g>
    </svg>
  );
}

export function PiInspectionSvg({
  mode,
  longerSide = 'left',
  legRatio = 0.62,
  className = 'w-44 h-44',
}: {
  mode: 'fixation' | 'stimulus' | 'mask' | 'blank';
  longerSide?: 'left' | 'right';
  legRatio?: number;
  className?: string;
}) {
  const topY = 24;
  const maxLeg = 104;
  const shortLeg = Math.round(maxLeg * legRatio);
  const leftEndY = topY + (longerSide === 'left' ? maxLeg : shortLeg);
  const rightEndY = topY + (longerSide === 'right' ? maxLeg : shortLeg);

  return (
    <svg
      viewBox="0 0 160 152"
      className={className}
      fill="none"
      role="img"
      aria-label={
        mode === 'fixation'
          ? 'Fixation cross'
          : mode === 'mask'
            ? 'Backward visual mask'
            : mode === 'stimulus'
              ? 'Inspection time Pi figure'
              : 'Blank interval'
      }
    >
      {mode === 'fixation' && (
        <>
          <line x1="80" y1="62" x2="80" y2="90" stroke="#475569" strokeWidth="2.5" />
          <line x1="66" y1="76" x2="94" y2="76" stroke="#475569" strokeWidth="2.5" />
        </>
      )}

      {mode === 'stimulus' && (
        <>
          <line x1="48" y1={topY} x2="112" y2={topY} stroke="#0f172a" strokeWidth="4" strokeLinecap="square" />
          <line x1="48" y1={topY} x2="48" y2={leftEndY} stroke="#0f172a" strokeWidth="4" strokeLinecap="square" />
          <line x1="112" y1={topY} x2="112" y2={rightEndY} stroke="#0f172a" strokeWidth="4" strokeLinecap="square" />
        </>
      )}

      {mode === 'mask' && (
        <>
          {/* Heavy backward mask bars covering both leg paths completely to erase iconic trace */}
          <rect x="34" y="18" width="92" height="10" fill="#0f172a" />
          <rect x="34" y="18" width="28" height="122" fill="#0f172a" />
          <rect x="98" y="18" width="28" height="122" fill="#0f172a" />
          {/* Diagonal lightning cross-hatches */}
          <path
            d="M30 40 L66 64 L30 88 L66 112 L30 136 M94 40 L130 64 L94 88 L130 112 L94 136"
            stroke="#0f172a"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}

export function SpeedCalibrationPreview({
  stimulus,
  compact = false,
  showSolution = false,
}: {
  stimulus: SpeedStimulus;
  compact?: boolean;
  showSolution?: boolean;
}) {
  if (stimulus.kind === 'symbol_digit') {
    const keySlice = compact ? stimulus.keyMap.slice(0, 6) : stimulus.keyMap;
    const sampleGlyph = stimulus.stream[0];
    const sampleDigit = stimulus.expectedDigits[0];

    return (
      <div className="w-full flex flex-col items-center justify-center gap-2.5">
        <div
          className={`grid ${
            compact ? 'grid-cols-6 max-w-[270px]' : 'grid-cols-9 max-w-[380px]'
          } gap-1 w-full`}
        >
          {keySlice.map((entry) => (
            <div
              key={entry.digit}
              className={`bg-white border rounded flex flex-col items-center py-1 px-0.5 ${
                showSolution && entry.glyph === sampleGlyph
                  ? 'border-blue-600 bg-blue-50/70'
                  : 'border-slate-200'
              }`}
            >
              <CodingGlyphSvg
                glyph={entry.glyph}
                className={compact ? 'w-4 h-4' : 'w-5 h-5'}
              />
              <span className="mt-0.5 text-[10px] font-mono font-bold tabular-nums text-slate-700">
                {entry.digit}
              </span>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3.5 py-2">
          <CodingGlyphSvg glyph={sampleGlyph} className={compact ? 'w-6 h-6' : 'w-7 h-7'} />
          <span className="text-slate-400 text-xs font-mono">→</span>
          <span
            className={`w-7 h-7 rounded border flex items-center justify-center font-mono text-sm font-bold tabular-nums ${
              showSolution
                ? 'bg-blue-700 border-blue-700 text-white'
                : 'bg-slate-50 border-slate-300 text-blue-700'
            }`}
          >
            {showSolution ? sampleDigit : '?'}
          </span>
        </div>
      </div>
    );
  }

  if (stimulus.kind === 'visual_matching') {
    const row = stimulus.rows[0];
    return (
      <div className="w-full flex flex-col items-center justify-center gap-2.5">
        <span className="text-[11px] font-mono text-slate-500">
          {`Target vs ${row.candidates.length} Landolt Candidates · P(target)=0.50`}
        </span>
        <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-lg px-3 py-2.5">
          <div className="flex flex-col items-center pr-2.5 border-r border-slate-200">
            <LandoltRingSvg spec={row.target} className={compact ? 'w-8 h-8' : 'w-10 h-10'} highlight />
            <span className="mt-0.5 text-[9px] font-mono text-blue-700">Target</span>
          </div>
          <div className="flex items-center gap-1.5">
            {row.candidates.slice(0, compact ? 4 : 5).map((cand, idx) => {
              const isMatch = showSolution && row.isTargetPresent && idx === row.matchIndex;
              return (
                <div
                  key={idx}
                  className={`p-1 rounded border ${
                    isMatch
                      ? 'border-blue-600 bg-blue-50'
                      : 'border-transparent bg-slate-50/70'
                  }`}
                >
                  <LandoltRingSvg
                    spec={cand}
                    className={compact ? 'w-7 h-7' : 'w-9 h-9'}
                    highlight={isMatch}
                  />
                </div>
              );
            })}
          </div>
        </div>
        {showSolution && (
          <span className="text-xs font-mono font-semibold text-blue-700">
            {row.isTargetPresent
              ? `Present (Candidate #${row.matchIndex + 1})`
              : 'Absent (all distractors share 1–2 features)'}
          </span>
        )}
      </div>
    );
  }

  if (stimulus.kind === 'inspection_time') {
    const first = stimulus.flashes[0];
    return (
      <div className="w-full flex flex-col items-center justify-center gap-1.5">
        <span className="text-[11px] font-mono text-slate-500">
          {`500 ms + → ${stimulus.initialExposureMs} ms Π-Flash → 350 ms Mask`}
        </span>
        <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-lg px-4 py-2">
          <PiInspectionSvg
            mode="stimulus"
            longerSide={first.longerSide}
            legRatio={stimulus.legRatio}
            className={compact ? 'w-20 h-20' : 'w-28 h-28'}
          />
          <span className="text-xs font-mono text-slate-400">→</span>
          <PiInspectionSvg
            mode="mask"
            className={compact ? 'w-20 h-20' : 'w-28 h-28'}
          />
        </div>
        {showSolution && (
          <span className="text-xs font-mono font-semibold text-blue-700">
            {`Longer leg: ${first.longerSide === 'left' ? 'Left' : 'Right'} · 2-Down / 1-Up PEST`}
          </span>
        )}
      </div>
    );
  }

  // Choice RT (Hick Paradigm)
  const firstStep = stimulus.steps[0];
  const keys = stimulus.choiceCount === 2 ? ['F', 'J'] : ['D', 'F', 'J', 'K'];
  return (
    <div className="w-full flex flex-col items-center justify-center gap-2.5">
      <span className="text-[11px] font-mono text-slate-500">
        {`${stimulus.choiceCount}-Choice Hick RT (${stimulus.bits} bit${stimulus.bits > 1 ? 's' : ''}) · Target ≤ ${stimulus.targetMedianRtMs} ms`}
      </span>
      <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3.5 py-3">
        {keys.map((k, idx) => {
          const active = idx === firstStep.targetSlot;
          return (
            <div
              key={k}
              className={`w-10 h-10 rounded-md border flex items-center justify-center font-mono text-sm font-bold ${
                active
                  ? 'bg-blue-700 border-blue-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}
            >
              {k}
            </div>
          );
        })}
      </div>
      {showSolution && (
        <span className="text-xs font-mono font-semibold text-blue-700">
          {`Signal slot ${keys[firstStep.targetSlot]} after ${firstStep.foreperiodMs} ms foreperiod`}
        </span>
      )}
    </div>
  );
}
