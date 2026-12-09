import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, RefreshCw } from 'lucide-react';
import { generateMatrixItem } from '../engine/matrixGenerator';
import { generateQuantItem } from '../engine/quantGenerator';
import { generateSpatialItem } from '../engine/spatialGenerator';
import { generateSpeedItem } from '../engine/speedGenerator';
import { generateWmItem } from '../engine/wmGenerator';
import type {
  QuantTaskType,
  SavedSession,
  SpatialTaskType,
  SpeedTaskType,
  WmTaskType,
} from '../engine/types';
import { MatrixCellSvg } from './MatrixCellSvg';
import type { QuizTopic } from './PredictorsQuizView';
import { QuantCalibrationPreview } from './QuantStimulusView';
import { SpatialOptionPlate, SpatialStimulusPlate } from './SpatialStimulusSvg';
import { SpeedCalibrationPreview } from './SpeedStimulusPreview';
import { WmCalibrationPreview } from './WmStimulusPreview';

interface HomeViewProps {
  recentSessions: SavedSession[];
  onSelectMatrix: () => void;
  onQuickStartMatrix: () => void;
  onSelectSpatial: () => void;
  onQuickStartSpatial: () => void;
  onSelectWm: () => void;
  onQuickStartWm: () => void;
  onSelectSpeed: () => void;
  onQuickStartSpeed: () => void;
  onSelectQuant: () => void;
  onQuickStartQuant: () => void;
  onOpenQuiz: (topic?: QuizTopic) => void;
  onOpenMethodology: () => void;
  onOpenHistory: () => void;
}

const SPATIAL_PREVIEW_CYCLE: { type: SpatialTaskType; label: string }[] = [
  { type: 'mental_rotation', label: 'Mental Rotation (SR)' },
  { type: 'paper_folding', label: 'Paper Folding (Vz)' },
  { type: 'cube_net', label: 'Cube Unfolding (Vz)' },
];

const WM_PREVIEW_CYCLE: { type: WmTaskType; label: string }[] = [
  { type: 'operation_span', label: 'Operation Span (CS)' },
  { type: 'symmetry_span', label: 'Symmetry Span (CS)' },
  { type: 'n_back', label: 'N-Back Lures (CU)' },
  { type: 'memory_updating', label: 'Memory Updating (CU)' },
  { type: 'spatial_span', label: 'Corsi Span (SS)' },
];

const SPEED_PREVIEW_CYCLE: { type: SpeedTaskType; label: string }[] = [
  { type: 'symbol_digit', label: 'Symbol-Digit (Gs)' },
  { type: 'visual_matching', label: 'Visual Matching (Gs)' },
  { type: 'inspection_time', label: 'Inspection Time (Gt)' },
  { type: 'choice_rt', label: 'Choice RT (Gt)' },
];

const QUANT_PREVIEW_CYCLE: { type: QuantTaskType; label: string }[] = [
  { type: 'figure_weights', label: 'Figure Weights (RQ)' },
  { type: 'number_series', label: 'Number Series (RG)' },
  { type: 'algebra_word', label: 'AGen Algebra (RQ)' },
];

