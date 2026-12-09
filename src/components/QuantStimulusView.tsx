import type {
  BalanceScalePremise,
  QuantStimulus,
  WeightPanItem,
  WeightTokenColor,
  WeightTokenDef,
  WeightTokenShape,
} from '../engine/types';

const TOKEN_PALETTE: Record<WeightTokenColor, { fill: string; stroke: string }> = {
  cobalt: { fill: '#2563EB', stroke: '#1D4ED8' },
  ink: { fill: '#1E293B', stroke: '#0F172A' },
  teal: { fill: '#0D9488', stroke: '#0F766E' },
  amber: { fill: '#D97706', stroke: '#B45309' },
};

function renderShapePath(shape: WeightTokenShape, fill: string, stroke: string) {
  switch (shape) {
    case 'circle':
      return <circle cx="16" cy="16" r="11" fill={fill} stroke={stroke} strokeWidth="1.6" />;
    case 'square':
      return (
        <rect
          x="6"
          y="6"
          width="20"
          height="20"
          rx="2.5"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
        />
      );
    case 'triangle':
      return (
        <polygon
          points="16,5 27.5,25.5 4.5,25.5"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      );
    case 'diamond':
      return (
        <polygon
          points="16,4 28,16 16,28 4,16"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      );
    case 'hexagon':
      return (
        <polygon
          points="16,4.5 26,10.2 26,21.8 16,27.5 6,21.8 6,10.2"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      );
    case 'star':
      return (
        <polygon
          points="16,4 19.4,11.6 27.6,12.4 21.4,17.9 23.2,26 16,21.7 8.8,26 10.6,17.9 4.4,12.4 12.6,11.6"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      );
  }
}

export function WeightTokenSvg({
  token,
  size = 22,
}: {
  token: WeightTokenDef;
  size?: number;
}) {
  const pal = TOKEN_PALETTE[token.color];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      className="shrink-0"
    >
      {renderShapePath(token.shape, pal.fill, pal.stroke)}
    </svg>
  );
}

function expandPanTokens(pan: WeightPanItem[], tokens: WeightTokenDef[]): WeightTokenDef[] {
  const expanded: WeightTokenDef[] = [];
  for (const item of pan) {
    const def = tokens.find((t) => t.id === item.tokenId);
    if (!def) continue;
    for (let i = 0; i < item.count; i++) expanded.push(def);
  }
  return expanded;
}

function PanTokenGroup({
  items,
  tokens,
  xCenter,
  panY,
  tokenSize,
}: {
  items: WeightPanItem[];
  tokens: WeightTokenDef[];
  xCenter: number;
  panY: number;
  tokenSize: number;
}) {
  const list = expandPanTokens(items, tokens);
  const perRow = list.length <= 3 ? list.length : Math.ceil(list.length / 2);
  const gap = tokenSize * 0.96;

  return (
    <g>
      {list.map((tok, idx) => {
        const row = list.length <= 3 ? 0 : idx < perRow ? 0 : 1;
        const rowCount =
          list.length <= 3 ? list.length : row === 0 ? perRow : list.length - perRow;
        const col = list.length <= 3 ? idx : row === 0 ? idx : idx - perRow;
        const startX = xCenter - ((rowCount - 1) * gap) / 2;
        const cx = startX + col * gap;
        const cy = panY - tokenSize * 0.56 - row * (tokenSize * 0.88);
        const pal = TOKEN_PALETTE[tok.color];
        const scale = tokenSize / 32;
        return (
          <g
            key={idx}
            transform={`translate(${(cx - tokenSize / 2).toFixed(1)}, ${(cy - tokenSize / 2).toFixed(1)}) scale(${scale.toFixed(3)})`}
          >
            {renderShapePath(tok.shape, pal.fill, pal.stroke)}
          </g>
        );
      })}
    </g>
  );
}

