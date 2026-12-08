import type { CorsiBlock, WmStimulus } from '../engine/types';

// =========================================================================
// 1. Symmetry Span 8x8 Pixel Matrix SVG
// =========================================================================

interface SymmetryGrid8x8SvgProps {
  grid: boolean[][];
  highlightFlips?: [number, number][];
  showAxis?: boolean;
  className?: string;
}

export function SymmetryGrid8x8Svg({
  grid,
  highlightFlips = [],
  showAxis = true,
  className = 'w-32 h-32',
}: SymmetryGrid8x8SvgProps) {
  const flipSet = new Set(highlightFlips.map(([r, c]) => `${r},${c}`));
  const cellSize = 18;
  const pad = 6;
  const total = cellSize * 8 + pad * 2;

  return (
    <svg
      viewBox={`0 0 ${total} ${total}`}
      role="img"
      aria-label="8 by 8 symmetry verification grid"
      className={className}
    >
      <rect
        x={pad}
        y={pad}
        width={cellSize * 8}
        height={cellSize * 8}
        rx={3}
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth={1.25}
      />
      {grid.map((row, r) =>
        row.map((filled, c) => {
          const x = pad + c * cellSize;
          const y = pad + r * cellSize;
          const isFlipped = flipSet.has(`${r},${c}`);
          return (
            <rect
              key={`${r}-${c}`}
              x={x + 1}
              y={y + 1}
              width={cellSize - 2}
              height={cellSize - 2}
              rx={1.5}
              fill={
                isFlipped
                  ? filled
                    ? '#BE123C'
                    : '#FFE4E6'
                  : filled
                    ? '#0F172A'
                    : '#F8FAFC'
              }
              stroke={isFlipped ? '#E11D48' : '#E2E8F0'}
              strokeWidth={isFlipped ? 1.2 : 0.6}
            />
          );
        })
      )}
      {showAxis && (
        <line
          x1={pad + cellSize * 4}
          y1={pad - 3}
          x2={pad + cellSize * 4}
          y2={pad + cellSize * 8 + 3}
          stroke="#2563EB"
          strokeWidth={1.5}
          strokeDasharray="3 3"
          opacity={0.75}
        />
      )}
    </svg>
  );
}

// =========================================================================
// 2. Spatial 4x4 Grid (Display or Interactive Recall)
// =========================================================================

interface SpatialGrid4x4Props {
  activeCell?: [number, number] | null;
  numberedCells?: [number, number][];
  interactive?: boolean;
  onSelectCell?: (cell: [number, number]) => void;
  sizeClass?: string;
}

export function SpatialGrid4x4({
  activeCell = null,
  numberedCells = [],
  interactive = false,
  onSelectCell,
  sizeClass = 'w-44 h-44',
}: SpatialGrid4x4Props) {
  const orderMap = new Map<string, number>();
  numberedCells.forEach(([r, c], idx) => {
    orderMap.set(`${r},${c}`, idx + 1);
  });

  return (
    <div
      className={`${sizeClass} grid grid-cols-4 grid-rows-4 gap-1.5 p-2 rounded-lg bg-slate-100 border border-slate-200`}
      role={interactive ? 'group' : 'img'}
      aria-label={interactive ? '4 by 4 spatial recall grid' : '4 by 4 spatial target grid'}
    >
      {Array.from({ length: 16 }, (_, idx) => {
        const r = Math.floor(idx / 4);
        const c = idx % 4;
        const isActive = activeCell !== null && activeCell[0] === r && activeCell[1] === c;
        const orderNum = orderMap.get(`${r},${c}`);

        if (interactive) {
          return (
            <button
              key={`${r}-${c}`}
              type="button"
              onClick={() => onSelectCell?.([r, c])}
              aria-label={`Row ${r + 1} Column ${c + 1}${orderNum ? `, position ${orderNum}` : ''}`}
              className={`rounded-md border font-mono text-sm font-bold tabular-nums flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                orderNum
                  ? 'bg-blue-700 text-white border-blue-800'
                  : 'bg-white text-slate-400 border-slate-200 hover:border-blue-500 hover:bg-blue-50/40'
              }`}
            >
              {orderNum ?? ''}
            </button>
          );
        }

        return (
          <div
            key={`${r}-${c}`}
            className={`rounded-md border font-mono text-xs font-bold tabular-nums flex items-center justify-center transition-colors ${
              isActive
                ? 'bg-blue-700 text-white border-blue-800'
                : orderNum
                  ? 'bg-blue-100 text-blue-800 border-blue-300'
                  : 'bg-white border-slate-200'
            }`}
          >
            {orderNum ?? ''}
          </div>
        );
      })}
    </div>
  );
}

// =========================================================================
// 3. Corsi 9-Block Spatial Path Canvas
// =========================================================================