export function HomeView({
  recentSessions,
  onSelectMatrix,
  onQuickStartMatrix,
  onSelectSpatial,
  onQuickStartSpatial,
  onSelectWm,
  onQuickStartWm,
  onSelectSpeed,
  onQuickStartSpeed,
  onSelectQuant,
  onQuickStartQuant,
  onOpenQuiz,
  onOpenMethodology,
  onOpenHistory,
}: HomeViewProps) {
  const [matrixSeed, setMatrixSeed] = useState(50241);
  const [spatialPreviewIdx, setSpatialPreviewIdx] = useState(0);
  const [spatialSeed, setSpatialSeed] = useState(71429);
  const [wmPreviewIdx, setWmPreviewIdx] = useState(0);
  const [wmSeed, setWmSeed] = useState(41893);
  const [speedPreviewIdx, setSpeedPreviewIdx] = useState(0);
  const [speedSeed, setSpeedSeed] = useState(64917);
  const [quantPreviewIdx, setQuantPreviewIdx] = useState(0);
  const [quantSeed, setQuantSeed] = useState(88319);

  const matrixSample = useMemo(() => generateMatrixItem(0.0, matrixSeed), [matrixSeed]);
  const activeSpatialPreview = SPATIAL_PREVIEW_CYCLE[spatialPreviewIdx];
  const spatialSample = useMemo(
    () => generateSpatialItem(0.0, spatialSeed, activeSpatialPreview.type),
    [spatialSeed, activeSpatialPreview.type]
  );
  const activeWmPreview = WM_PREVIEW_CYCLE[wmPreviewIdx];
  const wmSample = useMemo(
    () => generateWmItem(0.0, wmSeed, activeWmPreview.type),
    [wmSeed, activeWmPreview.type]
  );
  const activeSpeedPreview = SPEED_PREVIEW_CYCLE[speedPreviewIdx];
  const speedSample = useMemo(
    () => generateSpeedItem(0.0, speedSeed, activeSpeedPreview.type),
    [speedSeed, activeSpeedPreview.type]
  );
  const activeQuantPreview = QUANT_PREVIEW_CYCLE[quantPreviewIdx];
  const quantSample = useMemo(
    () => generateQuantItem(0.0, quantSeed, activeQuantPreview.type),
    [quantSeed, activeQuantPreview.type]
  );

  const handleCycleSpatialPreview = () => {
    setSpatialPreviewIdx((prev) => (prev + 1) % SPATIAL_PREVIEW_CYCLE.length);
    setSpatialSeed((prev) => prev + 6151);
  };

  const handleCycleWmPreview = () => {
    setWmPreviewIdx((prev) => (prev + 1) % WM_PREVIEW_CYCLE.length);
    setWmSeed((prev) => prev + 5237);
  };

  const handleCycleSpeedPreview = () => {
    setSpeedPreviewIdx((prev) => (prev + 1) % SPEED_PREVIEW_CYCLE.length);
    setSpeedSeed((prev) => prev + 4813);
  };

  const handleCycleQuantPreview = () => {
    setQuantPreviewIdx((prev) => (prev + 1) % QUANT_PREVIEW_CYCLE.length);
    setQuantSeed((prev) => prev + 5741);
  };

  const matrixSessionsCount = recentSessions.filter((s) => (s.battery ?? 'matrix') === 'matrix').length;
  const spatialSessionsCount = recentSessions.filter((s) => s.battery === 'spatial').length;
  const wmSessionsCount = recentSessions.filter((s) => s.battery === 'wm').length;
  const speedSessionsCount = recentSessions.filter((s) => s.battery === 'speed').length;
  const quantSessionsCount = recentSessions.filter((s) => s.battery === 'quant').length;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-7">
      {/* Editorial Scientific Hero Header */}
      <header className="pb-5 border-b border-slate-200">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs sm:text-sm font-medium text-slate-500">
            Procedural Psychometric Suite <span aria-hidden="true">·</span> Computerized Adaptive Testing
          </p>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
            Adaptive Cognitive Intelligence Assessments
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Choose a Cattell–Horn–Carroll (CHC) battery below. Every item is synthesized
            procedurally from formal mathematical grammars and scored in real time from the{' '}
            <strong className="font-semibold text-slate-800">50th percentile (IQ 100)</strong> using
            3PL Item Response Theory.
          </p>
        </div>
      </header>

      {/* Educational Quiz Banner (just before the assessments) */}
      <section
        aria-label="Educational IQ Quizzes"
        className="mt-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0 mt-0.5">
            <BookOpen className="w-4 h-4 text-blue-700" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-medium text-blue-700">
              Interactive Educational Quizzes <span aria-hidden="true">·</span> 43 Questions Total
            </p>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              What Is IQ, What Predicts It, What It Predicts—and Its Limits
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              Explore clinical IQ measurements &amp; CHC g-loadings, twin heritability, life
              outcomes, and the non-cognitive traits IQ does not predict.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenQuiz('measurements')}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Measurements of IQ
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onOpenQuiz('predictors')}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Predictors of IQ
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onOpenQuiz('predictions')}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Outcomes Predicted
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onOpenQuiz('non_predictions')}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            What IQ Doesn&apos;t Predict
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Composed 2-over-3 CHC Battery Selection Grid */}
      <section
        aria-label="Available Cognitive Assessments"
        className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-5 items-stretch"
      >
        {/* CARD 1: MatriCat — Fluid Intelligence (Gf) */}
        <article className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <p className="text-xs font-medium text-slate-500">
                MatriCat <span aria-hidden="true">·</span> Fluid Reasoning (Gf)
              </p>
              <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900 leading-snug">
                Fluid Intelligence Matrix Assessment
              </h2>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              3×3 Raven-style matrices inspired by{' '}
              <strong className="font-semibold text-slate-800">matRiks</strong> &amp;{' '}
              <strong className="font-semibold text-slate-800">SGMT</strong>, covering progression,
              distribution of three, Boolean XOR/Union logic, and Builder Mode.
            </p>

            {/* Live Miniature 3x3 Matrix Preview Surface */}
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] text-slate-500 truncate">
                  <span className="font-semibold text-slate-700">Live Matrix</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">b=0.00</span>
                </span>
                <button
                  type="button"
                  onClick={() => setMatrixSeed((s) => s + 7919)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1 py-0.5"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  New
                </button>
              </div>
              <div className="h-[164px] flex items-center justify-center">
                <div className="w-[160px] h-[160px] grid grid-cols-3 grid-rows-3 border border-slate-300 bg-slate-300 gap-px rounded overflow-hidden">
                  {matrixSample.cells.map((cell, idx) => (
                    <div
                      key={idx}
                      className={`aspect-square flex items-center justify-center p-1 ${
                        idx === 8 ? 'bg-blue-50/70' : 'bg-white'
                      }`}
                    >
                      {idx === 8 ? (
                        <span className="font-mono text-sm font-semibold text-blue-700">?</span>
                      ) : (
                        <MatrixCellSvg cell={cell} label={`Preview matrix cell ${idx + 1}`} />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono tabular-nums">
              <span>12 Tiers</span>
              <span aria-hidden="true">·</span>
              <span>8–16 Choices / Builder</span>
              <span aria-hidden="true">·</span>
              <span>3PL IQ</span>
            </div>
          </div>

          <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onSelectMatrix}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Open MatriCat
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onQuickStartMatrix}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-4 decoration-slate-300 hover:decoration-slate-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
            >
              Quick Start
            </button>
          </div>
        </article>

        {/* CARD 2: SpatiaCat — Visual-Spatial Processing (Gv) */}
        <article className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <p className="text-xs font-medium text-slate-500">
                SpatiaCat <span aria-hidden="true">·</span> Visual-Spatial (Gv){' '}
                <span aria-hidden="true">·</span>{' '}
                <span className="text-amber-700 font-semibold whitespace-nowrap">Work in progress</span>
              </p>
              <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900 leading-snug">
                Visual-Spatial (Gv) Assessment
              </h2>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Inspired by <strong className="font-semibold text-slate-800">Shepard–Metzler</strong>,{' '}
              <strong className="font-semibold text-slate-800">ICAR</strong> &amp;{' '}
              <strong className="font-semibold text-slate-800">VisFactor</strong>: 3D Mental
              Rotation (SR), Paper Folding (Vz), 11-Net Cube Unfolding, and Form Boards.
            </p>

            {/* Live Cycling Procedural Gv Preview Surface */}
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] text-slate-500 truncate">
                  <span className="font-semibold text-slate-700">{activeSpatialPreview.label}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">b=0.00</span>
                </span>
                <button
                  type="button"
                  onClick={handleCycleSpatialPreview}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1 py-0.5"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  Cycle
                </button>
              </div>
              <div className="h-[164px] flex flex-col items-center justify-center gap-2">
                <div className="w-full flex items-center justify-center bg-white rounded-md p-1">
                  <SpatialStimulusPlate stimulus={spatialSample.stimulus} compact />
                </div>
                <div className="grid grid-cols-3 gap-1.5 w-full max-w-[216px]">
                  {[0, 1, 2].map((optIdx) => (
                    <div
                      key={optIdx}
                      className="h-11 bg-white rounded p-1 flex items-center justify-center"
                    >
                      <SpatialOptionPlate
                        stimulus={spatialSample.stimulus}
                        optionIndex={optIdx}
                        className="w-full h-full"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono tabular-nums">
              <span>12 Tiers</span>
              <span aria-hidden="true">·</span>
              <span>4 Gv Tasks · 6 Options</span>
              <span aria-hidden="true">·</span>
              <span>3PL IQ</span>
            </div>
          </div>

          <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onSelectSpatial}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Open Spatial (Gv)
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onQuickStartSpatial}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-4 decoration-slate-300 hover:decoration-slate-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
            >
              Quick Start
            </button>
          </div>
        </article>

        {/* CARD 3: MemoCat — Working Memory Capacity (Gwm) */}
        <article className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <p className="text-xs font-medium text-slate-500">
                MemoCat <span aria-hidden="true">·</span> Working Memory (Gwm){' '}
                <span aria-hidden="true">·</span>{' '}
                <span className="text-amber-700 font-semibold whitespace-nowrap">Work in progress</span>
              </p>
              <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900 leading-snug">
                Working Memory (Gwm) Assessment
              </h2>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Inspired by <strong className="font-semibold text-slate-800">EngleLab</strong> &amp;{' '}
              <strong className="font-semibold text-slate-800">OpenWMB</strong>: Complex Spans
              (OSpan, SymSpan), N-Back with N±1 lures, Memory Updating, and Corsi Span.
            </p>

            {/* Live Cycling Procedural Gwm Preview Surface */}
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] text-slate-500 truncate">
                  <span className="font-semibold text-slate-700">{activeWmPreview.label}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">b=0.00</span>
                </span>
                <button
                  type="button"
                  onClick={handleCycleWmPreview}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1 py-0.5"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  Cycle
                </button>
              </div>
              <div className="h-[164px] flex items-center justify-center">
                <WmCalibrationPreview stimulus={wmSample.stimulus} compact />
              </div>
            </div>

            <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono tabular-nums">
              <span>12 Tiers</span>
              <span aria-hidden="true">·</span>
              <span>5 Paradigms · PCU / AU</span>
              <span aria-hidden="true">·</span>
              <span>3PL IQ</span>
            </div>
          </div>

          <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onSelectWm}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Open Memory (Gwm)
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onQuickStartWm}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-4 decoration-slate-300 hover:decoration-slate-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
            >
              Quick Start
            </button>
          </div>
        </article>

        {/* CARD 4: ChronoCat — Cognitive Speed (Gs / Gt) */}
        <article className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <p className="text-xs font-medium text-slate-500">
                ChronoCat <span aria-hidden="true">·</span> Speed (Gs/Gt){' '}
                <span aria-hidden="true">·</span>{' '}
                <span className="text-amber-700 font-semibold whitespace-nowrap">Work in progress</span>
              </p>
              <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900 leading-snug">
                Cognitive Speed (Gs / Gt) Assessment
              </h2>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Inspired by <strong className="font-semibold text-slate-800">PEBL</strong>,{' '}
              <strong className="font-semibold text-slate-800">PsyToolkit</strong> &amp;{' '}
              <strong className="font-semibold text-slate-800">NIH Toolbox</strong>: Symbol-Digit
              Coding (Gs), Landolt Visual Matching, Backward-Masked Inspection Time (Gt), and Hick
              Choice RT.
            </p>

            {/* Live Cycling Procedural Gs/Gt Preview Surface */}
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] text-slate-500 truncate">
                  <span className="font-semibold text-slate-700">{activeSpeedPreview.label}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">b=0.00</span>
                </span>
                <button
                  type="button"
                  onClick={handleCycleSpeedPreview}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1 py-0.5"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  Cycle
                </button>
              </div>
              <div className="h-[164px] flex items-center justify-center">
                <SpeedCalibrationPreview stimulus={speedSample.stimulus} compact />
              </div>
            </div>

            <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono tabular-nums">
              <span>12 Tiers</span>
              <span aria-hidden="true">·</span>
              <span>4 Gs/Gt Tasks · V-Sync</span>
              <span aria-hidden="true">·</span>
              <span>3PL IQ</span>
            </div>
          </div>

          <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onSelectSpeed}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Open Speed (Gs/Gt)
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onQuickStartSpeed}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-4 decoration-slate-300 hover:decoration-slate-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
            >
              Quick Start
            </button>
          </div>
        </article>

        {/* CARD 5: QuantiCat — Quantitative Reasoning (Gq) */}
        <article className="md:col-span-2 lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <p className="text-xs font-medium text-slate-500">
                QuantiCat <span aria-hidden="true">·</span> Quantitative (Gq){' '}
                <span aria-hidden="true">·</span>{' '}
                <span className="text-amber-700 font-semibold whitespace-nowrap">Work in progress</span>
              </p>
              <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900 leading-snug">
                Quantitative Reasoning (Gq) Assessment
              </h2>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Inspired by <strong className="font-semibold text-slate-800">AGen</strong>,{' '}
              <strong className="font-semibold text-slate-800">ICAR</strong> &amp;{' '}
              <strong className="font-semibold text-slate-800">ETS CDS</strong>: Number Series,
              WAIS-style Figure Weights balance scales, and integer-Diophantine algebra problems.
            </p>

            {/* Live Cycling Procedural Gq Preview Surface */}
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] text-slate-500 truncate">
                  <span className="font-semibold text-slate-700">{activeQuantPreview.label}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">b=0.00</span>
                </span>
                <button
                  type="button"
                  onClick={handleCycleQuantPreview}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1 py-0.5"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  Cycle
                </button>
              </div>
              <div className="h-[164px] flex items-center justify-center">
                <QuantCalibrationPreview
                  stimulus={quantSample.stimulus}
                  correctIndex={quantSample.correctIndex}
                />
              </div>
            </div>

            <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono tabular-nums">
              <span>12 Tiers</span>
              <span aria-hidden="true">·</span>
              <span>3 Gq AIG Pipelines</span>
              <span aria-hidden="true">·</span>
              <span>3PL IQ</span>
            </div>
          </div>

          <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onSelectQuant}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Open Quant (Gq)
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onQuickStartQuant}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-4 decoration-slate-300 hover:decoration-slate-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
            >
              Quick Start
            </button>
          </div>
        </article>
      </section>

      {/* Full-Width 4-Column Unified Psychometric Specification Strip */}
      <section
        aria-label="Psychometric Platform Specifications"
        className="mt-7 pt-5 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6"
      >
        <div>
          <p className="text-xs text-slate-500">Starting Calibration</p>
          <p className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-900">50.0th</p>
          <p className="mt-0.5 text-xs text-slate-500">IQ 100 baseline (θ = 0.00)</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">CHC Factor Coverage</p>
          <p className="mt-1 text-lg sm:text-xl font-mono font-bold tabular-nums text-slate-900">
            Gf · Gv · Gwm · Gs/Gt · Gq
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Fluid, Spatial, Memory, Speed &amp; Quant</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Real-Time Scoring</p>
          <p className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-900">3PL EAP</p>
          <p className="mt-0.5 text-xs text-slate-500">Live IQ, 95% CI &amp; trajectory</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Recorded Sessions</p>
          <p className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-900">
            {recentSessions.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {recentSessions.length > 0 ? (
              <button
                type="button"
                onClick={onOpenHistory}
                className="text-blue-700 hover:text-blue-800 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded text-left"
              >
                {`${matrixSessionsCount} Gf · ${spatialSessionsCount} Gv · ${wmSessionsCount} Gwm · ${speedSessionsCount} Gs · ${quantSessionsCount} Gq`}
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenMethodology}
                className="text-blue-700 hover:text-blue-800 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
              >
                Read Psychometric Methodology
              </button>
            )}
          </p>
        </div>
      </section>
    </main>
  );
}