function BalanceScaleSvg({
  left,
  right,
  tokens,
  label,
  isQuery = false,
  compact = false,
}: {
  left: WeightPanItem[];
  right: WeightPanItem[] | null;
  tokens: WeightTokenDef[];
  label: string;
  isQuery?: boolean;
  compact?: boolean;
}) {
  const w = 220;
  const h = compact ? 92 : 104;
  const panY = compact ? 52 : 60;
  const beamY = panY + 11;
  const leftX = 56;
  const rightX = 164;
  const tokenSize = compact ? 18 : 21;

  return (
    <div
      className={`rounded-lg border px-2.5 py-2 flex flex-col items-center ${
        isQuery
          ? 'border-blue-300 bg-blue-50/40'
          : 'border-slate-200/90 bg-white'
      }`}
    >
      <span
        className={`text-[10px] font-mono font-semibold mb-0.5 ${
          isQuery ? 'text-blue-700' : 'text-slate-400'
        }`}
      >
        {label}
      </span>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className={compact ? 'w-full max-w-[168px] h-auto' : 'w-full max-w-[216px] h-auto'}
        role="img"
        aria-label={label}
      >
        {/* Center pillar & triangular fulcrum base */}
        <line
          x1={w / 2}
          y1={beamY}
          x2={w / 2}
          y2={h - 11}
          stroke={isQuery ? '#1D4ED8' : '#475569'}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <polygon
          points={`${w / 2},${beamY - 1} ${w / 2 - 14},${h - 7} ${w / 2 + 14},${h - 7}`}
          fill={isQuery ? '#DBEAFE' : '#E2E8F0'}
          stroke={isQuery ? '#2563EB' : '#64748B'}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <line
          x1={w / 2 - 22}
          y1={h - 7}
          x2={w / 2 + 22}
          y2={h - 7}
          stroke={isQuery ? '#1D4ED8' : '#475569'}
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Horizontal balance beam */}
        <line
          x1={leftX}
          y1={beamY}
          x2={rightX}
          y2={beamY}
          stroke={isQuery ? '#1D4ED8' : '#334155'}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx={w / 2} cy={beamY} r="3.2" fill={isQuery ? '#1D4ED8' : '#0F172A'} />

        {/* Left pan stem & tray */}
        <line x1={leftX} y1={beamY} x2={leftX} y2={panY + 2} stroke="#64748B" strokeWidth="1.8" />
        <path
          d={`M ${leftX - 38} ${panY} L ${leftX + 38} ${panY} L ${leftX + 31} ${panY + 5} L ${leftX - 31} ${panY + 5} Z`}
          fill="#F8FAFC"
          stroke="#475569"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />

        {/* Right pan stem & tray */}
        <line x1={rightX} y1={beamY} x2={rightX} y2={panY + 2} stroke={isQuery ? '#2563EB' : '#64748B'} strokeWidth="1.8" />
        <path
          d={`M ${rightX - 38} ${panY} L ${rightX + 38} ${panY} L ${rightX + 31} ${panY + 5} L ${rightX - 31} ${panY + 5} Z`}
          fill={isQuery ? '#EFF6FF' : '#F8FAFC'}
          stroke={isQuery ? '#2563EB' : '#475569'}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />

        {/* Left tokens */}
        <PanTokenGroup
          items={left}
          tokens={tokens}
          xCenter={leftX}
          panY={panY}
          tokenSize={tokenSize}
        />

        {/* Right tokens OR Query '?' */}
        {right ? (
          <PanTokenGroup
            items={right}
            tokens={tokens}
            xCenter={rightX}
            panY={panY}
            tokenSize={tokenSize}
          />
        ) : (
          <text
            x={rightX}
            y={panY - 11}
            textAnchor="middle"
            fontSize="24"
            fontWeight="700"
            fontFamily="IBM Plex Mono, monospace"
            fill="#1D4ED8"
          >
            ?
          </text>
        )}
      </svg>
    </div>
  );
}

export function formatQuantValue(value: number, unit: string, unitPosition: 'prefix' | 'suffix'): string {
  if (!unit) return String(value);
  return unitPosition === 'prefix' ? `${unit}${value}` : `${value} ${unit}`;
}