interface CorsiBoardProps {
  blocks: CorsiBlock[];
  activeBlockId?: number | null;
  selectedSequence?: number[];
  pathOverlay?: number[];
  interactive?: boolean;
  onTapBlock?: (blockId: number) => void;
  compact?: boolean;
}

export function CorsiBoard({
  blocks,
  activeBlockId = null,
  selectedSequence = [],
  pathOverlay = [],
  interactive = false,
  onTapBlock,
  compact = false,
}: CorsiBoardProps) {
  const width = 320;
  const height = compact ? 168 : 210;
  const blockSize = compact ? 26 : 34;

  const selectedMap = new Map<number, number>();
  selectedSequence.forEach((id, idx) => {
    selectedMap.set(id, idx + 1);
  });

  const overlayMap = new Map<number, number>();
  pathOverlay.forEach((id, idx) => {
    overlayMap.set(id, idx + 1);
  });

  return (
    <div
      className="relative w-full max-w-[340px] mx-auto select-none"
      style={{ aspectRatio: `${width} / ${height}` }}
      role={interactive ? 'group' : 'img'}
      aria-label={interactive ? 'Interactive Corsi spatial span board' : 'Corsi spatial span board'}
    >
      {/* Vector path overlay underneath blocks when showing solution/preview */}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <rect
          x={1}
          y={1}
          width={width - 2}
          height={height - 2}
          rx={8}
          fill="#F8FAFC"
          stroke="#E2E8F0"
          strokeWidth={1}
        />
        {pathOverlay.length >= 2 &&
          pathOverlay.slice(0, -1).map((fromId, idx) => {
            const a = blocks[fromId];
            const b = blocks[pathOverlay[idx + 1]];
            if (!a || !b) return null;
            return (
              <line
                key={`${fromId}-${pathOverlay[idx + 1]}`}
                x1={a.x * width}
                y1={a.y * height}
                x2={b.x * width}
                y2={b.y * height}
                stroke="#2563EB"
                strokeWidth={2}
                strokeDasharray="4 3"
                opacity={0.55}
              />
            );
          })}
      </svg>

      {/* 9 Positioned Corsi Blocks */}
      {blocks.map((block) => {
        const isActive = activeBlockId === block.id;
        const tappedOrder = selectedMap.get(block.id);
        const overlayOrder = overlayMap.get(block.id);
        const displayNum = tappedOrder ?? overlayOrder;

        const leftPct = block.x * 100;
        const topPct = block.y * 100;
        const pxSize = compact ? blockSize : blockSize;

        const commonStyle = {
          left: `${leftPct}%`,
          top: `${topPct}%`,
          width: `${pxSize}px`,
          height: `${pxSize}px`,
          transform: 'translate(-50%, -50%)',
        };

        const visualClasses = isActive
          ? 'bg-blue-700 text-white border-blue-800 scale-110 shadow-sm'
          : tappedOrder
            ? 'bg-blue-600 text-white border-blue-700'
            : overlayOrder
              ? 'bg-blue-50 text-blue-800 border-blue-400'
              : 'bg-white text-slate-400 border-slate-300';

        if (interactive) {
          return (
            <button
              key={block.id}
              type="button"
              onClick={() => onTapBlock?.(block.id)}
              style={commonStyle}
              aria-label={`Corsi block ${block.id + 1}${tappedOrder ? `, selected step ${tappedOrder}` : ''}`}
              className={`absolute rounded-md border-2 font-mono text-xs font-bold tabular-nums flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 hover:border-blue-500 ${visualClasses}`}
            >
              {displayNum ?? ''}
            </button>
          );
        }

        return (
          <div
            key={block.id}
            style={commonStyle}
            className={`absolute rounded-md border-2 font-mono text-xs font-bold tabular-nums flex items-center justify-center transition-all ${visualClasses}`}
          >
            {displayNum ?? ''}
          </div>
        );
      })}
    </div>
  );
}

// =========================================================================
// 4. Unified Calibration / Homepage Preview Plate for All 5 Gwm Paradigms
// =========================================================================

interface WmCalibrationPreviewProps {
  stimulus: WmStimulus;
  showSolution?: boolean;
  compact?: boolean;
}

