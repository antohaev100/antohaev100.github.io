import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, RefreshCw } from 'lucide-react';
import { iqToTheta, thetaToPercentile } from '../engine/psychometrics';
import { generateSpatialItem } from '../engine/spatialGenerator';
import type {
  AssessmentLength,
  AssessmentMode,
  SpatialTaskFilter,
  SpatialTaskType,
} from '../engine/types';
import { SpatialOptionPlate, SpatialStimulusPlate } from './SpatialStimulusSvg';

interface SpatialIntroViewProps {
  selectedLength: AssessmentLength;
  selectedMode: AssessmentMode;
  selectedTaskFilter: SpatialTaskFilter;
  hideTelemetry: boolean;
  startingIq: number;
  targetSeIq: number;
  onChangeLength: (len: AssessmentLength) => void;
  onChangeMode: (mode: AssessmentMode) => void;
  onChangeTaskFilter: (filter: SpatialTaskFilter) => void;
  onChangeHideTelemetry: (hide: boolean) => void;
  onChangeStartingIq: (iq: number) => void;
  onChangeTargetSeIq: (seIq: number) => void;
  onStart: () => void;
  onOpenMethodology: () => void;
  onBackHome: () => void;
}

const STARTING_IQ_PRESETS = [75, 100, 115, 130, 145];

const LENGTH_OPTIONS: { value: AssessmentLength; label: string; detail: string }[] = [
  { value: 12, label: '12 Items', detail: 'Rapid (~5 min)' },
  { value: 18, label: '18 Items', detail: 'Standard (~8 min)' },
  { value: 24, label: '24 Items', detail: 'Extended (~12 min)' },
  { value: 'confidence', label: 'Target SE', detail: 'Auto-stop on precision' },
  { value: 'unlimited', label: 'Unlimited', detail: 'Stop anytime' },
];

const TARGET_SE_OPTIONS: { value: number; label: string; detail: string }[] = [
  { value: 6, label: '±6 IQ', detail: 'Fast (~6–10 items)' },
  { value: 4, label: '±4 IQ', detail: 'Balanced (~12–18)' },
  { value: 3, label: '±3 IQ', detail: 'High (~20–30)' },
];

const MODE_OPTIONS: { value: AssessmentMode; label: string; detail: string }[] = [
  {
    value: 'standard',
    label: 'Standard Adaptive',
    detail: 'Blind test protocol with geometric audit upon completion',
  },
  {
    value: 'practice',
    label: 'Guided Practice',
    detail: 'Reveals transformations and exact solution after every item',
  },
];

const TASK_FILTER_OPTIONS: { value: SpatialTaskFilter; label: string; code: string }[] = [
  { value: 'all', label: 'All Gv Tasks', code: 'Balanced' },
  { value: 'mental_rotation', label: 'Mental Rotation', code: 'SR' },
  { value: 'paper_folding', label: 'Paper Folding', code: 'Vz' },
  { value: 'cube_net', label: 'Cube Nets', code: 'Vz' },
  { value: 'visual_puzzle', label: 'Visual Puzzles', code: 'CF / SS' },
];

const SAMPLE_TYPES: SpatialTaskType[] = [
  'mental_rotation',
  'paper_folding',
  'cube_net',
  'visual_puzzle',
];