export function QuantStimulusPlate({
  stimulus,
  correctIndex,
  showSolutionOverlay = false,
  compact = false,
}: {
  stimulus: QuantStimulus;
  correctIndex?: number;
  showSolutionOverlay?: boolean;
  compact?: boolean;
}) {
  if (stimulus.kind === 'number_series') {
    const answerVal =
      correctIndex !== undefined ? stimulus.options[correctIndex] : undefined;
    return (
      <div className="w-full flex flex-col items-center justify-center gap-3">
        <div
          className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5"
          aria-label={`Number sequence: ${stimulus.sequence.join(', ')}, missing term`}
        >
          {stimulus.sequence.map((num, idx) => (
            <div
              key={idx}
              className={`${
                compact ? 'min-w-[44px] h-11 px-2 text-base' : 'min-w-[54px] sm:min-w-[64px] h-13 sm:h-14 px-3 text-lg sm:text-xl'
              } rounded-lg border border-slate-200 bg-white font-mono font-bold tabular-nums text-slate-900 flex items-center justify-center`}
            >
              {num}
            </div>
          ))}
          <div
            className={`${
              compact ? 'min-w-[44px] h-11 px-2 text-base' : 'min-w-[54px] sm:min-w-[64px] h-13 sm:h-14 px-3 text-lg sm:text-xl'
            } rounded-lg border-2 font-mono font-bold tabular-nums flex items-center justify-center ${
              showSolutionOverlay && answerVal !== undefined
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                : 'border-blue-600 bg-blue-50/70 text-blue-700'
            }`}
          >
            {showSolutionOverlay && answerVal !== undefined ? answerVal : '?'}
          </div>
        </div>
        {!compact && (
          <p className="text-[11px] font-mono text-slate-500">
            {`${stimulus.sequence.length} observed terms · ${
              stimulus.interleavingDepth === 2 ? 'Dual-stream check recommended' : 'Single numerical stream'
            }`}
          </p>
        )}
      </div>
    );
  }

  if (stimulus.kind === 'figure_weights') {
    const resolvedRight =
      showSolutionOverlay && correctIndex !== undefined
        ? stimulus.options[correctIndex]
        : null;
    const totalScales = stimulus.premises.length + 1;
    const gridCols =
      totalScales <= 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : totalScales === 3
          ? 'grid-cols-1 sm:grid-cols-3'
          : 'grid-cols-2';

    return (
      <div className={`w-full grid ${gridCols} gap-2.5 sm:gap-3`}>
        {stimulus.premises.map((prem: BalanceScalePremise, idx: number) => (
          <BalanceScaleSvg
            key={idx}
            left={prem.left}
            right={prem.right}
            tokens={stimulus.tokens}
            label={`Scale ${idx + 1}`}
            compact={compact}
          />
        ))}
        <BalanceScaleSvg
          left={stimulus.queryLeft}
          right={resolvedRight}
          tokens={stimulus.tokens}
          label={compact ? 'Target Scale' : `Scale ${stimulus.premises.length + 1} (Target)`}
          isQuery
          compact={compact}
        />
      </div>
    );
  }

  // Formalized Algebra Word Problem
  return (
    <div className="w-full max-w-xl mx-auto text-left space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
        <span className="font-semibold text-slate-700">{stimulus.domainLabel}</span>
        <span>
          {`${stimulus.unknownCount} ${stimulus.unknownCount === 1 ? 'unknown' : 'unknowns'} · ${stimulus.equationSteps} ${stimulus.equationSteps === 1 ? 'eq' : 'eqs'}`}
        </span>
      </div>
      <p className={`${compact ? 'text-xs' : 'text-sm sm:text-[15px]'} text-slate-800 leading-relaxed`}>
        {stimulus.problemText}
      </p>
      <p className={`${compact ? 'text-xs' : 'text-sm'} font-semibold text-blue-900`}>
        {stimulus.questionText}
      </p>
      {showSolutionOverlay && (
        <div className="pt-2 border-t border-slate-200/80 space-y-1">
          {stimulus.equationsSummary.map((eq, i) => (
            <p key={i} className="text-xs font-mono text-emerald-800">
              {eq}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export function QuantOptionContent({
  stimulus,
  optionIndex,
  compact = false,
}: {
  stimulus: QuantStimulus;
  optionIndex: number;
  compact?: boolean;
}) {
  if (stimulus.kind === 'number_series') {
    return (
      <span
        className={`font-mono font-bold tabular-nums text-slate-900 ${
          compact ? 'text-sm' : 'text-xl sm:text-2xl'
        }`}
      >
        {stimulus.options[optionIndex]}
      </span>
    );
  }

  if (stimulus.kind === 'algebra_word') {
    const val = stimulus.options[optionIndex];
    return (
      <span
        className={`font-mono font-bold tabular-nums text-slate-900 ${
          compact ? 'text-xs' : 'text-base sm:text-lg'
        }`}
      >
        {formatQuantValue(val, stimulus.unit, stimulus.unitPosition)}
      </span>
    );
  }

  // Figure Weights candidate pan icons
  const pan = stimulus.options[optionIndex] ?? [];
  const expanded = expandPanTokens(pan, stimulus.tokens);
  const iconSize = compact ? 15 : expanded.length >= 5 ? 20 : 24;

  return (
    <div
      className="flex flex-wrap items-center justify-center gap-1 max-w-[116px]"
      aria-label={pan
        .map((item) => {
          const tok = stimulus.tokens.find((t) => t.id === item.tokenId);
          return `${item.count} ${tok?.label ?? 'token'}`;
        })
        .join(', ')}
    >
      {expanded.map((tok, i) => (
        <WeightTokenSvg key={i} token={tok} size={iconSize} />
      ))}
    </div>
  );
}

/**
 * Compact homepage calibration preview designed to fit cleanly inside h-[164px] cards.
 */
export function QuantCalibrationPreview({
  stimulus,
  correctIndex,
  showAnswer = false,
}: {
  stimulus: QuantStimulus;
  correctIndex: number;
  showAnswer?: boolean;
}) {
  if (stimulus.kind === 'number_series') {
    const ans = stimulus.options[correctIndex];
    return (
      <div className="w-full flex flex-col items-center justify-center gap-2.5">
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {stimulus.sequence.map((n, i) => (
            <span
              key={i}
              className="min-w-[34px] h-9 px-1.5 rounded-md border border-slate-200 bg-white font-mono text-xs font-bold tabular-nums text-slate-900 flex items-center justify-center"
            >
              {n}
            </span>
          ))}
          <span
            className={`min-w-[34px] h-9 px-1.5 rounded-md border-2 font-mono text-xs font-bold tabular-nums flex items-center justify-center ${
              showAnswer
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                : 'border-blue-600 bg-blue-50 text-blue-700'
            }`}
          >
            {showAnswer ? ans : '?'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-500">
          <span>6 bug-model choices</span>
          <span aria-hidden="true">·</span>
          <span>{`c = 1/6`}</span>
        </div>
      </div>
    );
  }

  if (stimulus.kind === 'figure_weights') {
    const prem = stimulus.premises[0];
    return (
      <div className="w-full grid grid-cols-2 gap-2">
        <BalanceScaleSvg
          left={prem.left}
          right={prem.right}
          tokens={stimulus.tokens}
          label="Scale 1"
          compact
        />
        <BalanceScaleSvg
          left={stimulus.queryLeft}
          right={showAnswer ? stimulus.options[correctIndex] : null}
          tokens={stimulus.tokens}
          label="Target"
          isQuery
          compact
        />
      </div>
    );
  }

  return (
    <div className="w-full bg-white border border-slate-200/90 rounded-lg p-3 space-y-1.5 text-left">
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
        <span className="font-semibold text-slate-700 truncate">{stimulus.domainLabel}</span>
        <span className="shrink-0">{`${stimulus.unknownCount} unk · ${stimulus.equationSteps} eq`}</span>
      </div>
      <p className="text-[11px] text-slate-700 leading-snug line-clamp-3">
        {stimulus.problemText}
      </p>
      <p className="text-[11px] font-semibold text-blue-800 truncate">{stimulus.questionText}</p>
    </div>
  );
}
