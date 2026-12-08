import { useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { computeMedian, formatOrdinal, summarizeRuleProfile } from '../engine/psychometrics';
import type { AbilityEstimate, AssessmentMode, TrialRecord } from '../engine/types';
import { AdaptiveTrajectoryChart } from './AdaptiveTrajectoryChart';
import { MatrixCellSvg } from './MatrixCellSvg';
import { NormalCurveChart } from './NormalCurveChart';

interface ResultsViewProps {
  mode: AssessmentMode;
  totalPlannedItems: number;
  estimate: AbilityEstimate;
  trials: TrialRecord[];
  onStartNewAssessment: () => void;
  onOpenHistory: () => void;
}

export function ResultsView({
  mode,
  totalPlannedItems,
  estimate,
  trials,
  onStartNewAssessment,
  onOpenHistory,
}: ResultsViewProps) {
  const [selectedReviewIdx, setSelectedReviewIdx] = useState<number>(0);

  const correctCount = trials.filter((t) => t.isCorrect).length;
  const accuracyPct = trials.length > 0 ? Math.round((correctCount / trials.length) * 100) : 0;
  const medianMs = computeMedian(trials.map((t) => t.responseTimeMs));
  const peakTier = trials.reduce((acc, t) => Math.max(acc, t.item.tier), 5);
  const ruleProfile = summarizeRuleProfile(trials);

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
      {/* Header & Final IQ Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6 pb-6 border-b border-slate-100">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Psychometric Assessment Report <span aria-hidden="true">·</span>{' '}
              {mode === 'practice' ? 'Guided Practice' : 'Standard Adaptive'}
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Fluid Intelligence Summary
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {`Estimated via 3PL Expected A Posteriori scoring across ${trials.length} adaptive procedural matrices.`}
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
              New Assessment
            </button>
          </div>
        </div>

        {/* 4 Primary Psychometric KPIs */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <span className="block text-xs text-slate-500">Calculated Fluid IQ</span>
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
            <span className="block text-xs text-slate-500">Adaptive Accuracy</span>
            <p className="mt-1 text-4xl font-mono font-bold tabular-nums text-slate-900">
              {`${accuracyPct}%`}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {`${correctCount} of ${trials.length} solved · Peak Tier ${peakTier}`}
            </p>
          </div>

          <div>
            <span className="block text-xs text-slate-500">Median Response Time</span>
            <p className="mt-1 text-4xl font-mono font-bold tabular-nums text-slate-900">
              {`${(medianMs / 1000).toFixed(1)}s`}
            </p>
            <p className="mt-1 text-xs text-slate-500">Per adaptive matrix item</p>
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

      {/* Cognitive Rule Profile Breakdown */}
      {ruleProfile.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <h2 className="text-sm font-semibold text-slate-900">Cognitive Rule Domain Breakdown</h2>
            <span className="text-xs text-slate-500">
              Performance segmented by matRiks / SGMT rule grammar encountered
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-4">
            {ruleProfile.map((stat) => (
              <div key={stat.family} className="space-y-1.5">
                <div className="flex items-baseline justify-between text-xs sm:text-sm">
                  <span className="font-medium text-slate-800">{stat.label}</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {`${stat.correct}/${stat.total} (${stat.accuracy}%) · avg b = ${
                      stat.avgDifficulty >= 0 ? '+' : ''
                    }${stat.avgDifficulty.toFixed(2)}`}
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-700 rounded-full"
                    style={{ width: `${stat.accuracy}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Interactive Item-by-Item Matrix & Procedural Rule Review */}
      {reviewedTrial && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Item-by-Item Procedural Audit</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Inspect any matrix from your session to review the underlying generative rules and distractors.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {`Inspecting Item #${reviewedTrial.trialNumber} of ${trials.length}`}
            </span>
          </div>

          {/* Item selector button strip */}
          <div
            role="tablist"
            aria-label="Completed assessment items"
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
                  aria-label={`Item ${t.trialNumber}, ${t.isCorrect ? 'Correct' : 'Incorrect'}`}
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

          {/* Selected Item Full Audit View */}
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5">
              <div className="w-full max-w-[300px] mx-auto grid grid-cols-3 grid-rows-3 border border-slate-300 bg-slate-300 gap-px rounded-lg overflow-hidden">
                {reviewedTrial.item.cells.map((cell, idx) => (
                  <div
                    key={idx}
                    className={`aspect-square min-w-0 min-h-0 flex items-center justify-center p-2 ${
                      idx === 8 ? 'bg-blue-50/70 ring-2 ring-inset ring-blue-600' : 'bg-white'
                    }`}
                  >
                    <MatrixCellSvg
                      cell={cell}
                      label={idx === 8 ? 'Solution cell' : `Review cell ${idx + 1}`}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-600">
                <span
                  className={`font-semibold ${
                    reviewedTrial.isCorrect ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {reviewedTrial.isCorrect ? 'Solved Correctly' : 'Incorrect Response'}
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

              {/* Side-by-side Answer Comparison */}
              <div className="grid grid-cols-2 gap-4 max-w-sm">
                <div className="border border-slate-200 rounded-lg p-3">
                  <span className="block text-xs font-medium text-slate-500 mb-2">
                    {reviewedTrial.builtCell
                      ? 'Your Construction'
                      : `Your Choice (#${reviewedTrial.selectedIndex + 1})`}
                  </span>
                  <div className="w-20 h-20 mx-auto">
                    <MatrixCellSvg
                      cell={
                        reviewedTrial.builtCell ??
                        reviewedTrial.item.options[reviewedTrial.selectedIndex]
                      }
                      label="Your submitted answer"
                    />
                  </div>
                  <p className="mt-2 text-center text-[11px] font-mono text-slate-500">
                    {reviewedTrial.builtCell
                      ? reviewedTrial.isCorrect
                        ? 'Exact Match'
                        : 'Constructed Mismatch'
                      : reviewedTrial.item.distractorTypes[reviewedTrial.selectedIndex]}
                  </p>
                </div>

                <div className="border border-emerald-200 bg-emerald-50/30 rounded-lg p-3">
                  <span className="block text-xs font-medium text-emerald-800 mb-2">
                    {`Correct Answer (#${reviewedTrial.item.correctIndex + 1})`}
                  </span>
                  <div className="w-20 h-20 mx-auto">
                    <MatrixCellSvg
                      cell={reviewedTrial.item.options[reviewedTrial.item.correctIndex]}
                      label="Correct answer"
                    />
                  </div>
                  <p className="mt-2 text-center text-[11px] font-mono text-emerald-700">
                    Target Solution
                  </p>
                </div>
              </div>

              {/* Underlying Procedural Rules */}
              <div className="pt-3 border-t border-slate-100">
                <h3 className="text-xs font-semibold text-slate-700 mb-2">
                  Generative Rules for Item #{reviewedTrial.trialNumber}
                </h3>
                <ul className="space-y-1.5 text-sm text-slate-700">
                  {reviewedTrial.item.ruleSummary.map((rule, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {`${idx + 1}. ${rule}`}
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
