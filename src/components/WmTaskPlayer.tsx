import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Play, RotateCcw, Undo2, X } from 'lucide-react';
import {
  scoreMemoryUpdating,
  scoreNBack,
  scoreOperationSpan,
  scoreSpatialSpan,
  scoreSymmetrySpan,
} from '../engine/wmGenerator';
import type { WmItem, WmResponseSummary } from '../engine/types';
import { CorsiBoard, SpatialGrid4x4, SymmetryGrid8x8Svg } from './WmStimulusPreview';

interface WmTaskPlayerProps {
  item: WmItem;
  adaptiveTimeoutMs: number;
  disabled?: boolean;
  onComplete: (response: WmResponseSummary, elapsedMs: number) => void;
}

type PlayerPhase =
  | 'ready'
  | 'verify'
  | 'token'
  | 'study'
  | 'running'
  | 'isi'
  | 'recall';

export function WmTaskPlayer({
  item,
  adaptiveTimeoutMs,
  disabled = false,
  onComplete,
}: WmTaskPlayerProps) {
  const { stimulus } = item;

  const [phase, setPhase] = useState<PlayerPhase>('ready');
  const [stepIdx, setStepIdx] = useState(0);
  const [trialStartTime, setTrialStartTime] = useState<number>(() => Date.now());

  // Complex Span shared state
  const [verifyStartMs, setVerifyStartMs] = useState<number>(() => Date.now());
  const [verifyRemainingPct, setVerifyRemainingPct] = useState(100);
  const [procCorrect, setProcCorrect] = useState(0);
  const [speedErrors, setSpeedErrors] = useState(0);
  const [procRts, setProcRts] = useState<number[]>([]);
  const [lastSpeedError, setLastSpeedError] = useState(false);

  // Operation Span recall state
  const [recalledTokens, setRecalledTokens] = useState<(string | null)[]>([]);

  // Symmetry Span recall state
  const [recalledCells, setRecalledCells] = useState<[number, number][]>([]);

  // N-Back running state
  const [nBackDecisions, setNBackDecisions] = useState<boolean[]>([]);
  const [nBackCurrentChoice, setNBackCurrentChoice] = useState<'match' | 'nomatch' | null>(null);
  const [stepProgressPct, setStepProgressPct] = useState(100);

  // Memory Updating recall state
  const [muRecalled, setMuRecalled] = useState<(number | null)[]>([]);
  const [muActiveBox, setMuActiveBox] = useState(0);

  // Spatial Span (Corsi) recall state
  const [corsiRecalled, setCorsiRecalled] = useState<number[]>([]);

  const completedRef = useRef(false);
  const nBackDecisionsRef = useRef<boolean[]>([]);

  // Reset entire player state whenever a new item arrives
  useEffect(() => {
    completedRef.current = false;
    nBackDecisionsRef.current = [];
    setPhase('ready');
    setStepIdx(0);
    setTrialStartTime(Date.now());
    setVerifyRemainingPct(100);
    setProcCorrect(0);
    setSpeedErrors(0);
    setProcRts([]);
    setLastSpeedError(false);
    setRecalledTokens([]);
    setRecalledCells([]);
    setNBackDecisions([]);
    setNBackCurrentChoice(null);
    setStepProgressPct(100);
    setMuRecalled(
      stimulus.kind === 'memory_updating'
        ? Array(stimulus.boxCount).fill(null)
        : []
    );
    setMuActiveBox(0);
    setCorsiRecalled([]);
  }, [item.id, stimulus]);

  const emitComplete = useCallback(
    (summary: WmResponseSummary) => {
      if (completedRef.current) return;
      completedRef.current = true;
      const elapsed = Math.max(500, Date.now() - trialStartTime);
      onComplete(summary, elapsed);
    },
    [onComplete, trialStartTime]
  );

  // Start trial handler
  const handleBeginTrial = useCallback(() => {
    if (disabled || phase !== 'ready') return;
    const now = Date.now();
    setTrialStartTime(now);
    setStepIdx(0);
    if (stimulus.kind === 'operation_span' || stimulus.kind === 'symmetry_span') {
      setVerifyStartMs(now);
      setVerifyRemainingPct(100);
      setPhase('verify');
    } else if (stimulus.kind === 'memory_updating') {
      setPhase('study');
    } else if (stimulus.kind === 'n_back') {
      const initArr = Array(stimulus.steps.length).fill(false);
      nBackDecisionsRef.current = initArr;
      setNBackDecisions(initArr);
      setNBackCurrentChoice(null);
      setPhase('running');
    } else {
      setPhase('running');
    }
  }, [disabled, phase, stimulus]);

  // =========================================================================
  // COMPLEX SPAN (OSpan & SymSpan) Verification + Token Pacing
  // =========================================================================
  const handleComplexVerify = useCallback(
    (userAnswer: boolean | 'timeout') => {
      if (phase !== 'verify') return;
      if (stimulus.kind !== 'operation_span' && stimulus.kind !== 'symmetry_span') return;

      const rt = Math.max(200, Date.now() - verifyStartMs);
      const isTruth =
        stimulus.kind === 'operation_span'
          ? stimulus.steps[stepIdx].isEquationCorrect
          : stimulus.steps[stepIdx].isSymmetric;

      if (userAnswer === 'timeout') {
        setSpeedErrors((s) => s + 1);
        setLastSpeedError(true);
      } else {
        setLastSpeedError(false);
        setProcRts((prev) => [...prev, rt]);
        if (userAnswer === isTruth) {
          setProcCorrect((c) => c + 1);
        }
      }
      setPhase('token');
    },
    [phase, stimulus, stepIdx, verifyStartMs]
  );

  // Adaptive timeout countdown for Complex Span verification
  useEffect(() => {
    if (disabled || phase !== 'verify') return;
    if (stimulus.kind !== 'operation_span' && stimulus.kind !== 'symmetry_span') return;

    const start = verifyStartMs;
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.max(0, 100 - (elapsed / adaptiveTimeoutMs) * 100);
      setVerifyRemainingPct(pct);
      if (elapsed >= adaptiveTimeoutMs) {
        window.clearInterval(interval);
        handleComplexVerify('timeout');
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [disabled, phase, stimulus.kind, verifyStartMs, adaptiveTimeoutMs, handleComplexVerify]);

  // Auto-advance after displaying Complex Span storage token
  useEffect(() => {
    if (disabled || phase !== 'token') return;
    if (stimulus.kind !== 'operation_span' && stimulus.kind !== 'symmetry_span') return;

    const timer = window.setTimeout(() => {
      const nextStep = stepIdx + 1;
      if (nextStep < stimulus.steps.length) {
        setStepIdx(nextStep);
        setVerifyStartMs(Date.now());
        setVerifyRemainingPct(100);
        setPhase('verify');
      } else {
        setPhase('recall');
      }
    }, 1050);

    return () => window.clearTimeout(timer);
  }, [disabled, phase, stimulus, stepIdx]);

  // =========================================================================
  // N-BACK Auto-Paced Stream + Immediate Match / No Match Decision
  // =========================================================================
  const advanceNBackStep = useCallback(
    (currentIdx: number) => {
      if (stimulus.kind !== 'n_back') return;
      if (currentIdx + 1 >= stimulus.steps.length) {
        const summary = scoreNBack(stimulus, nBackDecisionsRef.current);
        emitComplete(summary);
      } else {
        setPhase('isi');
      }
    },
    [stimulus, emitComplete]
  );

  const handleNBackChoice = useCallback(
    (isMatch: boolean) => {
      if (phase !== 'running' || stimulus.kind !== 'n_back') return;
      if (stepIdx < stimulus.n || nBackCurrentChoice !== null) return;

      const updated = [...nBackDecisionsRef.current];
      updated[stepIdx] = isMatch;
      nBackDecisionsRef.current = updated;
      setNBackDecisions(updated);
      setNBackCurrentChoice(isMatch ? 'match' : 'nomatch');
    },
    [phase, stimulus, stepIdx, nBackCurrentChoice]
  );

  // When user chooses on N-Back, advance cleanly after a brief 220ms acknowledgment
  useEffect(() => {
    if (disabled || phase !== 'running' || stimulus.kind !== 'n_back') return;
    if (nBackCurrentChoice === null) return;
    const timer = window.setTimeout(() => {
      advanceNBackStep(stepIdx);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [disabled, phase, stimulus.kind, nBackCurrentChoice, stepIdx, advanceNBackStep]);

  // N-Back step timer (warmup or scorable window)
  useEffect(() => {
    if (disabled || phase !== 'running' || stimulus.kind !== 'n_back') return;
    if (nBackCurrentChoice !== null) return;

    const duration = stepIdx < stimulus.n ? 1250 : stimulus.stepDurationMs;
    const start = Date.now();
    setStepProgressPct(100);

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.max(0, 100 - (elapsed / duration) * 100);
      setStepProgressPct(pct);
      if (elapsed >= duration) {
        window.clearInterval(interval);
        advanceNBackStep(stepIdx);
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [disabled, phase, stimulus, stepIdx, nBackCurrentChoice, advanceNBackStep]);

  // N-Back brief ISI blank between letters so consecutive identical letters are unmistakable
  useEffect(() => {
    if (disabled || phase !== 'isi' || stimulus.kind !== 'n_back') return;
    const timer = window.setTimeout(() => {
      setStepIdx((prev) => prev + 1);
      setNBackCurrentChoice(null);
      setStepProgressPct(100);
      setPhase('running');
    }, 240);
    return () => window.clearTimeout(timer);
  }, [disabled, phase, stimulus.kind]);

  // =========================================================================
  // OBERAUER MEMORY UPDATING Study -> Sequential Ops -> Recall
  // =========================================================================
  useEffect(() => {
    if (disabled || phase !== 'study' || stimulus.kind !== 'memory_updating') return;
    const studyDuration = 3400;
    const start = Date.now();
    setStepProgressPct(100);
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.max(0, 100 - (elapsed / studyDuration) * 100);
      setStepProgressPct(pct);
      if (elapsed >= studyDuration) {
        window.clearInterval(interval);
        setStepIdx(0);
        setPhase('running');
      }
    }, 50);
    return () => window.clearInterval(interval);
  }, [disabled, phase, stimulus.kind]);

  useEffect(() => {
    if (disabled || phase !== 'running' || stimulus.kind !== 'memory_updating') return;
    const duration = stimulus.stepDurationMs;
    const start = Date.now();
    setStepProgressPct(100);
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - start;
      setStepProgressPct(Math.max(0, 100 - (elapsed / duration) * 100));
      if (elapsed >= duration) {
        window.clearInterval(interval);
        if (stepIdx + 1 >= stimulus.operations.length) {
          setMuActiveBox(0);
          setPhase('recall');
        } else {
          setPhase('isi');
        }
      }
    }, 50);
    return () => window.clearInterval(interval);
  }, [disabled, phase, stimulus, stepIdx]);

  useEffect(() => {
    if (disabled || phase !== 'isi' || stimulus.kind !== 'memory_updating') return;
    const timer = window.setTimeout(() => {
      setStepIdx((prev) => prev + 1);
      setPhase('running');
    }, 260);
    return () => window.clearTimeout(timer);
  }, [disabled, phase, stimulus.kind]);

  // =========================================================================
  // CORSI SPATIAL SPAN Playback -> Recall
  // =========================================================================
  useEffect(() => {
    if (disabled || phase !== 'running' || stimulus.kind !== 'spatial_span') return;
    const timer = window.setTimeout(() => {
      if (stepIdx + 1 >= stimulus.sequence.length) {
        setPhase('recall');
      } else {
        setPhase('isi');
      }
    }, stimulus.stepDurationMs);
    return () => window.clearTimeout(timer);
  }, [disabled, phase, stimulus, stepIdx]);

  useEffect(() => {
    if (disabled || phase !== 'isi' || stimulus.kind !== 'spatial_span') return;
    const timer = window.setTimeout(() => {
      setStepIdx((prev) => prev + 1);
      setPhase('running');
    }, 220);
    return () => window.clearTimeout(timer);
  }, [disabled, phase, stimulus.kind]);

  // =========================================================================
  // Keyboard Shortcuts
  // =========================================================================
  useEffect(() => {
    if (disabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (phase === 'ready' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleBeginTrial();
        return;
      }

      if (phase === 'study' && stimulus.kind === 'memory_updating' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        setStepIdx(0);
        setPhase('running');
        return;
      }

      if (phase === 'verify' && (stimulus.kind === 'operation_span' || stimulus.kind === 'symmetry_span')) {
        if (e.key === 't' || e.key === 'T' || e.key === 'y' || e.key === 'Y' || e.key === 'ArrowLeft') {
          e.preventDefault();
          handleComplexVerify(true);
        } else if (e.key === 'f' || e.key === 'F' || e.key === 'n' || e.key === 'N' || e.key === 'ArrowRight') {
          e.preventDefault();
          handleComplexVerify(false);
        }
        return;
      }

      if (phase === 'running' && stimulus.kind === 'n_back' && stepIdx >= stimulus.n) {
        if (e.key === ' ' || e.key === 'm' || e.key === 'M' || e.key === 'ArrowLeft') {
          e.preventDefault();
          handleNBackChoice(true);
        } else if (e.key === 'n' || e.key === 'N' || e.key === 'ArrowRight') {
          e.preventDefault();
          handleNBackChoice(false);
        }
        return;
      }

      if (phase === 'recall' && stimulus.kind === 'memory_updating') {
        if (e.key >= '1' && e.key <= '9') {
          e.preventDefault();
          const digit = Number(e.key);
          setMuRecalled((prev) => {
            const next = [...prev];
            next[muActiveBox] = digit;
            return next;
          });
          setMuActiveBox((prev) => Math.min(stimulus.boxCount - 1, prev + 1));
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          setMuRecalled((prev) => {
            const next = [...prev];
            next[muActiveBox] = null;
            return next;
          });
          setMuActiveBox((prev) => Math.max(0, prev - 1));
        } else if (e.key === 'Enter' && muRecalled.every((v) => v !== null)) {
          e.preventDefault();
          emitComplete(scoreMemoryUpdating(stimulus, muRecalled));
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    disabled,
    phase,
    stimulus,
    stepIdx,
    muActiveBox,
    muRecalled,
    handleBeginTrial,
    handleComplexVerify,
    handleNBackChoice,
    emitComplete,
  ]);

  // =========================================================================
  // RENDERING
  // =========================================================================

  if (phase === 'ready') {
    const specLine =
      stimulus.kind === 'operation_span'
        ? `Set Size k = ${stimulus.setSize} · Adaptive Timeout ${(adaptiveTimeoutMs / 1000).toFixed(1)}s (μ + 2.5σ)`
        : stimulus.kind === 'symmetry_span'
          ? `Set Size k = ${stimulus.setSize} · 8×8 Symmetry + 4×4 Grid · Timeout ${(adaptiveTimeoutMs / 1000).toFixed(1)}s`
          : stimulus.kind === 'n_back'
            ? `${stimulus.n}-Back Continuous Stream · ${stimulus.sequenceLength} items · Includes (N±1) Lures`
            : stimulus.kind === 'memory_updating'
              ? `${stimulus.boxCount} Spatial Frames · ${stimulus.operations.length} Sequential Updates`
              : `${stimulus.direction === 'backward' ? 'Backward (Reverse)' : 'Forward'} Corsi Span · ${stimulus.sequence.length} Blocks`;

    return (
      <div
        data-testid="wm-ready-stage"
        className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-6 py-10 flex flex-col items-center justify-center text-center gap-4 min-h-[290px]"
      >
        <div className="space-y-1.5 max-w-md">
          <p className="font-mono text-xs font-semibold text-blue-700 tabular-nums">{specLine}</p>
          <p className="text-sm text-slate-700 leading-relaxed">{item.prompt}</p>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={handleBeginTrial}
          className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <Play className="w-4 h-4" aria-hidden="true" />
          Begin Trial
        </button>
        <span className="text-xs text-slate-400">Press Space or Enter when ready</span>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 1A. OPERATION SPAN ACTIVE UI
  // -------------------------------------------------------------------------
  if (stimulus.kind === 'operation_span') {
    if (phase === 'verify') {
      const step = stimulus.steps[stepIdx];
      return (
        <div className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-5 py-8 flex flex-col items-center justify-center gap-5 min-h-[290px]">
          <div className="w-full max-w-md flex items-center justify-between text-xs font-mono text-slate-500">
            <span>{`Equation ${stepIdx + 1} of ${stimulus.setSize}`}</span>
            <span className="tabular-nums">{`Timeout ${(adaptiveTimeoutMs / 1000).toFixed(1)}s`}</span>
          </div>
          <div className="w-full max-w-md h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className={`h-full transition-transform duration-75 origin-left ${
                verifyRemainingPct < 25 ? 'bg-rose-600' : 'bg-blue-700'
              }`}
              style={{ transform: `scaleX(${verifyRemainingPct / 100})` }}
            />
          </div>

          <div
            data-testid="ospan-equation"
            className="bg-white border border-slate-200 rounded-xl px-8 py-6 text-center"
          >
            <p className="text-2xl sm:text-3xl font-mono font-bold tracking-tight text-slate-900 tabular-nums">
              {step.equation}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleComplexVerify(true)}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              True (T)
            </button>
            <button
              type="button"
              onClick={() => handleComplexVerify(false)}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              False (F)
            </button>
          </div>
        </div>
      );
    }

    if (phase === 'token') {
      const step = stimulus.steps[stepIdx];
      return (
        <div className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-5 py-10 flex flex-col items-center justify-center gap-3 min-h-[290px]">
          <span className="text-xs font-mono text-slate-500">
            {`Memorize Consonant ${stepIdx + 1} of ${stimulus.setSize}`}
          </span>
          {lastSpeedError && (
            <span className="text-xs font-mono font-semibold text-rose-700">
              Speed Error · Equation Timed Out
            </span>
          )}
          <div
            data-testid="ospan-token"
            className="w-24 h-24 rounded-xl bg-white border-2 border-blue-700 flex items-center justify-center font-mono text-5xl font-bold text-slate-900"
          >
            {step.token}
          </div>
        </div>
      );
    }

    // Recall phase for Operation Span
    const filledCount = recalledTokens.length;
    const canSubmit = filledCount === stimulus.setSize;
    return (
      <div className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-5 py-6 space-y-5 min-h-[290px]">
        <div className="text-center space-y-1">
          <p className="text-sm font-semibold text-slate-900">
            {`Recall all ${stimulus.setSize} consonants in exact serial order`}
          </p>
          <p className="text-xs text-slate-500">
            Click consonants below (use Blank if unsure of a position to preserve order for PCU scoring)
          </p>
        </div>

        {/* Serial Recall Slots */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {Array.from({ length: stimulus.setSize }, (_, idx) => {
            const val = recalledTokens[idx];
            const isEntered = idx < recalledTokens.length;
            return (
              <div
                key={idx}
                className={`w-11 h-12 rounded-lg border flex flex-col items-center justify-center font-mono ${
                  isEntered
                    ? 'bg-white border-blue-600 text-slate-900'
                    : idx === filledCount
                      ? 'bg-blue-50/60 border-blue-400 border-dashed text-blue-700'
                      : 'bg-white border-slate-200 text-slate-300'
                }`}
              >
                <span className="text-[9px] text-slate-400">{idx + 1}</span>
                <span className="text-base font-bold leading-tight">
                  {isEntered ? (val ?? '—') : ''}
                </span>
              </div>
            );
          })}
        </div>

        {/* 12-Consonant Recall Keypad */}
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-w-md mx-auto">
          {stimulus.recallPool.map((ch) => {
            const alreadyUsed = recalledTokens.includes(ch);
            return (
              <button
                key={ch}
                type="button"
                disabled={alreadyUsed || canSubmit}
                onClick={() => setRecalledTokens((prev) => [...prev, ch])}
                className={`h-11 rounded-lg border font-mono text-base font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  alreadyUsed
                    ? 'bg-slate-100 text-slate-300 border-slate-200 cursor-not-allowed'
                    : 'bg-white text-slate-900 border-slate-200 hover:border-blue-600 hover:bg-blue-50/40'
                }`}
              >
                {ch}
              </button>
            );
          })}
        </div>

        {/* Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/80">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={canSubmit}
              onClick={() => setRecalledTokens((prev) => [...prev, null])}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md disabled:opacity-40"
            >
              Blank Slot
            </button>
            <button
              type="button"
              disabled={filledCount === 0}
              onClick={() => setRecalledTokens((prev) => prev.slice(0, -1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md disabled:opacity-40"
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              Undo
            </button>
            <button
              type="button"
              disabled={filledCount === 0}
              onClick={() => setRecalledTokens([])}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 px-2 py-1.5 disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Clear
            </button>
          </div>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() =>
              emitComplete(
                scoreOperationSpan(stimulus, recalledTokens, procCorrect, speedErrors, procRts)
              )
            }
            className={`inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              canSubmit
                ? 'bg-blue-700 text-white hover:bg-blue-800'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            Confirm Recall
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 1B. SYMMETRY SPAN ACTIVE UI
  // -------------------------------------------------------------------------
  if (stimulus.kind === 'symmetry_span') {
    if (phase === 'verify') {
      const step = stimulus.steps[stepIdx];
      return (
        <div className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-5 py-6 flex flex-col items-center justify-center gap-4 min-h-[290px]">
          <div className="w-full max-w-md flex items-center justify-between text-xs font-mono text-slate-500">
            <span>{`Symmetry Check ${stepIdx + 1} of ${stimulus.setSize}`}</span>
            <span className="tabular-nums">{`Timeout ${(adaptiveTimeoutMs / 1000).toFixed(1)}s`}</span>
          </div>
          <div className="w-full max-w-md h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className={`h-full transition-transform duration-75 origin-left ${
                verifyRemainingPct < 25 ? 'bg-rose-600' : 'bg-blue-700'
              }`}
              style={{ transform: `scaleX(${verifyRemainingPct / 100})` }}
            />
          </div>

          <SymmetryGrid8x8Svg grid={step.grid} className="w-40 h-40" />

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleComplexVerify(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              Symmetrical (Y)
            </button>
            <button
              type="button"
              onClick={() => handleComplexVerify(false)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              Asymmetrical (N)
            </button>
          </div>
        </div>
      );
    }

    if (phase === 'token') {
      const step = stimulus.steps[stepIdx];
      return (
        <div className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-5 py-8 flex flex-col items-center justify-center gap-3 min-h-[290px]">
          <span className="text-xs font-mono text-slate-500">
            {`Memorize Cell Position ${stepIdx + 1} of ${stimulus.setSize}`}
          </span>
          {lastSpeedError && (
            <span className="text-xs font-mono font-semibold text-rose-700">
              Speed Error · Symmetry Check Timed Out
            </span>
          )}
          <SpatialGrid4x4 activeCell={step.targetCell} sizeClass="w-44 h-44" />
        </div>
      );
    }

    const canSubmit = recalledCells.length === stimulus.setSize;
    return (
      <div className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-5 py-6 flex flex-col items-center gap-4 min-h-[290px]">
        <div className="text-center space-y-1">
          <p className="text-sm font-semibold text-slate-900">
            {`Click the ${stimulus.setSize} highlighted squares in exact serial order`}
          </p>
          <p className="text-xs font-mono text-slate-500 tabular-nums">
            {`${recalledCells.length} / ${stimulus.setSize} positions selected`}
          </p>
        </div>

        <SpatialGrid4x4
          interactive
          numberedCells={recalledCells}
          sizeClass="w-48 h-48"
          onSelectCell={(cell) => {
            setRecalledCells((prev) => {
              const existingIdx = prev.findIndex(([r, c]) => r === cell[0] && c === cell[1]);
              if (existingIdx !== -1) {
                return prev.filter((_, i) => i !== existingIdx);
              }
              if (prev.length >= stimulus.setSize) return prev;
              return [...prev, cell];
            });
          }}
        />

        <div className="w-full flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/80">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={recalledCells.length === 0}
              onClick={() => setRecalledCells((prev) => prev.slice(0, -1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md disabled:opacity-40"
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              Undo
            </button>
            <button
              type="button"
              disabled={recalledCells.length === 0}
              onClick={() => setRecalledCells([])}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Clear
            </button>
          </div>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() =>
              emitComplete(
                scoreSymmetrySpan(stimulus, recalledCells, procCorrect, speedErrors, procRts)
              )
            }
            className={`inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              canSubmit
                ? 'bg-blue-700 text-white hover:bg-blue-800'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            Confirm Recall
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 2A. CONTINUOUS N-BACK ACTIVE UI
  // -------------------------------------------------------------------------
  if (stimulus.kind === 'n_back') {
    const currentStep = stimulus.steps[stepIdx];
    const isWarmup = stepIdx < stimulus.n;
    const isBlank = phase === 'isi';

    return (
      <div className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-5 py-7 flex flex-col items-center justify-center gap-5 min-h-[290px]">
        <div className="w-full max-w-md flex items-center justify-between text-xs font-mono text-slate-500">
          <span>{`${stimulus.n}-Back · Step ${Math.min(stimulus.sequenceLength, stepIdx + 1)} / ${stimulus.sequenceLength}`}</span>
          <span>{isWarmup ? 'Encoding Warmup' : 'Respond Match / No Match'}</span>
        </div>

        <div className="w-full max-w-md h-1.5 bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-700 transition-transform duration-75 origin-left"
            style={{ transform: `scaleX(${isBlank ? 0 : stepProgressPct / 100})` }}
          />
        </div>

        <div
          data-testid="nback-letter"
          className={`w-28 h-28 rounded-xl border-2 flex items-center justify-center font-mono text-5xl font-bold transition-colors ${
            isBlank
              ? 'bg-slate-100 border-slate-200 text-transparent'
              : nBackCurrentChoice === 'match'
                ? 'bg-blue-50 border-blue-700 text-blue-900'
                : nBackCurrentChoice === 'nomatch'
                  ? 'bg-slate-100 border-slate-400 text-slate-700'
                  : 'bg-white border-slate-300 text-slate-900'
          }`}
        >
          {isBlank ? '·' : currentStep?.letter}
        </div>

        {isWarmup ? (
          <p className="text-xs text-slate-500">
            {`Hold in memory — comparisons begin on Step ${stimulus.n + 1}`}
          </p>
        ) : (
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={isBlank || nBackCurrentChoice !== null}
              onClick={() => handleNBackChoice(true)}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              Match (Space)
            </button>
            <button
              type="button"
              disabled={isBlank || nBackCurrentChoice !== null}
              onClick={() => handleNBackChoice(false)}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              No Match (N)
            </button>
          </div>
        )}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 2B. OBERAUER MEMORY UPDATING ACTIVE UI
  // -------------------------------------------------------------------------
  if (stimulus.kind === 'memory_updating') {
    if (phase === 'study') {
      return (
        <div className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-5 py-7 flex flex-col items-center justify-center gap-5 min-h-[290px]">
          <div className="w-full max-w-md flex items-center justify-between text-xs font-mono text-slate-500">
            <span>Memorize Starting Frame Values</span>
            <span>{`${stimulus.boxCount} boxes`}</span>
          </div>
          <div className="w-full max-w-md h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-700 transition-transform duration-75 origin-left"
              style={{ transform: `scaleX(${stepProgressPct / 100})` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {stimulus.initialValues.map((val, idx) => (
              <div
                key={idx}
                className="w-16 h-20 rounded-xl bg-white border-2 border-slate-300 flex flex-col items-center justify-center font-mono"
              >
                <span className="text-[10px] text-slate-400">{`Box ${idx + 1}`}</span>
                <span className="text-3xl font-bold text-slate-900 tabular-nums">{val}</span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setStepIdx(0);
              setPhase('running');
            }}
            className="text-xs font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-4"
          >
            Start Updates Now
          </button>
        </div>
      );
    }

    if (phase === 'running' || phase === 'isi') {
      const op = stimulus.operations[stepIdx];
      const isBlank = phase === 'isi';
      return (
        <div className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-5 py-7 flex flex-col items-center justify-center gap-5 min-h-[290px]">
          <div className="w-full max-w-md flex items-center justify-between text-xs font-mono text-slate-500">
            <span>{`Update ${Math.min(stimulus.operations.length, stepIdx + 1)} of ${stimulus.operations.length}`}</span>
            <span>Update active box mentally</span>
          </div>
          <div className="w-full max-w-md h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-700 transition-transform duration-75 origin-left"
              style={{ transform: `scaleX(${isBlank ? 0 : stepProgressPct / 100})` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {Array.from({ length: stimulus.boxCount }, (_, idx) => {
              const isTarget = !isBlank && op && op.boxIndex === idx;
              return (
                <div
                  key={idx}
                  className={`w-16 h-20 rounded-xl border-2 flex flex-col items-center justify-center font-mono transition-colors ${
                    isTarget
                      ? 'bg-blue-700 border-blue-800 text-white'
                      : 'bg-white border-slate-200 text-slate-300'
                  }`}
                >
                  <span className={`text-[10px] ${isTarget ? 'text-blue-200' : 'text-slate-400'}`}>
                    {`Box ${idx + 1}`}
                  </span>
                  <span className="text-2xl font-bold tabular-nums">
                    {isTarget ? (op.delta > 0 ? `+${op.delta}` : `−${Math.abs(op.delta)}`) : '•'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // Recall phase for Memory Updating
    const canSubmit = muRecalled.every((v) => v !== null);
    return (
      <div className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-5 py-6 space-y-5 min-h-[290px]">
        <div className="text-center space-y-1">
          <p className="text-sm font-semibold text-slate-900">
            Enter the final digit (1–9) held in each spatial box
          </p>
          <p className="text-xs text-slate-500">
            Click a box or type digits 1–9 on your keyboard
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {muRecalled.map((val, idx) => {
            const isActive = muActiveBox === idx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setMuActiveBox(idx)}
                aria-label={`Box ${idx + 1}, current value ${val ?? 'empty'}`}
                className={`w-16 h-20 rounded-xl border-2 flex flex-col items-center justify-center font-mono transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isActive
                    ? 'bg-blue-50 border-blue-700 text-blue-900'
                    : val !== null
                      ? 'bg-white border-slate-400 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-400'
                }`}
              >
                <span className="text-[10px] text-slate-400">{`Box ${idx + 1}`}</span>
                <span className="text-3xl font-bold tabular-nums">{val ?? '?'}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-9 gap-1.5 max-w-md mx-auto">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                setMuRecalled((prev) => {
                  const next = [...prev];
                  next[muActiveBox] = d;
                  return next;
                });
                setMuActiveBox((prev) => Math.min(stimulus.boxCount - 1, prev + 1));
              }}
              className="h-10 rounded-md bg-white border border-slate-200 hover:border-blue-600 hover:bg-blue-50/40 font-mono text-sm font-bold text-slate-900 transition-colors"
            >
              {d}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-200/80">
          <button
            type="button"
            onClick={() => {
              setMuRecalled(Array(stimulus.boxCount).fill(null));
              setMuActiveBox(0);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Clear All
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => emitComplete(scoreMemoryUpdating(stimulus, muRecalled))}
            className={`inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              canSubmit
                ? 'bg-blue-700 text-white hover:bg-blue-800'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            Confirm Final Values
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 3. CORSI SPATIAL SPAN ACTIVE UI
  // -------------------------------------------------------------------------
  if (phase === 'running' || phase === 'isi') {
    const activeBlock = phase === 'running' ? stimulus.sequence[stepIdx] : null;
    return (
      <div className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-5 py-6 flex flex-col items-center justify-center gap-3 min-h-[290px]">
        <div className="w-full max-w-[340px] flex items-center justify-between text-xs font-mono text-slate-500">
          <span>{`Watch Sequence · Step ${Math.min(stimulus.sequence.length, stepIdx + 1)} / ${stimulus.sequence.length}`}</span>
          <span className="font-semibold text-slate-700">
            {stimulus.direction === 'backward' ? 'Recall Backward' : 'Recall Forward'}
          </span>
        </div>
        <CorsiBoard blocks={stimulus.blocks} activeBlockId={activeBlock} />
      </div>
    );
  }

  const canSubmitCorsi = corsiRecalled.length === stimulus.expectedOrder.length;
  return (
    <div className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-5 py-6 flex flex-col items-center gap-4 min-h-[290px]">
      <div className="text-center space-y-1">
        <p className="text-sm font-semibold text-slate-900">
          {stimulus.direction === 'backward'
            ? `Tap the ${stimulus.expectedOrder.length} blocks in REVERSE (backward) order`
            : `Tap the ${stimulus.expectedOrder.length} blocks in exact forward order`}
        </p>
        <p className="text-xs font-mono text-slate-500 tabular-nums">
          {`${corsiRecalled.length} / ${stimulus.expectedOrder.length} blocks selected`}
        </p>
      </div>

      <CorsiBoard
        blocks={stimulus.blocks}
        interactive
        selectedSequence={corsiRecalled}
        onTapBlock={(blockId) => {
          setCorsiRecalled((prev) => {
            if (prev.includes(blockId)) {
              return prev.filter((id) => id !== blockId);
            }
            if (prev.length >= stimulus.expectedOrder.length) return prev;
            return [...prev, blockId];
          });
        }}
      />

      <div className="w-full flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/80">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={corsiRecalled.length === 0}
            onClick={() => setCorsiRecalled((prev) => prev.slice(0, -1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md disabled:opacity-40"
          >
            <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
            Undo
          </button>
          <button
            type="button"
            disabled={corsiRecalled.length === 0}
            onClick={() => setCorsiRecalled([])}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Clear
          </button>
        </div>
        <button
          type="button"
          disabled={!canSubmitCorsi}
          onClick={() => emitComplete(scoreSpatialSpan(stimulus, corsiRecalled))}
          className={`inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            canSubmitCorsi
              ? 'bg-blue-700 text-white hover:bg-blue-800'
              : 'bg-slate-200 text-slate-400 cursor-not-allowed'
          }`}
        >
          Confirm Sequence
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
