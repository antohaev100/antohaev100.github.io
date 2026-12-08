import { useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import {
  formatOrdinal,
  summarizeWmProfile,
  WM_TASK_LABELS,
} from '../engine/psychometrics';
import type { AbilityEstimate, AssessmentMode, WmTrialRecord } from '../engine/types';
import { AdaptiveTrajectoryChart } from './AdaptiveTrajectoryChart';
import { NormalCurveChart } from './NormalCurveChart';
import { WmCalibrationPreview } from './WmStimulusPreview';

interface WmResultsViewProps {
  mode: AssessmentMode;
  totalPlannedItems: number;
  estimate: AbilityEstimate;
  trials: WmTrialRecord[];
  finalAdaptiveTimeoutMs: number;
  onStartNewAssessment: () => void;
  onOpenHistory: () => void;
}

export function WmResultsView({
  mode,
  totalPlannedItems,
  estimate,
  trials,
  finalAdaptiveTimeoutMs,
  onStartNewAssessment,
  onOpenHistory,
}: WmResultsViewProps) {
  const [selectedReviewIdx, setSelectedReviewIdx] = useState<number>(0);

  const passedCount = trials.filter((t) => t.isCorrect).length;
  const meanPcuPct =
    trials.length > 0
      ? Math.round(
          (trials.reduce((acc, t) => acc + t.response.pcuScore, 0) / trials.length) * 100
        )
      : 0;
  const auExactCount = trials.reduce((acc, t) => acc + t.response.auScore, 0);
  const totalSpeedErrors = trials.reduce((acc, t) => acc + t.response.speedErrors, 0);
  const procTrials = trials.filter((t) => t.response.processingAccuracy !== null);
  const meanProcAccPct =
    procTrials.length > 0
      ? Math.round(
          (procTrials.reduce((acc, t) => acc + (t.response.processingAccuracy ?? 0), 0) /
            procTrials.length) *
            100
        )
      : null;

  const wmProfile = summarizeWmProfile(trials);

  const trajectoryPoints = trials.map((t) => ({
    trialNumber: t.trialNumber,
    iqAfter: t.iqAfter,
    difficulty: t.item.difficulty,
    tier: t.item.tier,
    isCorrect: t.isCorrect,
  }));

  const reviewedTrial = trials[selectedReviewIdx] ?? trials[0] ?? null;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header & Final Working Memory IQ Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6 pb-6 border-b border-slate-100">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Working Memory Psychometric Report <span aria-hidden="true">·</span>{' '}
              {mode === 'practice' ? 'Guided Practice' : 'Standard Adaptive'}{' '}
              <span aria-hidden="true">·</span>{' '}
              <span className="text-amber-700 font-semibold">Work in progress</span>
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Working Memory Capacity (Gwm) Summary
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {`Estimated via 3PL Expected A Posteriori scoring with Partial-Credit Unit (PCU) and Absolute Unit (AU) diagnostics across ${trials.length} adaptive ${trials.length === 1 ? 'trial' : 'trials'}.`}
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
              New Gwm Assessment
            </button>
          </div>
        </div>

        {/* 4 Primary Psychometric KPIs */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <span className="block text-xs text-slate-500">Calculated Working Memory IQ</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                data-testid="final-iq-value"
                className="text-4xl font-mono font-bold tabular-nums text-blue-700"
              >
                {estimate.iq}
              </span>
              <span className="text-xs font-mono text-slate-500">
                {`CI ${estimate.iqLow}–${estimate.iqHigh}`}
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-slate-700">{estimate.classification}</p>
          </div>

          <div>
            <span className="block text-xs text-slate-500">Normative Percentile</span>
            <p className="mt-1 text-4xl font-mono font-bold tabular-nums text-slate-900">
              {formatOrdinal(estimate.percentile)}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {`θ = ${estimate.theta >= 0 ? '+' : ''}${estimate.theta.toFixed(2)} · SE = ${estimate.se.toFixed(2)}`}
            </p>
          </div>

          <div>
            <span className="block text-xs text-slate-500">Mean PCU Recall</span>
            <p className="mt-1 text-4xl font-mono font-bold tabular-nums text-slate-900">
              {`${meanPcuPct}%`}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {`${auExactCount}/${trials.length} exact (AU) · ${passedCount}/${trials.length} IRT pass`}
            </p>
          </div>

          <div>
            <span className="block text-xs text-slate-500">Processing &amp; Pacing</span>
            <p className="mt-1 text-4xl font-mono font-bold tabular-nums text-slate-900">
              {meanProcAccPct !== null ? `${meanProcAccPct}%` : `${(finalAdaptiveTimeoutMs / 1000).toFixed(1)}s`}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {`Timeout ${(finalAdaptiveTimeoutMs / 1000).toFixed(1)}s · ${totalSpeedErrors} speed error${totalSpeedErrors === 1 ? '' : 's'}`}
            </p>
          </div>
        </div>
      </section>

      {/* Dual Charts: Normal Distribution & Adaptive Trajectory */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">Normative Population Curve</h2>
            <span className="font-mono text-xs text-slate-400">Shaded = Percentile · Band = 95% CI</span>
          </div>
          <NormalCurveChart
            iq={estimate.iq}
            iqLow={estimate.iqLow}
            iqHigh={estimate.iqHigh}
            percentile={estimate.percentile}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">Adaptive Staircase Progression</h2>
            <span className="font-mono text-xs text-slate-400">Hover nodes to inspect trial</span>
          </div>
          <AdaptiveTrajectoryChart
            points={trajectoryPoints}
            totalPlannedItems={Math.max(trials.length, totalPlannedItems)}
            height={170}
          />
        </div>
      </section>

      {/* CHC Working Memory Sub-Factor Breakdown */}
      {wmProfile.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Working Memory Paradigm Breakdown (PCU &amp; Difficulty)
            </h2>
            <span className="text-xs text-slate-500">
              Complex Span (CS), Continuous Updating (CU), and Spatial Span (SS)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-4">
            {wmProfile.map((stat) => (
              <div key={stat.taskType} className="space-y-1.5">
                <div className="flex items-baseline justify-between text-xs sm:text-sm gap-2">
                  <span className="font-medium text-slate-800">
                    {`${stat.label} (${stat.subfactorCode})`}
                  </span>
                  <span className="font-mono tabular-nums text-slate-600 shrink-0">
                    {`PCU ${stat.meanPcuPct}% · ${stat.correct}/${stat.total} · avg b = ${
                      stat.avgDifficulty >= 0 ? '+' : ''
                    }${stat.avgDifficulty.toFixed(2)}`}
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-700 rounded-full"
                    style={{ width: `${stat.meanPcuPct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Interactive Item-by-Item Executive Audit */}
      {reviewedTrial && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Item-by-Item Executive Audit</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Inspect any working memory trial to review PCU/AU scores, lures, processing accuracy, and target states.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {`Inspecting Trial #${reviewedTrial.trialNumber} of ${trials.length}`}
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Completed working memory trials"
            className="mt-4 flex flex-wrap gap-1.5"
          >
            {trials.map((t, idx) => {
              const active = idx === selectedReviewIdx;
              return (
                <button
                  key={t.trialNumber}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Trial ${t.trialNumber}, ${t.isCorrect ? 'Passed' : 'Below threshold'}`}
                  onClick={() => setSelectedReviewIdx(idx)}
                  className={`min-w-[40px] h-9 px-2.5 rounded-md font-mono text-xs font-semibold tabular-nums inline-flex items-center justify-center gap-1 border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : t.isCorrect
                        ? 'bg-emerald-50/70 text-emerald-800 border-emerald-200 hover:border-emerald-400'
                        : 'bg-rose-50/70 text-rose-800 border-rose-200 hover:border-rose-400'
                  }`}
                >
                  {t.trialNumber}
                  {t.isCorrect ? (
                    <Check className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <X className="w-3 h-3" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5">
              <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4 flex items-center justify-center min-h-[190px]">
                <WmCalibrationPreview stimulus={reviewedTrial.item.stimulus} showSolution />
              </div>
              <p className="mt-2 text-center text-xs text-slate-500">
                {`${WM_TASK_LABELS[reviewedTrial.item.taskType].label} (${WM_TASK_LABELS[reviewedTrial.item.taskType].subfactorCode})`}
              </p>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-600">
                <span
                  className={`font-semibold ${
                    reviewedTrial.isCorrect ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {reviewedTrial.isCorrect ? 'Passed Threshold' : 'Below Threshold'}
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>{`Tier ${reviewedTrial.item.tier}`}</span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>
                  {`b = ${reviewedTrial.item.difficulty >= 0 ? '+' : ''}${reviewedTrial.item.difficulty.toFixed(2)}`}
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>{`IQ ${reviewedTrial.iqBefore} → ${reviewedTrial.iqAfter}`}</span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>{`${(reviewedTrial.responseTimeMs / 1000).toFixed(1)}s`}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="border border-slate-200 rounded-lg p-3.5">
                  <span className="block text-xs font-medium text-slate-500 mb-1.5">
                    Your Response
                  </span>
                  <p className="font-mono text-sm font-semibold text-slate-900">
                    {reviewedTrial.response.recalledLabel}
                  </p>
                  <p className="mt-1.5 text-[11px] font-mono text-slate-500">
                    {reviewedTrial.response.detailNote}
                  </p>
                </div>

                <div className="border border-emerald-200 bg-emerald-50/30 rounded-lg p-3.5">
                  <span className="block text-xs font-medium text-emerald-800 mb-1.5">
                    Ground Truth Target
                  </span>
                  <p className="font-mono text-sm font-semibold text-emerald-900">
                    {reviewedTrial.response.expectedLabel}
                  </p>
                  <p className="mt-1.5 text-[11px] font-mono text-emerald-700">
                    {`PCU ${Math.round(reviewedTrial.response.pcuScore * 100)}% · AU ${reviewedTrial.response.auScore}`}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <h3 className="text-xs font-semibold text-slate-700 mb-2">
                  Procedural Specification for Trial #{reviewedTrial.trialNumber}
                </h3>
                <ul className="space-y-1.5 text-sm text-slate-700">
                  {reviewedTrial.item.specificationSummary.map((line, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {`${idx + 1}. ${line}`}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