export function SpatialIntroView({
  selectedLength,
  selectedMode,
  selectedTaskFilter,
  hideTelemetry,
  startingIq,
  targetSeIq,
  onChangeLength,
  onChangeMode,
  onChangeTaskFilter,
  onChangeHideTelemetry,
  onChangeStartingIq,
  onChangeTargetSeIq,
  onStart,
  onOpenMethodology,
  onBackHome,
}: SpatialIntroViewProps) {
  const [sampleSeed, setSampleSeed] = useState(84217);
  const [sampleTypeIdx, setSampleTypeIdx] = useState(0);
  const [showSampleAnswer, setShowSampleAnswer] = useState(false);
  const [iqInputValue, setIqInputValue] = useState(String(startingIq));

  const clampIq = (val: number) => Math.max(55, Math.min(160, Math.round(val)));
  const startingPercentile = thetaToPercentile(iqToTheta(startingIq));

  const activeSampleType: SpatialTaskType =
    selectedTaskFilter === 'all' ? SAMPLE_TYPES[sampleTypeIdx] : selectedTaskFilter;

  const sampleItem = useMemo(
    () => generateSpatialItem(0.0, sampleSeed, activeSampleType),
    [sampleSeed, activeSampleType]
  );

  const handlePresetIq = (iq: number) => {
    setIqInputValue(String(iq));
    onChangeStartingIq(iq);
  };

  const handleIqInputChange = (raw: string) => {
    setIqInputValue(raw);
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 55 && parsed <= 160) {
      onChangeStartingIq(Math.round(parsed));
    }
  };

  const handleIqInputBlur = () => {
    const parsed = Number(iqInputValue);
    const next = Number.isFinite(parsed) && iqInputValue.trim() !== '' ? clampIq(parsed) : 100;
    setIqInputValue(String(next));
    onChangeStartingIq(next);
  };

  const handleCycleSample = () => {
    setSampleSeed((prev) => prev + 7919);
    if (selectedTaskFilter === 'all') {
      setSampleTypeIdx((prev) => (prev + 1) % SAMPLE_TYPES.length);
    }
    setShowSampleAnswer(false);
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="mb-5">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          All Assessments
        </button>
      </div>

      {/* 2-Column Hero Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        {/* Left Briefing & Configuration */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <p className="text-xs sm:text-sm font-medium text-slate-500">
              Visual-Spatial Processing (Gv) <span aria-hidden="true">·</span> Computerized Adaptive Testing{' '}
              <span aria-hidden="true">·</span>{' '}
              <span className="text-amber-700 font-semibold">Work in progress</span>
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
              Adaptive Visual-Spatial (Gv) Assessment
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
              Every spatial item is generated from formal geometric transformations—3D{' '}
              <strong className="font-semibold text-slate-800">SO(3) polycube rotations</strong>,{' '}
              <strong className="font-semibold text-slate-800">inverse affine paper folding</strong>,{' '}
              <strong className="font-semibold text-slate-800">11-net cube surface unfolding</strong>, and{' '}
              <strong className="font-semibold text-slate-800">polygon form-board dissections</strong>.
              Difficulty adapts dynamically from the 50th percentile (IQ 100) using real-time 3PL EAP scoring.
            </p>
          </div>

          {/* Interactive Configuration Controls */}
          <div className="space-y-5 pt-2 border-t border-slate-200">
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                Assessment Length
              </span>
              <div
                role="group"
                aria-label="Assessment Length"
                className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-1 bg-slate-100 rounded-lg border border-slate-200/80"
              >
                {LENGTH_OPTIONS.map((opt) => {
                  const active = selectedLength === opt.value;
                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChangeLength(opt.value)}
                      className={`px-3 py-2 rounded-md text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                          : 'text-slate-600 hover:text-slate-900 border border-transparent'
                      }`}
                    >
                      <span className="block text-sm font-semibold whitespace-nowrap">{opt.label}</span>
                      <span className="block text-xs text-slate-500 truncate">{opt.detail}</span>
                    </button>
                  );
                })}
              </div>

              {selectedLength === 'confidence' && (
                <div className="mt-2.5">
                  <span className="block text-[11px] font-medium text-slate-500 mb-1.5">
                    Target Precision (±SE in IQ points, min 6 items)
                  </span>
                  <div
                    role="group"
                    aria-label="Target Confidence Precision"
                    className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-lg border border-slate-200/80"
                  >
                    {TARGET_SE_OPTIONS.map((opt) => {
                      const active = targetSeIq === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onChangeTargetSeIq(opt.value)}
                          className={`px-3 py-1.5 rounded-md text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                            active
                              ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                              : 'text-slate-600 hover:text-slate-900 border border-transparent'
                          }`}
                        >
                          <span className="block text-xs font-mono font-semibold">{opt.label}</span>
                          <span className="block text-[11px] text-slate-500 truncate">{opt.detail}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                Spatial Task Focus (CHC Sub-Factors)
              </span>
              <div
                role="group"
                aria-label="Spatial Task Focus"
                className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200/80"
              >
                {TASK_FILTER_OPTIONS.map((opt) => {
                  const active = selectedTaskFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        onChangeTaskFilter(opt.value);
                        setShowSampleAnswer(false);
                      }}
                      className={`px-2.5 py-2 rounded-md text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                          : 'text-slate-600 hover:text-slate-900 border border-transparent'
                      }`}
                    >
                      <span className="block text-xs font-semibold truncate">{opt.label}</span>
                      <span className="block text-[11px] font-mono text-slate-500">{opt.code}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                Administration Protocol
              </span>
              <div
                role="group"
                aria-label="Administration Protocol"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg border border-slate-200/80"
              >
                {MODE_OPTIONS.map((opt) => {
                  const active = selectedMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChangeMode(opt.value)}
                      className={`px-3.5 py-2.5 rounded-md text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                          : 'text-slate-600 hover:text-slate-900 border border-transparent'
                      }`}
                    >
                      <span className="block text-sm font-semibold whitespace-nowrap">{opt.label}</span>
                      <span className="block text-xs text-slate-500 mt-0.5 leading-snug">
                        {opt.detail}
                      </span>
                    </button>
                  );
                })}
              </div>
              {selectedMode === 'standard' && (
                <label className="mt-2.5 inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={hideTelemetry}
                    onChange={(e) => onChangeHideTelemetry(e.target.checked)}
                    className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span>Hide live IQ, Tier, and sub-factor telemetry during test (Blind Telemetry)</span>
                </label>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="gv-starting-iq-input" className="block text-xs font-semibold text-slate-700">
                  Starting IQ Estimate
                </label>
                <span className="text-xs font-mono text-slate-500">
                  {startingPercentile.toFixed(1)}th percentile
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="gv-starting-iq-input"
                  type="number"
                  min={55}
                  max={160}
                  step={1}
                  value={iqInputValue}
                  onChange={(e) => handleIqInputChange(e.target.value)}
                  onBlur={handleIqInputBlur}
                  className="w-24 px-3 py-1.5 text-sm font-mono font-semibold text-slate-900 bg-white border border-slate-200 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                />
                <div role="group" aria-label="Starting IQ Presets" className="flex flex-wrap gap-1.5">
                  {STARTING_IQ_PRESETS.map((preset) => {
                    const active = startingIq === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handlePresetIq(preset)}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-mono font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                        }`}
                      >
                        {preset === 100 ? '100 (Default)' : preset}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-1">
              <button
                type="button"
                onClick={onStart}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                Begin Visual-Spatial Assessment
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onOpenMethodology}
                className="text-sm font-medium text-slate-600 hover:text-slate-900 underline underline-offset-4 decoration-slate-300 hover:decoration-slate-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
              >
                Psychometric Methodology
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Live Procedural Gv Calibration Plate */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="text-xs text-slate-500 truncate">
              <span className="font-semibold text-slate-800">Calibration Sample</span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono tabular-nums">50th pct (b = 0.00)</span>
            </div>
            <button
              type="button"
              onClick={handleCycleSample}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              New Spatial Item
            </button>
          </div>

          <div className="my-4 space-y-4">
            <p className="text-xs text-slate-600 leading-snug">{sampleItem.prompt}</p>

            {/* Primary Stimulus Plate */}
            <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-3.5 flex items-center justify-center min-h-[146px]">
              <SpatialStimulusPlate
                stimulus={sampleItem.stimulus}
                showSolutionOverlay={showSampleAnswer}
                compact
              />
            </div>

            {/* 6 Miniature Options Preview */}
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2, 3, 4, 5].map((idx) => {
                const isAnswer = showSampleAnswer && idx === sampleItem.correctIndex;
                return (
                  <div
                    key={idx}
                    className={`relative h-[74px] rounded-md border p-1.5 flex items-center justify-center transition-colors ${
                      isAnswer
                        ? 'border-emerald-600 bg-emerald-50/60 ring-2 ring-emerald-500'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1.5 font-mono text-[10px] font-semibold tabular-nums ${
                        isAnswer ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <SpatialOptionPlate
                      stimulus={sampleItem.stimulus}
                      optionIndex={idx}
                      className="w-[82%] h-[82%]"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">
                {`6 generated options · ${sampleItem.taskType.replace('_', ' ')}`}
              </span>
              <button
                type="button"
                onClick={() => setShowSampleAnswer((s) => !s)}
                className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
              >
                {showSampleAnswer ? 'Hide Solution' : 'Reveal Solution'}
              </button>
            </div>
            {showSampleAnswer && (
              <ul className="text-xs text-slate-600 space-y-1 pt-1">
                {sampleItem.transformationSummary.map((line, i) => (
                  <li key={i} className="leading-relaxed">
                    {`${i + 1}. ${line}`}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Full-Width 4-Column Psychometric Specification Strip */}
      <section
        aria-label="Visual-Spatial Assessment Specifications"
        className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6"
      >
        <div>
          <p className="text-xs text-slate-500">Starting Calibration</p>
          <p className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-900">50.0th</p>
          <p className="mt-0.5 text-xs text-slate-500">IQ 100 baseline (θ = 0.00)</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Geometric Pipelines</p>
          <p className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-900">4</p>
          <p className="mt-0.5 text-xs text-slate-500">SR · Vz Fold · Vz Cube · CF/SS</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Response Alternatives</p>
          <p className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-900">6</p>
          <p className="mt-0.5 text-xs text-slate-500">1 key + 5 chiral / metric lures</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Adaptive Scoring Model</p>
          <p className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-900">3PL EAP</p>
          <p className="mt-0.5 text-xs text-slate-500">Real-time Gv IQ &amp; 95% CI (c = 1/6)</p>
        </div>
      </section>
    </main>
  );
}
