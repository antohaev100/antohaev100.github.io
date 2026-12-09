import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, Flag, Minus, X } from 'lucide-react';
import { formatOrdinal, QUANT_TASK_LABELS } from '../engine/psychometrics';
import type {
  AbilityEstimate,
  AssessmentLength,
  AssessmentMode,
  QuantItem,
  QuantTrialRecord,
} from '../engine/types';
import { AdaptiveTrajectoryChart } from './AdaptiveTrajectoryChart';
import { NormalCurveChart } from './NormalCurveChart';
import { QuantOptionContent, QuantStimulusPlate } from './QuantStimulusView';

interface QuantAssessmentViewProps {
  mode: AssessmentMode;
  hideTelemetry: boolean;
  lengthMode: AssessmentLength;
  totalItems: number | null;
  targetSeIq: number;
  currentItemIndex: number; // 0-based
  currentItem: QuantItem;
  estimate: AbilityEstimate;
  trials: QuantTrialRecord[];
  lastIqDelta: number | null;
  pendingReviewTrial: QuantTrialRecord | null;
  onSubmitAnswer: (selectedIndex: number, elapsedMs: number) => void;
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

export function QuantAssessmentView({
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
  pendingReviewTrial,
  onSubmitAnswer,
  onAdvanceFromPractice,
  onFinishEarly,
  onExit,
}: QuantAssessmentViewProps) {
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [struckOut, setStruckOut] = useState<Set<number>>(() => new Set());
  const [itemStartTime, setItemStartTime] = useState<number>(() => Date.now());
  const [elapsedMs, setElapsedMs] = useState<number>(0);

  useEffect(() => {
    setSelectedOption(null);
    setStruckOut(new Set());
    const now = Date.now();
    setItemStartTime(now);
    setElapsedMs(0);
  }, [currentItem.id]);

  const toggleStrikeout = (idx: number) => {
    if (pendingReviewTrial) return;
    setStruckOut((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
        setSelectedOption((sel) => (sel === idx ? null : sel));
      }
      return next;
    });
  };

  const selectOption = (idx: number) => {
    if (pendingReviewTrial) return;
    if (struckOut.has(idx)) {
      setStruckOut((prev) => {
        const next = new Set(prev);
        next.delete(idx);
        return next;
      });
    }
    setSelectedOption(idx);
  };

