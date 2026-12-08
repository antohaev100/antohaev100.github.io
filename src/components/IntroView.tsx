import { useState } from 'react';
import { ArrowLeft, ArrowRight, RefreshCw } from 'lucide-react';
import { generateMatrixItem } from '../engine/matrixGenerator';
import { iqToTheta, thetaToPercentile } from '../engine/psychometrics';
import type {
  AssessmentLength,
  AssessmentMode,
  MatrixItem,
  ResponseFormat,
} from '../engine/types';
import { MatrixCellSvg } from './MatrixCellSvg';

interface IntroViewProps {
  selectedLength: AssessmentLength;
  selectedMode: AssessmentMode;
  responseFormat: ResponseFormat;
  hideTelemetry: boolean;
  startingIq: number;
  targetSeIq: number;
  onChangeLength: (len: AssessmentLength) => void;
  onChangeMode: (mode: AssessmentMode) => void;
  onChangeResponseFormat: (fmt: ResponseFormat) => void;
  onChangeHideTelemetry: (hide: boolean) => void;
  onChangeStartingIq: (iq: number) => void;
  onChangeTargetSeIq: (seIq: number) => void;
  onStart: () => void;
  onOpenMethodology: () => void;
  onBackHome?: () => void;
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
    detail: 'Blind test protocol with full rule review upon completion',
  },
  {
    value: 'practice',
    label: 'Guided Practice',
    detail: 'Reveals underlying procedural rules after every response',
  },
];

const RESPONSE_FORMAT_OPTIONS: { value: ResponseFormat; label: string; detail: string }[] = [
  {
    value: 'choices',
    label: 'Answer Alternatives',
    detail: '8–16 multiple-choice options with manual strikeout',
  },
  {
    value: 'builder',
    label: 'Builder Mode',
    detail: 'Construct the missing cell directly with an interactive toolbox',
  },
];

export function IntroView({
  selectedLength,
  selectedMode,
  responseFormat,
  hideTelemetry,
  startingIq,
  targetSeIq,
  onChangeLength,
  onChangeMode,
  onChangeResponseFormat,
  onChangeHideTelemetry,
  onChangeStartingIq,
  onChangeTargetSeIq,
  onStart,
  onOpenMethodology,
  onBackHome,
}: IntroViewProps) {
  const [sampleSeed, setSampleSeed] = useState(50241);
  const [showSampleAnswer, setShowSampleAnswer] = useState(false);
  const [iqInputValue, setIqInputValue] = useState(String(startingIq));

  const clampIq = (val: number) => Math.max(55, Math.min(160, Math.round(val)));
  const startingPercentile = thetaToPercentile(iqToTheta(startingIq));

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

  const sampleItem: MatrixItem = generateMatrixItem(0.0, sampleSeed);

  const handleCycleSample = () => {
    setSampleSeed((prev) => prev + 7919);
    setShowSampleAnswer(false);
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {onBackHome && (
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
      )}
      {/* 2-Column Hero Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        {/* Left Briefing & Configuration */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <p className="text-xs sm:text-sm font-medium text-slate-500">
              Procedural Matrix Reasoning <span aria-hidden="true">·</span> Computerized Adaptive Testing
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
              Adaptive Fluid Intelligence Matrix Assessment
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
              Every 3×3 Raven-style matrix is generated procedurally from composable visuospatial rules
              inspired by <strong className="font-semibold text-slate-800">matRiks</strong> and the{' '}
              <strong className="font-semibold text-slate-800">Sandia Generated Matrix Test (SGMT)</strong>.
              Each examinee begins at the <strong className="font-semibold text-slate-800">50th percentile (IQ 100)</strong> by
              default—or a custom starting IQ—with real-time Item Response Theory dynamically adjusting
              difficulty and updating your score after every response.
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
                  <span>Hide live IQ, Tier, and rule count during test (Blind Telemetry)</span>
                </label>
              )}
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                Response Format
              </span>
              <div
                role="group"
                aria-label="Response Format"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg border border-slate-200/80"
              >
                {RESPONSE_FORMAT_OPTIONS.map((opt) => {
                  const active = responseFormat === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChangeResponseFormat(opt.value)}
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
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="starting-iq-input" className="block text-xs font-semibold text-slate-700">
                  Starting IQ Estimate
                </label>
                <span className="text-xs font-mono text-slate-500">
                  {startingPercentile.toFixed(1)}th percentile
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="starting-iq-input"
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
                Begin Adaptive Assessment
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

        {/* Right Column: Live Procedural Calibration Plate */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="text-xs text-slate-500">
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
              New Matrix
            </button>
          </div>

          {/* 3x3 Live SVG Matrix */}
          <div className="my-4 w-full max-w-[330px] mx-auto grid grid-cols-3 grid-rows-3 border border-slate-300 bg-slate-300 gap-px rounded-md overflow-hidden">
            {sampleItem.cells.map((cell, idx) => {
              const isTarget = idx === 8;
              return (
                <div
                  key={idx}
                  className={`aspect-square min-w-0 min-h-0 flex items-center justify-center p-2 ${
                    isTarget ? 'bg-blue-50/60' : 'bg-white'
                  }`}
                >
                  {isTarget && !showSampleAnswer ? (
                    <span className="font-mono text-2xl font-semibold text-blue-700">?</span>
                  ) : (
                    <MatrixCellSvg
                      cell={cell}
                      label={isTarget ? 'Target matrix solution' : `Sample matrix cell ${idx + 1}`}
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">
                {`${sampleItem.ruleCount} active rules · 8 generated choices`}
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
                {sampleItem.ruleSummary.map((rule, i) => (
                  <li key={i} className="leading-relaxed">
                    {`${i + 1}. ${rule}`}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Full-Width 4-Column Psychometric Specification Strip */}
      <section
        aria-label="Assessment Specifications"
        className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6"
      >
        <div>
          <p className="text-xs text-slate-500">Starting Calibration</p>
          <p className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-900">50.0th</p>
          <p className="mt-0.5 text-xs text-slate-500">IQ 100 baseline (θ = 0.00)</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Procedural Tiers</p>
          <p className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-900">1 – 10</p>
          <p className="mt-0.5 text-xs text-slate-500">Difficulty span b = −2.0 to +2.4</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Response Alternatives</p>
          <p className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-900">8</p>
          <p className="mt-0.5 text-xs text-slate-500">1 target + 7 structured lures</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Adaptive Scoring Model</p>
          <p className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-900">3PL EAP</p>
          <p className="mt-0.5 text-xs text-slate-500">Bayesian real-time IQ &amp; 95% CI</p>
        </div>
      </section>
    </main>
  );
}
