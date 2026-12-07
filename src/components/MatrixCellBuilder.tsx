import { RotateCcw, RotateCw } from 'lucide-react';
import type {
  FillStyle,
  InnerShape,
  MatrixCellSpec,
  PrimaryShape,
  ScaleSize,
} from '../engine/types';
import { MatrixCellSvg } from './MatrixCellSvg';

const PRIMARY_SHAPES: PrimaryShape[] = [
  'circle',
  'square',
  'triangle',
  'diamond',
  'hexagon',
  'pentagon',
  'chevron',
  'cross',
];

const FILL_STYLES: { value: FillStyle; label: string }[] = [
  { value: 'solid', label: 'Solid' },
  { value: 'striped', label: 'Striped' },
  { value: 'tinted', label: 'Tinted' },
  { value: 'outline', label: 'Outline' },
];

const SCALE_SIZES: { value: ScaleSize; label: string }[] = [
  { value: 'sm', label: 'Small' },
  { value: 'md', label: 'Med' },
  { value: 'lg', label: 'Large' },
];

const INNER_SHAPES: { value: InnerShape; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'dot', label: 'Dot' },
  { value: 'square', label: 'Sq' },
  { value: 'triangle', label: 'Tri' },
  { value: 'ring', label: 'Ring' },
  { value: 'plus', label: 'Plus' },
];

const FRAME_SHAPES: { value: 'none' | 'square' | 'circle' | 'diamond'; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'square', label: 'Square' },
  { value: 'circle', label: 'Circle' },
  { value: 'diamond', label: 'Diamond' },
];

// 3x3 compass layout mapping grid slot (0..8) to radial/satellite direction (0=N..7=NW, -1=center)
const COMPASS_SLOTS: { pos: number; label: string }[] = [
  { pos: 7, label: 'NW' },
  { pos: 0, label: 'N' },
  { pos: 1, label: 'NE' },
  { pos: 6, label: 'W' },
  { pos: -1, label: '·' },
  { pos: 2, label: 'E' },
  { pos: 5, label: 'SW' },
  { pos: 4, label: 'S' },
  { pos: 3, label: 'SE' },
];

/**
 * Creates a clean initial MatrixCellSpec matching the active layers of the 8 stimulus cells,
 * pre-filling constant cosmetic properties (like pipStyle or outerRing) so the user only
 * needs to construct the actual rule-governed attributes.
 */
export function createInitialBuilderCell(stimulusCells: MatrixCellSpec[]): MatrixCellSpec {
  const sample = stimulusCells[0] ?? {};
  const next: MatrixCellSpec = {};

  if (sample.primary) {
    next.primary = {
      shape: sample.primary.shape,
      fill: sample.primary.fill,
      size: sample.primary.size,
      rotation: sample.primary.rotation,
      count: sample.primary.count,
    };
  }
  if (sample.inner) {
    next.inner = {
      shape: sample.inner.shape,
      fill: sample.inner.fill,
      rotation: sample.inner.rotation,
    };
  }
  if (sample.satellite) {
    next.satellite = {
      position: sample.satellite.position,
      shape: sample.satellite.shape,
      filled: sample.satellite.filled,
    };
  }
  if (sample.pipGrid) {
    next.pipGrid = {
      cells: new Array<boolean>(9).fill(false),
      pipStyle: sample.pipGrid.pipStyle,
    };
  }
  if (sample.radial) {
    next.radial = {
      spokes: new Array<boolean>(8).fill(false),
      outerRing: sample.radial.outerRing,
      centerDot: sample.radial.centerDot,
    };
  }
  if (sample.frame) {
    next.frame = {
      shape: sample.frame.shape,
      dashed: sample.frame.dashed,
    };
  }
  return next;
}

interface MatrixCellBuilderProps {
  stimulusCells: MatrixCellSpec[];
  value: MatrixCellSpec;
  disabled: boolean;
  onChange: (next: MatrixCellSpec) => void;
}

