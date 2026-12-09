import { useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import {
  computeMedian,
  formatOrdinal,
  QUANT_TASK_LABELS,
  summarizeQuantProfile,
} from '../engine/psychometrics';
import type { AbilityEstimate, AssessmentMode, QuantTrialRecord } from '../engine/types';
import { AdaptiveTrajectoryChart } from './AdaptiveTrajectoryChart';
import { NormalCurveChart } from './NormalCurveChart';
import { QuantOptionContent, QuantStimulusPlate } from './QuantStimulusView';

interface QuantResultsViewProps {
  mode: AssessmentMode;
  totalPlannedItems: number;
  estimate: AbilityEstimate;
  trials: QuantTrialRecord[];
  onStartNewAssessment: () => void;
  onOpenHistory: () => void;
}

export function QuantResultsView({
  mode,
  totalPlannedItems,
  estimate,
  trials,
  onStartNewAssessment,
  onOpenHistory,
}: QuantResultsViewProps) {
  const [selectedReviewIdx, setSelectedReviewIdx] = useState<number>(0);

  const correctCount = trials.filter((t) => t.isCorrect).length;
  const accuracyPct = trials.length > 0 ? Math.round((correctCount / trials.length) * 100) : 0;
  const medianMs = computeMedian(trials.map((t) => t.responseTimeMs));
  const quantProfile = summarizeQuantProfile(trials);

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
      {/* Header & Final Quantitative IQ Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6 pb-6 border-b border-slate-100">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Quantitative Reasoning Psychometric Report <span aria-hidden="true">·</span>{' '}
              {mode === 'practice' ? 'Guided Practice' : 'Standard Adaptive'}{' '}
              <span aria-hidden="true">·</span>{' '}
              <span className="text-amber-700 font-semibold">Work in progress</span>
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Quantitative Reasoning (Gq) Summary
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {`Estimated via 3PL Expected A Posteriori scoring (c = 1/6) across ${trials.length} adaptive quantitative ${trials.length === 1 ? 'item' : 'items'}.`}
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
              New Gq Assessment
            </button>
          </div>
        </div>

        {/* 4 Primary Psychometric KPIs */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <span className="block text-xs text-slate-500">Calculated Quantitative IQ</span>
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
            <p className="mt-1 text-xs font-mono text-slate-500">
              {`θ = ${estimate.theta >= 0 ? '+' : ''}${estimate.theta.toFixed(2)} · SE = ${estimate.se.toFixed(2)}`}
            </p>
          </div>

          <div>
            <span className="block text-xs text-slate-500">Item Accuracy</span>
            <p className="mt-1 text-4xl font-mono font-bold tabular-nums text-slate-900">
              {`${accuracyPct}%`}
            </p>
            <p className="mt-1 text-xs font-mono text-slate-500">
              {`${correctCount} of ${trials.length} solved`}
            </p>
          </div>

          <div>
            <span className="block text-xs text-slate-500">Median Response Time</span>
            <p className="mt-1 text-4xl font-mono font-bold tabular-nums text-slate-900">
              {`${(medianMs / 1000).toFixed(1)}s`}
            </p>
            <p className="mt-1 text-xs font-mono text-slate-500">Per quantitative item</p>
          </div>
        </div>
      </section>

      {/* Dual Charts: Normative Curve + Adaptive Difficulty Progression */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Normative Population Curve</h2>
            <span className="text-xs font-mono text-slate-500">Shaded = Percentile · Band = 95% CI</span>
          </div>
          <NormalCurveChart
            iq={estimate.iq}
            iqLow={estimate.iqLow}
            iqHigh={estimate.iqHigh}
            percentile={estimate.percentile}
          />
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Adaptive Staircase Progression</h2>
            <span className="text-xs font-mono text-slate-500">Hover nodes to inspect trial</span>
          </div>
          <AdaptiveTrajectoryChart
            points={trajectoryPoints}
            totalPlannedItems={Math.max(totalPlannedItems, trials.length)}
            height={196}
          />
        </section>
      </div>

      {/* CHC Gq Sub-Factor Breakdown */}
      {quantProfile.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Quantitative Reasoning Breakdown (Gq)
            </h2>
            <span className="text-xs text-slate-500">
              Numerical Induction (RG), Deductive Balance Scales (RQ), and AGen Algebra (RQ)
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {quantProfile.map((stat) => (
              <div key={stat.taskType} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-medium text-slate-800">
                    {stat.label}{' '}
                    <span className="font-mono text-xs text-slate-400">{`(${stat.subfactorCode})`}</span>
                  </span>
                  <span className="font-mono tabular-nums text-xs text-slate-600 shrink-0">
                    {`${stat.correct}/${stat.total} (${stat.accuracy}%)`}
                  </span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-700 rounded-full"
                    style={{ width: `${stat.accuracy}%` }}
                  />
                </div>
                <p className="text-xs font-mono text-slate-400">
                  {`Mean difficulty b = ${stat.avgDifficulty >= 0 ? '+' : ''}${stat.avgDifficulty.toFixed(2)}`}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Item-by-Item Algebraic Audit */}
      {reviewedTrial && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Item-by-Item Algebraic Audit
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Select any trial to inspect CDS radicals, bug-model distractor diagnosis, and full derivation.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500">
              {`Showing Item ${reviewedTrial.trialNumber} of ${trials.length}`}
            </span>
          </div>

          {/* Trial Selector Strip */}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {trials.map((t, idx) => {
              const active = idx === selectedReviewIdx;
              return (
                <button
                  key={t.trialNumber}
                  type="button"
                  onClick={() => setSelectedReviewIdx(idx)}
                  aria-label={`Inspect Item ${t.trialNumber}: ${t.isCorrect ? 'Correct' : 'Incorrect'}`}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-mono text-xs tabular-nums border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : t.isCorrect
                        ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 hover:border-emerald-400'
                        : 'border-rose-200 bg-rose-50/70 text-rose-900 hover:border-rose-400'
                  }`}
                >
                  {t.isCorrect ? (
                    <Check className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <X className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>{t.trialNumber}</span>
                </button>
              );
            })}
          </div>

          {/* Detailed Inspection Workspace */}
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 rounded-lg border border-slate-200 bg-slate-50/70 p-4 flex items-center justify-center min-h-[168px]">
              <QuantStimulusPlate
                stimulus={reviewedTrial.item.stimulus}
                correctIndex={reviewedTrial.item.correctIndex}
                showSolutionOverlay
              />
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-slate-500">
                <span className="font-semibold text-slate-800">
                  {QUANT_TASK_LABELS[reviewedTrial.item.taskType].label}
                </span>
                <span aria-hidden="true">·</span>
                <span>{`Tier ${reviewedTrial.item.tier}/11`}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {`b = ${reviewedTrial.item.difficulty >= 0 ? '+' : ''}${reviewedTrial.item.difficulty.toFixed(2)}`}
                </span>
                <span aria-hidden="true">·</span>
                <span>{`${(reviewedTrial.responseTimeMs / 1000).toFixed(1)}s`}</span>
                <span aria-hidden="true">·</span>
                <span>{`IQ → ${reviewedTrial.iqAfter}`}</span>
              </div>

              <p className="text-xs font-mono text-slate-500">
                {`CDS Radicals: ${reviewedTrial.item.radicalsSummary}`}
              </p>

              {/* Selected vs Correct Comparison */}
              <div className="grid grid-cols-2 gap-3">
                <div
                  className={`rounded-lg border p-3 flex flex-col items-center gap-2 ${
                    reviewedTrial.isCorrect
                      ? 'border-emerald-200 bg-emerald-50/50'
                      : 'border-rose-200 bg-rose-50/50'
                  }`}
                >
                  <span className="text-[11px] font-medium text-slate-600">
                    {`Your Answer (#${reviewedTrial.selectedIndex + 1})`}
                  </span>
                  <div className="min-h-[44px] flex items-center justify-center">
                    <QuantOptionContent
                      stimulus={reviewedTrial.item.stimulus}
                      optionIndex={reviewedTrial.selectedIndex}
                      compact
                    />
                  </div>
                  <span
                    className={`text-[11px] font-mono text-center ${
                      reviewedTrial.isCorrect ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {reviewedTrial.item.distractorTypes[reviewedTrial.selectedIndex]}
                  </span>
                </div>

                <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 flex flex-col items-center gap-2">
                  <span className="text-[11px] font-medium text-slate-600">
                    {`Correct Solution (#${reviewedTrial.item.correctIndex + 1})`}
                  </span>
                  <div className="min-h-[44px] flex items-center justify-center">
                    <QuantOptionContent
                      stimulus={reviewedTrial.item.stimulus}
                      optionIndex={reviewedTrial.item.correctIndex}
                      compact
                    />
                  </div>
                  <span className="text-[11px] font-mono text-emerald-700">Correct Solution</span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <h3 className="text-xs font-semibold text-slate-700 mb-1.5">Formal Derivation</h3>
                <ul className="space-y-1 text-xs text-slate-600 leading-relaxed">
                  {reviewedTrial.item.derivationSummary.map((line, i) => (
                    <li key={i}>{`${i + 1}. ${line}`}</li>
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