export function WmCalibrationPreview({
  stimulus,
  showSolution = false,
  compact = false,
}: WmCalibrationPreviewProps) {
  if (stimulus.kind === 'operation_span') {
    const first = stimulus.steps[0];
    return (
      <div className="w-full flex flex-col items-center justify-center gap-2.5">
        <div className="w-full max-w-[260px] bg-white rounded-md px-3 py-2.5 text-center border border-slate-200/80">
          <span className="block text-[10px] font-mono text-slate-400 mb-0.5">
            Step 1 of {stimulus.setSize} · Verification
          </span>
          <span className="font-mono text-sm sm:text-base font-bold text-slate-900 tabular-nums">
            {first.equation}
          </span>
          {showSolution && (
            <span
              className={`block mt-0.5 font-mono text-[11px] font-semibold ${
                first.isEquationCorrect ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {first.isEquationCorrect ? 'True' : `False (True = ${first.trueResult})`}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {stimulus.steps.map((s, idx) => (
            <div
              key={idx}
              className={`w-8 h-8 rounded border font-mono text-sm font-bold flex items-center justify-center ${
                showSolution
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                  : idx === 0
                    ? 'bg-blue-700 border-blue-800 text-white'
                    : 'bg-white border-slate-200 text-slate-400'
              }`}
            >
              {showSolution || idx === 0 ? s.token : '?'}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (stimulus.kind === 'symmetry_span') {
    const first = stimulus.steps[0];
    return (
      <div className="w-full flex items-center justify-center gap-4">
        <div className="flex flex-col items-center">
          <SymmetryGrid8x8Svg
            grid={first.grid}
            highlightFlips={showSolution ? first.flippedCells : []}
            className={compact ? 'w-24 h-24' : 'w-28 h-28'}
          />
          <span className="mt-1 font-mono text-[10px] text-slate-500">
            {showSolution
              ? first.isSymmetric
                ? 'Symmetrical'
                : `Asymmetric (${first.flippedCells.length} flips)`
              : '8×8 Symmetry'}
          </span>
        </div>
        <div className="flex flex-col items-center">
          <SpatialGrid4x4
            activeCell={showSolution ? null : first.targetCell}
            numberedCells={showSolution ? stimulus.steps.map((s) => s.targetCell) : []}
            sizeClass={compact ? 'w-24 h-24' : 'w-28 h-28'}
          />
          <span className="mt-1 font-mono text-[10px] text-slate-500">
            {showSolution ? `Recall order (k=${stimulus.setSize})` : '4×4 Storage'}
          </span>
        </div>
      </div>
    );
  }

  if (stimulus.kind === 'n_back') {
    const slice = stimulus.steps.slice(0, compact ? 7 : 9);
    return (
      <div className="w-full flex flex-col items-center justify-center gap-2.5">
        <span className="font-mono text-[11px] text-slate-500">
          {`${stimulus.n}-Back Stream · ${stimulus.targetCount} targets · ${stimulus.lureCount} N±1 lures`}
        </span>
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {slice.map((step) => {
            const isTarget = showSolution && step.isTarget;
            const isLure = showSolution && step.lureType !== 'none';
            return (
              <div
                key={step.index}
                className={`w-8 h-9 rounded border flex flex-col items-center justify-center font-mono ${
                  isTarget
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                    : isLure
                      ? 'bg-amber-50 border-amber-400 text-amber-900'
                      : 'bg-white border-slate-200 text-slate-800'
                }`}
              >
                <span className="text-xs font-bold leading-none">{step.letter}</span>
                <span className="text-[8px] text-slate-400 mt-0.5 leading-none">
                  {isTarget ? 'HIT' : isLure ? 'LURE' : step.index + 1}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (stimulus.kind === 'memory_updating') {
    const valuesToShow = showSolution ? stimulus.finalValues : stimulus.initialValues;
    const firstOp = stimulus.operations[0];
    return (
      <div className="w-full flex flex-col items-center justify-center gap-2.5">
        <div className="flex items-center justify-center gap-2">
          {valuesToShow.map((val, idx) => (
            <div
              key={idx}
              className={`w-11 h-12 rounded-md border flex flex-col items-center justify-center font-mono ${
                showSolution
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                  : idx === firstOp.boxIndex
                    ? 'bg-blue-50 border-blue-500 text-blue-900'
                    : 'bg-white border-slate-200 text-slate-800'
              }`}
            >
              <span className="text-[9px] text-slate-400">{`B${idx + 1}`}</span>
              <span className="text-base font-bold tabular-nums leading-tight">{val}</span>
            </div>
          ))}
        </div>
        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
          {showSolution
            ? `Final after ${stimulus.operations.length} updates`
            : `Op 1: Box ${firstOp.boxIndex + 1} (${firstOp.delta > 0 ? `+${firstOp.delta}` : firstOp.delta})`}
        </span>
      </div>
    );
  }

  // spatial_span (Corsi)
  return (
    <div className="w-full flex flex-col items-center justify-center gap-1.5">
      <CorsiBoard
        blocks={stimulus.blocks}
        pathOverlay={showSolution ? stimulus.expectedOrder : stimulus.sequence.slice(0, 3)}
        compact
      />
      <span className="font-mono text-[10px] text-slate-500">
        {`${stimulus.direction === 'backward' ? 'Backward' : 'Forward'} Corsi · k = ${stimulus.sequence.length} · ${stimulus.crossingCount} crossings`}
      </span>
    </div>
  );
}