export function MatrixCellBuilder({
  stimulusCells,
  value,
  disabled,
  onChange,
}: MatrixCellBuilderProps) {
  const leftCell = stimulusCells[7];

  const handleCopyLeft = () => {
    if (!leftCell || disabled) return;
    onChange(JSON.parse(JSON.stringify(leftCell)) as MatrixCellSpec);
  };

  const handleReset = () => {
    if (disabled) return;
    onChange(createInitialBuilderCell(stimulusCells));
  };

  const updatePrimary = (patch: Partial<NonNullable<MatrixCellSpec['primary']>>) => {
    if (!value.primary || disabled) return;
    onChange({ ...value, primary: { ...value.primary, ...patch } });
  };

  const updateInner = (patch: Partial<NonNullable<MatrixCellSpec['inner']>>) => {
    if (!value.inner || disabled) return;
    onChange({ ...value, inner: { ...value.inner, ...patch } });
  };

  const updateSatellite = (patch: Partial<NonNullable<MatrixCellSpec['satellite']>>) => {
    if (!value.satellite || disabled) return;
    onChange({ ...value, satellite: { ...value.satellite, ...patch } });
  };

  const updateFrame = (patch: Partial<NonNullable<MatrixCellSpec['frame']>>) => {
    if (!value.frame || disabled) return;
    onChange({ ...value, frame: { ...value.frame, ...patch } });
  };

  const togglePip = (idx: number) => {
    if (!value.pipGrid || disabled) return;
    const nextCells = [...value.pipGrid.cells];
    nextCells[idx] = !nextCells[idx];
    onChange({ ...value, pipGrid: { ...value.pipGrid, cells: nextCells } });
  };

  const toggleSpoke = (pos: number) => {
    if (!value.radial || disabled || pos < 0) return;
    const nextSpokes = [...value.radial.spokes];
    nextSpokes[pos] = !nextSpokes[pos];
    onChange({ ...value, radial: { ...value.radial, spokes: nextSpokes } });
  };

  // Detect whether rotation/size/count vary across stimulus cells so we highlight relevant controls
  const sizesVary =
    value.primary && new Set(stimulusCells.map((c) => c.primary?.size)).size > 1;
  const countsVary =
    value.primary && new Set(stimulusCells.map((c) => c.primary?.count)).size > 1;
  const rotationsVary =
    value.primary && new Set(stimulusCells.map((c) => c.primary?.rotation)).size > 1;
  const innerFillsVary =
    value.inner && new Set(stimulusCells.map((c) => c.inner?.fill)).size > 1;
  const satShapesVary =
    value.satellite && new Set(stimulusCells.map((c) => c.satellite?.shape)).size > 1;
  const satFillsVary =
    value.satellite && new Set(stimulusCells.map((c) => c.satellite?.filled)).size > 1;
  const frameDashVaries =
    value.frame && new Set(stimulusCells.map((c) => c.frame?.dashed)).size > 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500">
          Construct the missing figure using the active layer controls (live preview in ?)
        </p>
        {!disabled && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLeft}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-md transition-colors"
            >
              Copy Left Cell
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 px-2 py-1 rounded-md transition-colors"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* 3x3 Pip Grid Interactive Pad */}
        {value.pipGrid && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">3×3 Lattice Nodes</span>
              <span className="text-[11px] font-mono text-slate-500">
                {`${value.pipGrid.cells.filter(Boolean).length} active`}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 max-w-[168px] mx-auto">
              {value.pipGrid.cells.map((active, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  aria-label={`Lattice cell ${idx + 1}`}
                  onClick={() => togglePip(idx)}
                  className={`aspect-square rounded-md border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    active
                      ? 'bg-blue-700 border-blue-700 text-white'
                      : 'bg-white border-slate-200 hover:border-blue-400 text-slate-300'
                  }`}
                >
                  <span
                    className={`w-3 h-3 ${
                      value.pipGrid?.pipStyle === 'dot' ? 'rounded-full' : 'rounded-[2px]'
                    } ${active ? 'bg-white' : 'bg-slate-200'}`}
                  />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Radial Spokes Interactive 8-Direction Pad */}
        {value.radial && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Radial Spokes</span>
              <span className="text-[11px] font-mono text-slate-500">
                {`${value.radial.spokes.filter(Boolean).length} / 8 active`}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 max-w-[168px] mx-auto">
              {COMPASS_SLOTS.map((slot) => {
                if (slot.pos === -1) {
                  return (
                    <div
                      key="center"
                      className="aspect-square rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center"
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                    </div>
                  );
                }
                const active = value.radial!.spokes[slot.pos];
                return (
                  <button
                    key={slot.label}
                    type="button"
                    disabled={disabled}
                    aria-pressed={active}
                    aria-label={`Toggle ${slot.label} spoke`}
                    onClick={() => toggleSpoke(slot.pos)}
                    className={`aspect-square rounded-md border font-mono text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      active
                        ? 'bg-blue-700 border-blue-700 text-white'
                        : 'bg-white border-slate-200 hover:border-blue-400 text-slate-600'
                    }`}
                  >
                    {slot.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Primary Figure Controls */}
        {value.primary && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-3 md:col-span-2">
            <span className="block text-xs font-semibold text-slate-700">Primary Figure</span>

            {/* Shape Picker */}
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
              {PRIMARY_SHAPES.map((shape) => {
                const active = value.primary!.shape === shape;
                return (
                  <button
                    key={shape}
                    type="button"
                    disabled={disabled}
                    aria-pressed={active}
                    aria-label={`Shape ${shape}`}
                    onClick={() => updatePrimary({ shape })}
                    className={`h-12 rounded-md border p-1 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      active
                        ? 'bg-blue-50 border-blue-700 ring-1 ring-blue-700'
                        : 'bg-white border-slate-200 hover:border-blue-400'
                    }`}
                  >
                    <MatrixCellSvg
                      cell={{
                        primary: { shape, fill: 'solid', size: 'md', rotation: 0, count: 1 },
                      }}
                      className="w-8 h-8"
                    />
                  </button>
                );
              })}
            </div>

            {/* Shading, Count, Size, Rotation */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="space-y-1">
                <span className="block text-[11px] font-medium text-slate-500">Shading</span>
                <div className="flex gap-1">
                  {FILL_STYLES.map((f) => (
                    <button
                      key={f.value}
                      type="button"
                      disabled={disabled}
                      aria-pressed={value.primary!.fill === f.value}
                      onClick={() => updatePrimary({ fill: f.value })}
                      className={`px-2 py-1 rounded text-xs font-medium border transition-colors ${
                        value.primary!.fill === f.value
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {(countsVary || value.primary.count > 1) && (
                <div className="space-y-1">
                  <span className="block text-[11px] font-medium text-slate-500">Count</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        disabled={disabled}
                        aria-pressed={value.primary!.count === cnt}
                        onClick={() => updatePrimary({ count: cnt })}
                        className={`w-7 py-1 rounded text-xs font-mono font-semibold border transition-colors ${
                          value.primary!.count === cnt
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {sizesVary && (
                <div className="space-y-1">
                  <span className="block text-[11px] font-medium text-slate-500">Size</span>
                  <div className="flex gap-1">
                    {SCALE_SIZES.map((sz) => (
                      <button
                        key={sz.value}
                        type="button"
                        disabled={disabled}
                        aria-pressed={value.primary!.size === sz.value}
                        onClick={() => updatePrimary({ size: sz.value })}
                        className={`px-2 py-1 rounded text-xs font-medium border transition-colors ${
                          value.primary!.size === sz.value
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {sz.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(rotationsVary || value.primary.rotation !== 0) && (
                <div className="space-y-1">
                  <span className="block text-[11px] font-medium text-slate-500">Rotation</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={disabled}
                      aria-label="Rotate 45 degrees counter-clockwise"
                      onClick={() =>
                        updatePrimary({ rotation: (value.primary!.rotation + 315) % 360 })
                      }
                      className="p-1.5 rounded bg-white border border-slate-200 hover:border-slate-400 text-slate-700"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <span className="w-11 text-center font-mono text-xs font-semibold text-slate-800">
                      {`${value.primary.rotation}°`}
                    </span>
                    <button
                      type="button"
                      disabled={disabled}
                      aria-label="Rotate 45 degrees clockwise"
                      onClick={() =>
                        updatePrimary({ rotation: (value.primary!.rotation + 45) % 360 })
                      }
                      className="p-1.5 rounded bg-white border border-slate-200 hover:border-slate-400 text-slate-700"
                    >
                      <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Inner Core Controls */}
        {value.inner && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2.5">
            <span className="block text-xs font-semibold text-slate-700">Inner Core</span>
            <div className="flex flex-wrap gap-1">
              {INNER_SHAPES.map((ins) => (
                <button
                  key={ins.value}
                  type="button"
                  disabled={disabled}
                  aria-pressed={value.inner!.shape === ins.value}
                  onClick={() => updateInner({ shape: ins.value })}
                  className={`px-2 py-1 rounded text-xs font-medium border transition-colors ${
                    value.inner!.shape === ins.value
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  {ins.label}
                </button>
              ))}
            </div>
            {innerFillsVary && (
              <div className="flex gap-1">
                {(['solid', 'outline'] as const).map((fill) => (
                  <button
                    key={fill}
                    type="button"
                    disabled={disabled}
                    aria-pressed={value.inner!.fill === fill}
                    onClick={() => updateInner({ fill })}
                    className={`px-2.5 py-1 rounded text-xs font-medium border capitalize ${
                      value.inner!.fill === fill
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    {fill}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Outer Frame Controls */}
        {value.frame && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2.5">
            <span className="block text-xs font-semibold text-slate-700">Outer Frame</span>
            <div className="flex flex-wrap gap-1">
              {FRAME_SHAPES.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  disabled={disabled}
                  aria-pressed={value.frame!.shape === f.value}
                  onClick={() => updateFrame({ shape: f.value })}
                  className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                    value.frame!.shape === f.value
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            {(frameDashVaries || value.frame.dashed) && (
              <div className="flex gap-1">
                {[
                  { dashed: false, label: 'Solid' },
                  { dashed: true, label: 'Dashed' },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    disabled={disabled}
                    aria-pressed={value.frame!.dashed === opt.dashed}
                    onClick={() => updateFrame({ dashed: opt.dashed })}
                    className={`px-2.5 py-1 rounded text-xs font-medium border ${
                      value.frame!.dashed === opt.dashed
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Satellite Orbit Controls */}
        {value.satellite && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2.5">
            <span className="block text-xs font-semibold text-slate-700">
              Orbital Satellite Position
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <div className="grid grid-cols-3 gap-1 w-[126px]">
                {COMPASS_SLOTS.map((slot) => {
                  if (slot.pos === -1) {
                    return (
                      <div
                        key="center"
                        className="aspect-square rounded bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 text-xs"
                      >
                        ·
                      </div>
                    );
                  }
                  const active = value.satellite!.position === slot.pos;
                  return (
                    <button
                      key={slot.label}
                      type="button"
                      disabled={disabled}
                      aria-pressed={active}
                      aria-label={`Satellite position ${slot.label}`}
                      onClick={() => updateSatellite({ position: slot.pos })}
                      className={`aspect-square rounded border font-mono text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-blue-700 border-blue-700 text-white'
                          : 'bg-white border-slate-200 hover:border-blue-400 text-slate-600'
                      }`}
                    >
                      {slot.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                {satShapesVary && (
                  <div className="flex gap-1">
                    {(['dot', 'square', 'diamond'] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        disabled={disabled}
                        onClick={() => updateSatellite({ shape: s })}
                        className={`px-2 py-1 rounded text-xs border capitalize ${
                          value.satellite!.shape === s
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
                {satFillsVary && (
                  <div className="flex gap-1">
                    {[
                      { filled: true, label: 'Solid' },
                      { filled: false, label: 'Outline' },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        disabled={disabled}
                        onClick={() => updateSatellite({ filled: opt.filled })}
                        className={`px-2 py-1 rounded text-xs border ${
                          value.satellite!.filled === opt.filled
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
