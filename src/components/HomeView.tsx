import { useMemo, useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { generateMatrixItem } from '../engine/matrixGenerator';
import { generateSpatialItem } from '../engine/spatialGenerator';
import type { SavedSession, SpatialTaskType } from '../engine/types';
import { MatrixCellSvg } from './MatrixCellSvg';
import { SpatialOptionPlate, SpatialStimulusPlate } from './SpatialStimulusSvg';

interface HomeViewProps {
  recentSessions: SavedSession[];
  onSelectMatrix: () => void;
  onQuickStartMatrix: () => void;
  onSelectSpatial: () => void;
  onQuickStartSpatial: () => void;
  onOpenMethodology: () => void;
  onOpenHistory: () => void;
}

const SPATIAL_PREVIEW_CYCLE: { type: SpatialTaskType; label: string }[] = [
  { type: 'mental_rotation', label: 'Mental Rotation (SR)' },
  { type: 'paper_folding', label: 'Paper Folding (Vz)' },
  { type: 'cube_net', label: 'Cube Unfolding (Vz)' },
  { type: 'visual_puzzle', label: 'Form Board (CF)' },
];

export function HomeView({
  recentSessions,
  onSelectMatrix,
  onQuickStartMatrix,
  onSelectSpatial,
  onQuickStartSpatial,
  onOpenMethodology,
  onOpenHistory,
}: HomeViewProps) {
  const [matrixSeed, setMatrixSeed] = useState(50241);
  const [spatialPreviewIdx, setSpatialPreviewIdx] = useState(0);
  const [spatialSeed, setSpatialSeed] = useState(71429);

  const matrixSample = useMemo(() => generateMatrixItem(0.0, matrixSeed), [matrixSeed]);
  const activeSpatialPreview = SPATIAL_PREVIEW_CYCLE[spatialPreviewIdx];
  const spatialSample = useMemo(
    () => generateSpatialItem(0.0, spatialSeed, activeSpatialPreview.type),
    [spatialSeed, activeSpatialPreview.type]
  );

  const handleCycleSpatialPreview = () => {
    setSpatialPreviewIdx((prev) => (prev + 1) % SPATIAL_PREVIEW_CYCLE.length);
    setSpatialSeed((prev) => prev + 6151);
  };

  const matrixSessionsCount = recentSessions.filter((s) => (s.battery ?? 'matrix') === 'matrix').length;
  const spatialSessionsCount = recentSessions.filter((s) => s.battery === 'spatial').length;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Editorial Scientific Hero Header */}
      <header className="pb-6 border-b border-slate-200">
        <div className="max-w-3xl space-y-2.5">
          <p className="text-xs sm:text-sm font-medium text-slate-500">
            Procedural Psychometric Suite <span aria-hidden="true">·</span> Computerized Adaptive Testing
          </p>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
            Adaptive Cognitive Intelligence Assessments
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Choose a Cattell–Horn–Carroll (CHC) battery below. Every item is synthesized
            procedurally from formal geometric grammars and scored in real time from the{' '}
            <strong className="font-semibold text-slate-800">50th percentile (IQ 100)</strong> using
            3PL Item Response Theory.
          </p>
        </div>
      </header>

      {/* 2-Column Equal-Height Battery Selection Grid */}
      <section
        aria-label="Available Cognitive Assessments"
        className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch"
      >
        {/* CARD 1: MatriCat — Adaptive Fluid Intelligence Matrix Assessment (Gf) */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3.5">
            <div>
              <p className="text-xs font-medium text-slate-500">
                MatriCat <span aria-hidden="true">·</span> Fluid Reasoning (Gf)
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
                Adaptive Fluid Intelligence Matrix Assessment
              </h2>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              Procedurally generated 3×3 Raven-style matrices inspired by{' '}
              <strong className="font-semibold text-slate-800">matRiks</strong> and{' '}
              <strong className="font-semibold text-slate-800">SGMT</strong>, covering progression,
              distribution of three, rotation, Boolean XOR/Union logic, and Builder Mode.
            </p>

            {/* Live Miniature 3x3 Matrix Preview Surface (single-elevation, no nested card border) */}
            <div className="rounded-lg bg-slate-50 p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">Live Matrix Sample</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">b = 0.00</span>
                </span>
                <button
                  type="button"
                  onClick={() => setMatrixSeed((s) => s + 7919)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1.5 py-0.5"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  New Sample
                </button>
              </div>
              <div className="h-[178px] flex items-center justify-center">
                <div className="w-[174px] h-[174px] grid grid-cols-3 grid-rows-3 border border-slate-300 bg-slate-300 gap-px rounded overflow-hidden">
                  {matrixSample.cells.map((cell, idx) => (
                    <div
                      key={idx}
                      className={`aspect-square flex items-center justify-center p-1.5 ${
                        idx === 8 ? 'bg-blue-50/70' : 'bg-white'
                      }`}
                    >
                      {idx === 8 ? (
                        <span className="font-mono text-base font-semibold text-blue-700">?</span>
                      ) : (
                        <MatrixCellSvg cell={cell} label={`Preview matrix cell ${idx + 1}`} />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono tabular-nums">
              <span>12 Tiers</span>
              <span aria-hidden="true">·</span>
              <span>8–16 Choices or Builder</span>
              <span aria-hidden="true">·</span>
              <span>Real-Time 3PL IQ</span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onSelectMatrix}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Open MatriCat
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onQuickStartMatrix}
              className="text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 underline underline-offset-4 decoration-slate-300 hover:decoration-slate-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
            >
              Quick Start (18 Items)
            </button>
          </div>
        </article>

        {/* CARD 2: Visual-Spatial (Gv) Assessment */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3.5">
            <div>
              <p className="text-xs font-medium text-slate-500">
                SpatiaCat <span aria-hidden="true">·</span> Visual-Spatial Processing (Gv)
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
                Visual-Spatial (Gv) Assessment
              </h2>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              Four geometric spatial pipelines inspired by{' '}
              <strong className="font-semibold text-slate-800">Shepard–Metzler</strong>,{' '}
              <strong className="font-semibold text-slate-800">ICAR</strong>, and{' '}
              <strong className="font-semibold text-slate-800">VisFactor</strong>: 3D Mental
              Rotation (SR), Paper Folding (Vz), 11-Net Cube Unfolding (Vz), and Form Boards (CF).
            </p>

            {/* Live Cycling Procedural Gv Preview Surface (single-elevation, no nested card border) */}
            <div className="rounded-lg bg-slate-50 p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="text-xs text-slate-500 truncate">
                  <span className="font-semibold text-slate-700">{activeSpatialPreview.label}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">b = 0.00</span>
                </span>
                <button
                  type="button"
                  onClick={handleCycleSpatialPreview}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1.5 py-0.5"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  Cycle Task
                </button>
              </div>
              <div className="h-[178px] flex flex-col items-center justify-center gap-2.5">
                <div className="w-full flex items-center justify-center bg-white rounded-md p-1.5">
                  <SpatialStimulusPlate stimulus={spatialSample.stimulus} compact />
                </div>
                <div className="grid grid-cols-3 gap-2 w-full max-w-[240px]">
                  {[0, 1, 2].map((optIdx) => (
                    <div
                      key={optIdx}
                      className="h-12 bg-white rounded p-1 flex items-center justify-center"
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

            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono tabular-nums">
              <span>12 Tiers</span>
              <span aria-hidden="true">·</span>
              <span>4 Gv Pipelines · 6 Options</span>
              <span aria-hidden="true">·</span>
              <span>Real-Time 3PL IQ</span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onSelectSpatial}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Open Visual-Spatial (Gv)
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onQuickStartSpatial}
              className="text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 underline underline-offset-4 decoration-slate-300 hover:decoration-slate-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
            >
              Quick Start (18 Items)
            </button>
          </div>
        </article>
      </section>

      {/* Full-Width 4-Column Unified Psychometric Specification Strip */}
      <section
        aria-label="Psychometric Platform Specifications"
        className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6"
      >
        <div>
          <p className="text-xs text-slate-500">Starting Calibration</p>
          <p className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-900">50.0th</p>
          <p className="mt-0.5 text-xs text-slate-500">IQ 100 baseline (θ = 0.00)</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">CHC Factor Coverage</p>
          <p className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-900">Gf + Gv</p>
          <p className="mt-0.5 text-xs text-slate-500">Fluid Matrices &amp; Spatial Geometry</p>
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
                className="text-blue-700 hover:text-blue-800 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
              >
                {`${matrixSessionsCount} Gf · ${spatialSessionsCount} Gv — View History`}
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
