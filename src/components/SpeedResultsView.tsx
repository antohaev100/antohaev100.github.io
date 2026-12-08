import { useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import {
  computeMedian,
  formatOrdinal,
  SPEED_TASK_LABELS,
  summarizeSpeedProfile,
} from '../engine/psychometrics';
import type { AbilityEstimate, AssessmentMode, SpeedTrialRecord } from '../engine/types';
import { AdaptiveTrajectoryChart } from './AdaptiveTrajectoryChart';
import { NormalCurveChart } from './NormalCurveChart';
import { SpeedCalibrationPreview } from './SpeedStimulusPreview';

interface SpeedResultsViewProps {
  mode: AssessmentMode;
  totalPlannedItems: number;
  estimate: AbilityEstimate;
  trials: SpeedTrialRecord[];
  refreshHz: number;
  onStartNewAssessment: () => void;
  onOpenHistory: () => void;
}

export function SpeedResultsView({
  mode,
  totalPlannedItems,
  estimate,
  trials,
  refreshHz,
  onStartNewAssessment,
  onOpenHistory,
}: SpeedResultsViewProps) {
  const [selectedReviewIdx, setSelectedReviewIdx] = useState(0);

  const passedCount = trials.filter((t) => t.isCorrect).length;
  const meanAccPct =
    trials.length > 0
      ? Math.round(trials.reduce((s, t) => s + t.response.accuracyPct, 0) / trials.length)
      : 0;
  const medianLatMs = computeMedian(trials.map((t) => t.response.medianLatencyMs));

  const inspectionTrials = trials.filter((t) => t.response.inspectionThresholdMs !== undefined);
  const medianInspectionMs =
    inspectionTrials.length > 0
      ? computeMedian(inspectionTrials.map((t) => t.response.inspectionThresholdMs!))
      : null;

  const profileStats = summarizeSpeedProfile(trials);
  const trajectoryPoints = trials.map((t) => ({
    trialNumber: t.trialNumber,
    iqAfter: t.iqAfter,
    difficulty: t.item.difficulty,
    tier: t.item.tier,
    isCorrect: t.isCorrect,
  }));

  const reviewedTrial = trials[selectedReviewIdx] ?? trials[0] ?? null;
  const frameQuantumMs = (1000 / Math.max(30, refreshHz)).toFixed(1);

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header & Final Cognitive Speed IQ Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6 pb-6 border-b border-slate-100">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Cognitive Speed Psychometric Report <span aria-hidden="true">·</span>{' '}
              {mode === 'practice' ? 'Guided Practice' : 'Standard Adaptive'}{' '}
              <span aria-hidden="true">·</span>{' '}
              <span className="text-amber-700 font-semibold">Work in progress</span>
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Cognitive Speed (Gs / Gt) Summary
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {`Estimated via 3PL Expected A Posteriori scoring with high-resolution chronometry across ${trials.length} adaptive ${trials.length === 1 ? 'trial' : 'trials'}.`}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenHistory}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Session History
            </button>
            <button
              type="button"
              onClick={onStartNewAssessment}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              New Speed Assessment
            </button>
          </div>
        </div>

        {/* 4 Primary Psychometric KPIs */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <span className="block text-xs text-slate-500">Calculated Speed IQ</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl font-mono font-bold tabular-nums text-blue-700">
                {estimate.iq}
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {`CI ${estimate.iqLow}–${estimate.iqHigh}`}
              </span>
            </div>
            <span className="text-xs font-medium text-slate-700">{estimate.classification}</span>
          </div>

          <div>
            <span className="block text-xs text-slate-500">Normative Percentile</span>
            <span className="mt-1 block text-3xl sm:text-4xl font-mono font-bold tabular-nums text-slate-900">
              {formatOrdinal(estimate.percentile)}
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {`θ = ${estimate.theta >= 0 ? '+' : ''}${estimate.theta.toFixed(2)} · SE = ${estimate.se.toFixed(2)}`}
            </span>
          </div>

          <div>
            <span className="block text-xs text-slate-500">Mean Sub-Accuracy</span>
            <span className="mt-1 block text-3xl sm:text-4xl font-mono font-bold tabular-nums text-slate-900">
              {`${meanAccPct}%`}
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {`${passedCount}/${trials.length} tier benchmarks cleared`}
            </span>
          </div>

          <div>
            <span className="block text-xs text-slate-500">
              {medianInspectionMs !== null ? 'Median Lat. / Inspect t₇₅' : 'Median Response Latency'}
            </span>
            <span className="mt-1 block text-3xl sm:text-4xl font-mono font-bold tabular-nums text-slate-900">
              {`${medianLatMs} ms`}
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {medianInspectionMs !== null
                ? `t₇₅ = ${medianInspectionMs} ms · ${refreshHz} Hz`
                : `V-Sync ${refreshHz} Hz (${frameQuantumMs} ms)`}
            </span>
          </div>
        </div>
      </section>

      {/* Visual Telemetry: Normal Distribution + Adaptive Staircase */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Normative Population Curve</h2>
            <span className="font-mono text-xs text-slate-500">
              Shaded = Percentile · Band = 95% CI
            </span>
          </div>
          <NormalCurveChart
            iq={estimate.iq}
            iqLow={estimate.iqLow}
            iqHigh={estimate.iqHigh}
            percentile={estimate.percentile}
          />
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Adaptive Staircase Progression</h2>
            <span className="font-mono text-xs text-slate-500">Hover nodes to inspect trial</span>
          </div>
          <AdaptiveTrajectoryChart
            points={trajectoryPoints}
            totalPlannedItems={Math.max(totalPlannedItems, trials.length)}
            height={176}
          />
        </section>
      </div>

      {/* Gs / Gt Paradigm Breakdown */}
      {profileStats.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Processing &amp; Decision Speed Breakdown (Gs / Gt)
            </h2>
            <span className="text-xs text-slate-500">
              Symbol-Digit (Gs), Visual Matching (Gs), Inspection Time (Gt), and Choice RT (Gt)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {profileStats.map((stat) => (
              <div
                key={stat.taskType}
                className="border border-slate-200 rounded-lg p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 leading-snug">
                    {stat.label}
                  </span>
                  <span className="text-xs font-mono font-semibold text-blue-700 shrink-0">
                    {stat.subfactorCode}
                  </span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-lg font-mono font-bold tabular-nums text-slate-900">
                    {`${stat.medianMetricMs} ms`}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {`${stat.meanAccuracyPct}% acc`}
                  </span>
                </div>
                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${stat.meanAccuracyPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
                  <span>{`${stat.correct}/${stat.total} passed`}</span>
                  <span>{`Avg b=${stat.avgDifficulty >= 0 ? '+' : ''}${stat.avgDifficulty.toFixed(2)}`}</span>
                </div>
              </div>
            ))}
          </div>

          <p className="text-xs text-slate-500 pt-2 border-t border-slate-100 leading-relaxed">
            Hardware calibration note: Browser chronometry on consumer displays is quantized to the
            screen&apos;s vertical blanking interval ({refreshHz} Hz ≈ {frameQuantumMs} ms/frame)
            plus OS keyboard/USB polling latency (typically 10–30 ms). Interpret sub-50 ms{' '}
            <span className="font-mono">Gt</span> estimates accordingly.
          </p>
        </section>
      )}

      {/* Interactive Item-by-Item Chronometric Audit */}
      {reviewedTrial && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Item-by-Item Chronometric Audit
            </h2>
            <span className="text-xs text-slate-500">
              Select any trial to inspect tier speed targets, latencies, and accuracy
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Trial review selector"
            className="flex flex-wrap gap-1.5"
          >
            {trials.map((t, idx) => {
              const active = idx === selectedReviewIdx;
              return (
                <button
                  key={t.trialNumber}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedReviewIdx(idx)}
                  className={`w-9 h-9 rounded-md font-mono text-xs font-semibold tabular-nums border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : t.isCorrect
                        ? 'bg-emerald-50/70 text-emerald-800 border-emerald-200 hover:bg-emerald-100/70'
                        : 'bg-rose-50/70 text-rose-800 border-rose-200 hover:bg-rose-100/70'
                  }`}
                >
                  {t.trialNumber}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-2 border-t border-slate-100 items-start">
            <div className="md:col-span-5 rounded-lg bg-slate-50 border border-slate-200/80 p-4 flex items-center justify-center min-h-[200px]">
              <SpeedCalibrationPreview stimulus={reviewedTrial.item.stimulus} showSolution />
            </div>

            <div className="md:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono text-slate-500">
                <span
                  className={`inline-flex items-center gap-1 font-sans font-semibold ${
                    reviewedTrial.isCorrect ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {reviewedTrial.isCorrect ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {reviewedTrial.isCorrect ? 'Passed Benchmark' : 'Missed Benchmark'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{`Tier ${reviewedTrial.item.tier}/11`}</span>
                <span aria-hidden="true">·</span>
                <span>{`b=${reviewedTrial.item.difficulty >= 0 ? '+' : ''}${reviewedTrial.item.difficulty.toFixed(2)}`}</span>
                <span aria-hidden="true">·</span>
                <span>{`IQ ${reviewedTrial.iqBefore} → ${reviewedTrial.iqAfter}`}</span>
                <span aria-hidden="true">·</span>
                <span>{`${(reviewedTrial.responseTimeMs / 1000).toFixed(1)}s`}</span>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {SPEED_TASK_LABELS[reviewedTrial.item.taskType].label}
                </h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  {reviewedTrial.response.detailNote}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200/80 rounded-lg p-3.5">
                <div>
                  <span className="text-slate-500 block">Tier Benchmark</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {reviewedTrial.response.expectedLabel}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Observed Result</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {reviewedTrial.response.observedLabel}
                  </span>
                </div>
              </div>

              <ul className="space-y-1 text-xs text-slate-600">
                {reviewedTrial.item.specificationSummary.map((line, i) => (
                  <li key={i} className="leading-relaxed">
                    {`${i + 1}. ${line}`}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
