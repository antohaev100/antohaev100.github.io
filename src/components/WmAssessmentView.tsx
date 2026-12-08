import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, Flag, Minus, X } from 'lucide-react';
import { formatOrdinal, WM_TASK_LABELS } from '../engine/psychometrics';
import type {
  AbilityEstimate,
  AssessmentLength,
  AssessmentMode,
  WmItem,
  WmResponseSummary,
  WmTrialRecord,
} from '../engine/types';
import { AdaptiveTrajectoryChart } from './AdaptiveTrajectoryChart';
import { NormalCurveChart } from './NormalCurveChart';
import { WmTaskPlayer } from './WmTaskPlayer';

interface WmAssessmentViewProps {
  mode: AssessmentMode;
  hideTelemetry: boolean;
  lengthMode: AssessmentLength;
  totalItems: number | null;
  targetSeIq: number;
  currentItemIndex: number; // 0-based
  currentItem: WmItem;
  estimate: AbilityEstimate;
  trials: WmTrialRecord[];
  lastIqDelta: number | null;
  adaptiveTimeoutMs: number;
  pendingReviewTrial: WmTrialRecord | null;
  onSubmitTrial: (response: WmResponseSummary, elapsedMs: number) => void;
  onAdvanceFromPractice: () => void;
  onFinishEarly: () => void;
  onExit: () => void;
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function WmAssessmentView({
  mode,
  hideTelemetry,
  lengthMode,
  totalItems,
  targetSeIq,
  currentItemIndex,
  currentItem,
  estimate,
  trials,
  lastIqDelta,
  adaptiveTimeoutMs,
  pendingReviewTrial,
  onSubmitTrial,
  onAdvanceFromPractice,
  onFinishEarly,
  onExit,
}: WmAssessmentViewProps) {
  const [itemStartTime, setItemStartTime] = useState<number>(() => Date.now());
  const [elapsedMs, setElapsedMs] = useState<number>(0);

  useEffect(() => {
    setItemStartTime(Date.now());
    setElapsedMs(0);
  }, [currentItem.id]);

  useEffect(() => {
    if (pendingReviewTrial) return;
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - itemStartTime);
    }, 250);
    return () => window.clearInterval(timer);
  }, [itemStartTime, pendingReviewTrial]);

  // Allow Enter to advance in Guided Practice review state
  useEffect(() => {
    if (!pendingReviewTrial) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onAdvanceFromPractice();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingReviewTrial, onAdvanceFromPractice]);

  const displayedItemNumber =
    totalItems !== null ? Math.min(totalItems, currentItemIndex + 1) : currentItemIndex + 1;
  const seIqPoints = Math.round(estimate.se * 15);
  const progressPct =
    totalItems !== null
      ? Math.round((trials.length / totalItems) * 100)
      : lengthMode === 'confidence'
        ? Math.max(0, Math.min(100, Math.round(((15 - seIqPoints) / Math.max(1, 15 - targetSeIq)) * 100)))
        : Math.min(100, Math.max(4, trials.length * 4));
  const isReviewing = Boolean(pendingReviewTrial);
  const isPracticeFinalReady =
    totalItems !== null
      ? trials.length >= totalItems
      : lengthMode === 'confidence'
        ? (trials.length >= 6 && estimate.se <= targetSeIq / 15) || trials.length >= 60
        : false;

  const isBlind = hideTelemetry && mode === 'standard';
  const taskHeaderLabel = WM_TASK_LABELS[currentItem.taskType].shortLabel;

  const meanPcuPct =
    trials.length > 0
      ? Math.round(
          (trials.reduce((acc, t) => acc + t.response.pcuScore, 0) / trials.length) * 100
        )
      : null;

  const trajectoryPoints = trials.map((t) => ({
    trialNumber: t.trialNumber,
    iqAfter: t.iqAfter,
    difficulty: t.item.difficulty,
    tier: t.item.tier,
    isCorrect: t.isCorrect,
  }));

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT PRIMARY STAGE: Interactive Working Memory Trial */}
        <section
          aria-label="Working Memory Capacity Trial"
          className={`${
            isBlind ? 'lg:col-span-12 max-w-3xl mx-auto w-full' : 'lg:col-span-8'
          } bg-white border border-slate-200 rounded-xl p-4 sm:p-5`}
        >
          {/* Single-line unboxed item header */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-slate-600">
              <span className="font-semibold text-slate-900 font-mono tabular-nums">
                {totalItems !== null
                  ? `Item ${displayedItemNumber} / ${totalItems}`
                  : lengthMode === 'confidence'
                    ? `Item ${displayedItemNumber} · Target ±${targetSeIq} IQ`
                    : `Item ${displayedItemNumber} · Unlimited`}
              </span>
              {!isBlind && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">{`Tier ${currentItem.tier}/11`}</span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">
                    {`b=${currentItem.difficulty >= 0 ? '+' : ''}${currentItem.difficulty.toFixed(2)}`}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="whitespace-nowrap">{taskHeaderLabel}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span
                className="font-mono tabular-nums text-xs sm:text-sm text-slate-500"
                aria-label="Trial elapsed time"
              >
                {formatDuration(elapsedMs)}
              </span>
              {trials.length > 0 && (
                <button
                  type="button"
                  onClick={onFinishEarly}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1.5 py-1"
                >
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  Finish &amp; Report
                </button>
              )}
              <button
                type="button"
                onClick={onExit}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1.5 py-1"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Exit
              </button>
            </div>
          </div>

          {/* Slim linear progress bar */}
          <div
            className="w-full h-1 bg-slate-100 rounded-full overflow-hidden mb-4"
            role="progressbar"
            aria-valuenow={totalItems !== null ? trials.length : progressPct}
            aria-valuemin={0}
            aria-valuemax={totalItems ?? 100}
            aria-label="Assessment completion progress"
          >
            <div
              className="h-full bg-blue-700 transition-transform duration-200 origin-left"
              style={{ transform: `scaleX(${Math.max(0.02, progressPct / 100)})` }}
            />
          </div>

          {/* Interactive Task Stage or Guided Practice Feedback */}
          {isReviewing && pendingReviewTrial ? (
            <div className="space-y-4">
              <div
                role="status"
                className={`rounded-lg border p-4 ${
                  pendingReviewTrial.isCorrect
                    ? 'bg-emerald-50/60 border-emerald-200'
                    : 'bg-rose-50/60 border-rose-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    {pendingReviewTrial.isCorrect ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                        <span className="text-emerald-900">Trial Passed</span>
                      </>
                    ) : (
                      <>
                        <X className="w-4 h-4 text-rose-700" aria-hidden="true" />
                        <span className="text-rose-900">Below Threshold</span>
                      </>
                    )}
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-slate-700">
                    {`Gwm IQ ${pendingReviewTrial.iqBefore} → ${pendingReviewTrial.iqAfter} (${
                      pendingReviewTrial.iqAfter - pendingReviewTrial.iqBefore >= 0 ? '+' : ''
                    }${pendingReviewTrial.iqAfter - pendingReviewTrial.iqBefore})`}
                  </span>
                </div>

                <p className="text-xs font-mono text-slate-700 mb-3">
                  {pendingReviewTrial.response.detailNote}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="bg-white border border-slate-200 rounded-md p-3">
                    <span className="block text-slate-400 mb-1">Your Recall</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {pendingReviewTrial.response.recalledLabel}
                    </span>
                  </div>
                  <div className="bg-white border border-emerald-200 rounded-md p-3">
                    <span className="block text-emerald-700 mb-1">Target Sequence / State</span>
                    <span className="font-mono font-semibold text-emerald-900">
                      {pendingReviewTrial.response.expectedLabel}
                    </span>
                  </div>
                </div>

                <ul className="mt-3 text-xs text-slate-600 space-y-1">
                  {currentItem.specificationSummary.map((line, idx) => (
                    <li key={idx}>{`${idx + 1}. ${line}`}</li>
                  ))}
                </ul>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onAdvanceFromPractice}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  {isPracticeFinalReady ? 'View Final Report' : 'Next Memory Trial'}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <WmTaskPlayer
              item={currentItem}
              adaptiveTimeoutMs={adaptiveTimeoutMs}
              onComplete={onSubmitTrial}
            />
          )}

          {/* Subtle protocol footer strip */}
          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              {mode === 'practice'
                ? 'Guided Practice Mode · Detailed PCU/AU & lure diagnostics shown after each trial'
                : isBlind
                  ? 'Blind Standard Protocol · Full telemetry shown in final report'
                  : 'Standard Adaptive Protocol · Difficulty adapts on completion'}
            </span>
            {!isBlind && (
              <span className="font-mono tabular-nums text-slate-500">
                {`Adaptive Timeout: ${(adaptiveTimeoutMs / 1000).toFixed(1)}s`}
              </span>
            )}
          </div>
        </section>

        {/* RIGHT REAL-TIME PSYCHOMETRIC TELEMETRY RAIL */}
        {!isBlind && (
          <aside aria-label="Real-Time Working Memory IQ Telemetry" className="lg:col-span-4 space-y-5">
            {/* Live Gwm IQ Score Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-xs font-semibold text-slate-500">Real-Time Calculated Gwm IQ</h2>
                <span className="font-mono tabular-nums text-xs text-slate-500">
                  {`95% CI: ${estimate.iqLow}–${estimate.iqHigh}`}
                </span>
              </div>

              <div className="mt-3 flex items-baseline justify-between gap-3">
                <div className="flex items-baseline gap-2">
                  <span
                    data-testid="live-iq-value"
                    className="text-5xl font-mono font-bold tracking-tight tabular-nums text-slate-900"
                  >
                    {estimate.iq}
                  </span>
                  <span className="text-xs font-mono text-slate-400">Gwm IQ</span>
                </div>

                <div className="text-right">
                  {lastIqDelta === null ? (
                    <span className="inline-flex items-center gap-1 text-xs font-mono text-slate-500">
                      <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      50th Baseline
                    </span>
                  ) : lastIqDelta > 0 ? (
                    <span className="inline-flex items-center gap-0.5 text-xs font-mono font-semibold text-emerald-700">
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      {`+${lastIqDelta} pts`}
                    </span>
                  ) : lastIqDelta < 0 ? (
                    <span className="inline-flex items-center gap-0.5 text-xs font-mono font-semibold text-rose-700">
                      <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                      {`${lastIqDelta} pts`}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-mono text-slate-500">
                      <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      0 pts
                    </span>
                  )}
                  <p className="text-xs text-slate-500 mt-0.5">{estimate.classification}</p>
                </div>
              </div>

              {/* Key IRT & PCU Metrics Row */}
              <div className="mt-4 pt-3.5 border-t border-slate-100 grid grid-cols-3 gap-2">
                <div>
                  <span className="block text-[11px] text-slate-400">Percentile</span>
                  <span
                    data-testid="live-percentile-value"
                    className="font-mono tabular-nums text-sm font-semibold text-slate-900"
                  >
                    {formatOrdinal(estimate.percentile)}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-400">Mean PCU</span>
                  <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                    {meanPcuPct !== null ? `${meanPcuPct}%` : '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-400">Error (±SE)</span>
                  <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                    {`±${seIqPoints}`}
                  </span>
                </div>
              </div>
            </div>

            {/* Live Normal Distribution Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-slate-500">Population Norm Distribution</h3>
                <span className="font-mono text-[11px] text-slate-400">μ = 100, σ = 15</span>
              </div>
              <NormalCurveChart
                iq={estimate.iq}
                iqLow={estimate.iqLow}
                iqHigh={estimate.iqHigh}
                percentile={estimate.percentile}
                compact
              />
            </div>

            {/* Live Adaptive Difficulty Staircase Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-slate-500">Adaptive Difficulty Trajectory</h3>
                <span className="font-mono tabular-nums text-[11px] text-slate-500">
                  {`${trials.filter((t) => t.isCorrect).length}/${trials.length} passed`}
                </span>
              </div>
              <AdaptiveTrajectoryChart
                points={trajectoryPoints}
                totalPlannedItems={totalItems}
                currentTargetDifficulty={currentItem.difficulty}
              />
            </div>
          </aside>
        )}
      </div>
    </main>
  );
}