  useEffect(() => {
    if (pendingReviewTrial) return;
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - itemStartTime);
    }, 250);
    return () => window.clearInterval(timer);
  }, [itemStartTime, pendingReviewTrial]);

  const handleConfirm = () => {
    if (pendingReviewTrial) {
      onAdvanceFromPractice();
      return;
    }
    if (selectedOption === null) return;
    const duration = Math.max(200, Date.now() - itemStartTime);
    onSubmitAnswer(selectedOption, duration);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (!pendingReviewTrial) {
        const count = 6;
        if (e.key >= '1' && e.key <= '6') {
          selectOption(Number(e.key) - 1);
          return;
        }
        if (
          e.key === 'ArrowRight' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowUp'
        ) {
          e.preventDefault();
          const cols = 3;
          const cur = selectedOption ?? 0;
          let next = cur;
          if (selectedOption === null) {
            next = 0;
          } else if (e.key === 'ArrowRight') {
            next = (cur + 1) % count;
          } else if (e.key === 'ArrowLeft') {
            next = (cur - 1 + count) % count;
          } else if (e.key === 'ArrowDown') {
            next = cur + cols < count ? cur + cols : cur % cols;
          } else if (e.key === 'ArrowUp') {
            next = cur - cols >= 0 ? cur - cols : cur + cols;
          }
          setSelectedOption(next);
          return;
        }
        if (
          (e.key === 'x' || e.key === 'X' || e.key === 's' || e.key === 'S') &&
          selectedOption !== null
        ) {
          e.preventDefault();
          toggleStrikeout(selectedOption);
          return;
        }
      }
      if (e.key === 'Enter') {
        if (pendingReviewTrial) {
          e.preventDefault();
          onAdvanceFromPractice();
        } else if (selectedOption !== null) {
          e.preventDefault();
          const duration = Math.max(200, Date.now() - itemStartTime);
          onSubmitAnswer(selectedOption, duration);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedOption,
    struckOut,
    pendingReviewTrial,
    itemStartTime,
    onSubmitAnswer,
    onAdvanceFromPractice,
  ]);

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
  const taskHeaderLabel = QUANT_TASK_LABELS[currentItem.taskType].shortLabel;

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
        {/* LEFT PRIMARY STAGE: Quantitative Stimulus + 6 Bug-Model Options */}
        <section
          aria-label="Quantitative Reasoning Item"
          className={`${
            isBlind ? 'lg:col-span-12 max-w-3xl mx-auto w-full' : 'lg:col-span-8'
          } bg-white border border-slate-200 rounded-xl p-4 sm:p-5`}
        >
          {/* Single-line unboxed item metadata header */}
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
                aria-label="Item elapsed time"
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

          {/* Slim linear progress track */}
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

          {/* Task Prompt (skip duplicate for algebra_word where question sits inside plate) */}
          {currentItem.stimulus.kind !== 'algebra_word' && (
            <p className="text-sm font-medium text-slate-800 mb-3 text-center">
              {currentItem.prompt}
            </p>
          )}

          {/* Primary Procedural Quantitative Stimulus Plate */}
          <div
            data-testid="quant-stimulus-plate"
            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-5 flex items-center justify-center min-h-[176px]"
          >
            <QuantStimulusPlate
              stimulus={currentItem.stimulus}
              correctIndex={currentItem.correctIndex}
              showSolutionOverlay={isReviewing}
            />
          </div>

          {/* Guided Practice Inline Algebraic Proof & Bug-Model Feedback */}
          {isReviewing && pendingReviewTrial && (
            <div
              role="status"
              className={`mt-4 rounded-lg border p-3.5 ${
                pendingReviewTrial.isCorrect
                  ? 'bg-emerald-50/60 border-emerald-200'
                  : 'bg-rose-50/60 border-rose-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  {pendingReviewTrial.isCorrect ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                      <span className="text-emerald-900">
                        {`Correct — Option #${currentItem.correctIndex + 1}`}
                      </span>
                    </>
                  ) : (
                    <>
                      <X className="w-4 h-4 text-rose-700" aria-hidden="true" />
                      <span className="text-rose-900">
                        {`Incorrect — Selected #${pendingReviewTrial.selectedIndex + 1} (${currentItem.distractorTypes[pendingReviewTrial.selectedIndex]}), Target was #${currentItem.correctIndex + 1}`}
                      </span>
                    </>
                  )}
                </div>
                <span className="font-mono tabular-nums text-xs font-semibold text-slate-700">
                  {`IQ ${pendingReviewTrial.iqBefore} → ${pendingReviewTrial.iqAfter} (${
                    pendingReviewTrial.iqAfter - pendingReviewTrial.iqBefore >= 0 ? '+' : ''
                  }${pendingReviewTrial.iqAfter - pendingReviewTrial.iqBefore})`}
                </span>
              </div>
              <p className="text-[11px] font-mono text-slate-500 mb-1.5">
                {`CDS Radicals: ${currentItem.radicalsSummary}`}
              </p>
              <ul className="text-xs text-slate-700 space-y-1">
                {currentItem.derivationSummary.map((line, idx) => (
                  <li key={idx}>{`${idx + 1}. ${line}`}</li>
                ))}
              </ul>
            </div>
          )}

          {/* 6-Option Quantitative Response Grid */}
          <div className="mt-4 pt-4 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <p className="text-xs font-medium text-slate-500">
                Select the exact solution (6 options, arrows/1–6) · Right-click, X, or ✕ to rule out
              </p>
              <div className="flex items-center gap-3">
                {struckOut.size > 0 && !isReviewing && (
                  <button
                    type="button"
                    onClick={() => setStruckOut(new Set())}
                    className="text-xs font-mono text-slate-500 hover:text-slate-900 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                  >
                    {`Restore (${struckOut.size})`}
                  </button>
                )}
                {selectedOption !== null && !isReviewing && (
                  <span className="text-xs font-mono font-semibold text-blue-700">
                    {`Option ${selectedOption + 1} selected`}
                  </span>
                )}
              </div>
            </div>

            <div
              role="radiogroup"
              aria-label="Quantitative reasoning response options"
              className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-[560px] mx-auto"
            >
              {[0, 1, 2, 3, 4, 5].map((idx) => {
                const isSelected = selectedOption === idx;
                const isStruck = !isReviewing && struckOut.has(idx);
                const isCorrectOpt = isReviewing && idx === currentItem.correctIndex;
                const isWrongSelected =
                  isReviewing &&
                  pendingReviewTrial?.selectedIndex === idx &&
                  idx !== currentItem.correctIndex;

                let stateClasses =
                  'border-slate-200 bg-white hover:border-blue-500 hover:bg-slate-50/70';
                if (isCorrectOpt) {
                  stateClasses = 'border-emerald-600 bg-emerald-50/60 ring-2 ring-emerald-500';
                } else if (isWrongSelected) {
                  stateClasses = 'border-rose-500 bg-rose-50/60 ring-2 ring-rose-500';
                } else if (isSelected && !isReviewing) {
                  stateClasses = 'border-blue-700 bg-blue-50/40 ring-2 ring-blue-700';
                } else if (isStruck) {
                  stateClasses = 'border-slate-200 bg-slate-100/70 opacity-40';
                }

                return (
                  <div key={idx} className="relative group">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      aria-label={`Option ${idx + 1}${isStruck ? ' (ruled out)' : ''}`}
                      disabled={isReviewing}
                      onClick={() => selectOption(idx)}
                      onContextMenu={(e) => {
                        if (!isReviewing) {
                          e.preventDefault();
                          toggleStrikeout(idx);
                        }
                      }}
                      onDoubleClick={() => {
                        if (!isReviewing && !isStruck) {
                          const duration = Math.max(200, Date.now() - itemStartTime);
                          onSubmitAnswer(idx, duration);
                        }
                      }}
                      className={`relative w-full ${
                        currentItem.stimulus.kind === 'figure_weights'
                          ? 'h-[96px] sm:h-[104px]'
                          : 'h-[72px] sm:h-[78px]'
                      } rounded-lg border p-2 flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 ${stateClasses}`}
                    >
                      <span
                        className={`absolute top-1.5 left-2 font-mono text-[11px] font-semibold tabular-nums ${
                          isCorrectOpt
                            ? 'text-emerald-700'
                            : isWrongSelected
                              ? 'text-rose-700'
                              : isSelected
                                ? 'text-blue-700'
                                : isStruck
                                  ? 'text-slate-400 line-through'
                                  : 'text-slate-400'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <QuantOptionContent stimulus={currentItem.stimulus} optionIndex={idx} />
                      {isStruck && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-3 top-1/2 h-0.5 -rotate-12 bg-slate-400/80 rounded-full"
                        />
                      )}
                    </button>

                    {!isReviewing && (
                      <button
                        type="button"
                        onClick={() => toggleStrikeout(idx)}
                        aria-label={
                          isStruck ? `Restore option ${idx + 1}` : `Rule out option ${idx + 1}`
                        }
                        title={isStruck ? 'Restore option' : 'Rule out option'}
                        className={`absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded flex items-center justify-center text-xs transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          isStruck
                            ? 'opacity-100 bg-slate-200 text-slate-700 hover:bg-slate-300'
                            : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-slate-400 hover:text-rose-700 hover:bg-rose-50'
                        }`}
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Primary Confirm / Next Action Row */}
            <div className="mt-4 flex items-center justify-between gap-4">
              <span className="text-xs text-slate-400 hidden sm:inline">
                {mode === 'practice'
                  ? 'Guided Practice Mode · Algebraic proof shown after submission'
                  : isBlind
                    ? 'Blind Standard Protocol · Full telemetry shown in final report'
                    : 'Standard Adaptive Protocol · Difficulty adapts on submit'}
              </span>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={!isReviewing && selectedOption === null}
                className={`ml-auto inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                  !isReviewing && selectedOption === null
                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                    : 'bg-blue-700 text-white hover:bg-blue-800'
                }`}
              >
                {isReviewing
                  ? isPracticeFinalReady
                    ? 'View Final Report'
                    : 'Next Quantitative Item'
                  : 'Confirm Answer'}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT REAL-TIME PSYCHOMETRIC TELEMETRY RAIL (hidden in Blind Mode) */}
        {!isBlind && (
          <aside aria-label="Real-Time Quantitative IQ Telemetry" className="lg:col-span-4 space-y-5">
            {/* Live IQ Score Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-xs font-semibold text-slate-500">Real-Time Calculated Gq IQ</h2>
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
                  <span className="text-xs font-mono text-slate-400">Gq IQ</span>
                </div>

                {/* Explicit non-hue-only directional delta indicator */}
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

              {/* Key IRT Metrics Row */}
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
                  <span className="block text-[11px] text-slate-400">Ability (θ)</span>
                  <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                    {`${estimate.theta >= 0 ? '+' : ''}${estimate.theta.toFixed(2)}`}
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
                  {`${trials.filter((t) => t.isCorrect).length}/${trials.length} correct`}
                </span>
              </div>
              <AdaptiveTrajectoryChart
                points={trajectoryPoints}
                totalPlannedItems={totalItems}
                currentTargetDifficulty={isReviewing ? undefined : currentItem.difficulty}
              />
            </div>
          </aside>
        )}
      </div>
    </main>
  );
}
