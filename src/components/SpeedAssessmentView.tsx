import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, Flag, Minus, X } from 'lucide-react';
import { computeMedian, formatOrdinal, SPEED_TASK_LABELS } from '../engine/psychometrics';
import type {
  AbilityEstimate,
  AssessmentLength,
  AssessmentMode,
  SpeedItem,
  SpeedResponseSummary,
  SpeedTrialRecord,
} from '../engine/types';
import { AdaptiveTrajectoryChart } from './AdaptiveTrajectoryChart';
import { NormalCurveChart } from './NormalCurveChart';
import { SpeedTaskPlayer } from './SpeedTaskPlayer';

interface SpeedAssessmentViewProps {
  mode: AssessmentMode;
  hideTelemetry: boolean;
  lengthMode: AssessmentLength;
  totalItems: number | null;
  targetSeIq: number;
  currentItemIndex: number; // 0-based
  currentItem: SpeedItem;
  estimate: AbilityEstimate;
  trials: SpeedTrialRecord[];
  lastIqDelta: number | null;
  refreshHz: number;
  pendingReviewTrial: SpeedTrialRecord | null;
  onSubmitTrial: (response: SpeedResponseSummary, elapsedMs: number) => void;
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

export function SpeedAssessmentView({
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
  refreshHz,
  pendingReviewTrial,
  onSubmitTrial,
  onAdvanceFromPractice,
  onFinishEarly,
  onExit,
}: SpeedAssessmentViewProps) {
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
        ? Math.max(
            0,
            Math.min(100, Math.round(((15 - seIqPoints) / Math.max(1, 15 - targetSeIq)) * 100))
          )
        : Math.min(100, Math.max(4, trials.length * 4));
  const isReviewing = Boolean(pendingReviewTrial);
  const isPracticeFinalReady =
    totalItems !== null
      ? trials.length >= totalItems
      : lengthMode === 'confidence'
        ? (trials.length >= 6 && estimate.se <= targetSeIq / 15) || trials.length >= 60
        : false;

  const isBlind = hideTelemetry && mode === 'standard';
  const taskHeaderLabel = SPEED_TASK_LABELS[currentItem.taskType].shortLabel;
  const frameQuantumMs = (1000 / Math.max(30, refreshHz)).toFixed(1);

  const medianObservedLatencyMs =
    trials.length > 0 ? computeMedian(trials.map((t) => t.response.medianLatencyMs)) : null;

  const trajectoryPoints = trials.map((t) => ({
    trialNumber: t.trialNumber,
    iqAfter: t.iqAfter,
    difficulty: t.item.difficulty,
    tier: t.item.tier,
    isCorrect: t.isCorrect,
  }));

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div
        className={`grid grid-cols-1 gap-6 items-start ${
          isBlind ? 'max-w-3xl mx-auto' : 'lg:grid-cols-12'
        }`}
      >
        {/* Left Primary Workspace: Interactive Cognitive Speed Stage */}
        <section
          aria-label="Cognitive Speed Trial"
          className={`${isBlind ? 'w-full' : 'lg:col-span-8'} bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5`}
        >
          {/* Single-Line Item Header & Progress */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600 min-w-0">
              <span className="font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                {totalItems !== null
                  ? `Item ${displayedItemNumber} / ${totalItems}`
                  : lengthMode === 'confidence'
                    ? `Item ${displayedItemNumber} · Target ±${targetSeIq}`
                    : `Item ${displayedItemNumber} · Unlimited`}
              </span>
              {!isBlind && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="font-mono tabular-nums whitespace-nowrap">
                    {`Tier ${currentItem.tier}/11`}
                  </span>
                  <span aria-hidden="true" className="text-slate-300 hidden sm:inline">
                    ·
                  </span>
                  <span className="font-mono tabular-nums text-slate-500 hidden sm:inline whitespace-nowrap">
                    {`b=${currentItem.difficulty >= 0 ? '+' : ''}${currentItem.difficulty.toFixed(2)}`}
                  </span>
                  <span aria-hidden="true" className="text-slate-300 hidden md:inline">
                    ·
                  </span>
                  <span className="text-slate-500 hidden md:inline truncate">
                    {taskHeaderLabel}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span
                className="font-mono text-xs tabular-nums text-slate-500"
                aria-label="Trial elapsed time"
              >
                {formatDuration(elapsedMs)}
              </span>
              {trials.length >= 1 && (
                <button
                  type="button"
                  onClick={onFinishEarly}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-blue-700 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1.5 py-0.5"
                >
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  Finish &amp; Report
                </button>
              )}
              <button
                type="button"
                onClick={onExit}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1.5 py-0.5"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Exit
              </button>
            </div>
          </div>

          <div
            className="h-1 bg-slate-100 rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Assessment completion progress"
          >
            <div
              className="h-full bg-blue-700 transition-[width] duration-300"
              style={{ width: `${Math.max(3, progressPct)}%` }}
            />
          </div>

          {/* Interactive Speed Player OR Guided Practice Review */}
          {isReviewing && pendingReviewTrial ? (
            <div className="space-y-4">
              <div
                className={`rounded-lg border p-4 sm:p-5 space-y-3 ${
                  pendingReviewTrial.isCorrect
                    ? 'bg-emerald-50/60 border-emerald-200'
                    : 'bg-rose-50/60 border-rose-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {pendingReviewTrial.isCorrect ? (
                      <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    ) : (
                      <X className="w-4 h-4 text-rose-700" aria-hidden="true" />
                    )}
                    <span
                      className={`text-sm font-semibold ${
                        pendingReviewTrial.isCorrect ? 'text-emerald-900' : 'text-rose-900'
                      }`}
                    >
                      {pendingReviewTrial.isCorrect
                        ? 'Benchmark Met — Escalating Speed Target'
                        : 'Below Speed Benchmark — Adjusting Target'}
                    </span>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-slate-700">
                    {`${pendingReviewTrial.response.primaryMetricLabel} · ${pendingReviewTrial.response.accuracyPct}% acc`}
                  </span>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">
                  {pendingReviewTrial.response.detailNote}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200/70 text-xs">
                  <div>
                    <span className="text-slate-500 block">Tier Benchmark</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {pendingReviewTrial.response.expectedLabel}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Your Performance</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {pendingReviewTrial.response.observedLabel}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={onAdvanceFromPractice}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  {isPracticeFinalReady ? 'View Final Report' : 'Next Speed Trial'}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <SpeedTaskPlayer
              key={currentItem.id}
              item={currentItem}
              refreshHz={refreshHz}
              onComplete={onSubmitTrial}
            />
          )}

          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              {mode === 'practice'
                ? 'Guided Practice · Chronometric metrics revealed after each trial'
                : 'Standard Adaptive Protocol · Difficulty adapts on completion'}
            </span>
            <span className="font-mono tabular-nums">
              {`Display V-Sync: ${refreshHz} Hz (${frameQuantumMs} ms frame)`}
            </span>
          </div>
        </section>

        {/* Right Telemetry Rail: Real-Time Calculated Gs/Gt IQ */}
        {!isBlind && (
          <aside
            aria-label="Real-Time Cognitive Speed IQ Telemetry"
            className="lg:col-span-4 space-y-5"
          >
            {/* Primary Calculated Speed IQ Readout */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-xs font-semibold text-slate-500">
                  Real-Time Calculated Speed IQ
                </h2>
                <span className="font-mono text-xs tabular-nums text-slate-500">
                  {`95% CI: ${estimate.iqLow}–${estimate.iqHigh}`}
                </span>
              </div>

              <div className="flex items-end justify-between gap-3">
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-mono font-bold tabular-nums tracking-tight text-slate-900">
                    {estimate.iq}
                  </span>
                  <span className="text-xs font-mono text-slate-500">Gs/Gt IQ</span>
                </div>

                <div className="text-right">
                  {lastIqDelta !== null ? (
                    <span
                      className={`inline-flex items-center gap-0.5 text-xs font-mono font-semibold tabular-nums ${
                        lastIqDelta > 0
                          ? 'text-emerald-700'
                          : lastIqDelta < 0
                            ? 'text-rose-700'
                            : 'text-slate-500'
                      }`}
                    >
                      {lastIqDelta > 0 ? (
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : lastIqDelta < 0 ? (
                        <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {`${lastIqDelta > 0 ? '+' : ''}${lastIqDelta} pts`}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-mono text-slate-500">
                      <Minus className="w-3 h-3" aria-hidden="true" />
                      50th Baseline
                    </span>
                  )}
                  <p className="text-xs font-medium text-slate-600 mt-0.5">
                    {estimate.classification}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <span className="text-slate-500 block">Percentile</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 text-sm">
                    {formatOrdinal(estimate.percentile)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Median Lat.</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 text-sm">
                    {medianObservedLatencyMs !== null ? `${medianObservedLatencyMs} ms` : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Error (±SE)</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 text-sm">
                    {`±${seIqPoints}`}
                  </span>
                </div>
              </div>
            </div>

            {/* Population Normative Bell Curve */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-600">
                  Population Norm Distribution
                </h3>
                <span className="font-mono text-[11px] tabular-nums text-slate-500">
                  μ = 100, σ = 15
                </span>
              </div>
              <NormalCurveChart
                iq={estimate.iq}
                iqLow={estimate.iqLow}
                iqHigh={estimate.iqHigh}
                percentile={estimate.percentile}
                compact
              />
            </div>

            {/* Adaptive Difficulty Trajectory */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-600">
                  Adaptive Difficulty Trajectory
                </h3>
                <span className="font-mono text-[11px] tabular-nums text-slate-500">
                  {`${trials.filter((t) => t.isCorrect).length}/${trials.length} passed`}
                </span>
              </div>
              <AdaptiveTrajectoryChart
                points={trajectoryPoints}
                totalPlannedItems={totalItems ?? Math.max(12, trials.length + 3)}
                currentTargetDifficulty={isReviewing ? undefined : currentItem.difficulty}
                height={150}
              />
            </div>
          </aside>
        )}
      </div>
    </main>
  );
}
