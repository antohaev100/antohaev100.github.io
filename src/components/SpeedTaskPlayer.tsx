import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Play, X } from 'lucide-react';
import {
  quantizeToRefreshFrames,
  scoreChoiceRt,
  scoreInspectionTime,
  scoreSymbolDigit,
  scoreVisualMatching,
  stepInspectionStaircase,
  type InspectionStaircaseState,
} from '../engine/speedGenerator';
import type { SpeedItem, SpeedResponseSummary } from '../engine/types';
import {
  CodingGlyphSvg,
  LandoltRingSvg,
  PiInspectionSvg,
} from './SpeedStimulusPreview';

interface SpeedTaskPlayerProps {
  item: SpeedItem;
  refreshHz: number;
  disabled?: boolean;
  onComplete: (response: SpeedResponseSummary, elapsedMs: number) => void;
}

type PlayerPhase = 'ready' | 'active';
type InspectionSubPhase = 'fixation' | 'stimulus' | 'mask' | 'respond';
type ChoiceSubPhase = 'wait' | 'signal' | 'false_start' | 'feedback';

export function SpeedTaskPlayer({
  item,
  refreshHz,
  disabled = false,
  onComplete,
}: SpeedTaskPlayerProps) {
  const { stimulus } = item;

  const [phase, setPhase] = useState<PlayerPhase>('ready');
  const trialStartPerfRef = useRef<number>(0);
  const completedRef = useRef<boolean>(false);

  // ---- 1. Symbol-Digit Coding state ----
  const [sdIdx, setSdIdx] = useState(0);
  const [sdCorrect, setSdCorrect] = useState(0);
  const [sdErrors, setSdErrors] = useState(0);
  const [sdRemainingPct, setSdRemainingPct] = useState(100);
  const [sdRemainingSec, setSdRemainingSec] = useState(15);
  const [sdFlashState, setSdFlashState] = useState<'none' | 'ok' | 'err'>('none');
  const sdStartPerfRef = useRef<number>(0);
  const sdLastTapPerfRef = useRef<number>(0);
  const sdCorrectRef = useRef<number>(0);
  const sdErrorsRef = useRef<number>(0);
  const sdLatenciesRef = useRef<number[]>([]);

  // ---- 2. Visual Matching state ----
  const [vmRowIdx, setVmRowIdx] = useState(0);
  const [vmFlash, setVmFlash] = useState<'none' | 'ok' | 'err'>('none');
  const vmRowStartPerfRef = useRef<number>(0);
  const vmFlagsRef = useRef<boolean[]>([]);
  const vmLatenciesRef = useRef<number[]>([]);

  // ---- 3. Inspection Time (v-sync rAF) state ----
  const [itFlashIdx, setItFlashIdx] = useState(0);
  const [itSubPhase, setItSubPhase] = useState<InspectionSubPhase>('fixation');
  const [itStaircase, setItStaircase] = useState<InspectionStaircaseState>(() => ({
    currentExposureMs: stimulus.kind === 'inspection_time' ? stimulus.initialExposureMs : 83,
    consecutiveCorrect: 0,
    lastDirection: null,
    reversalsMs: [],
    historyExposuresMs: [],
    historyCorrect: [],
  }));
  const [itLastMeasuredMs, setItLastMeasuredMs] = useState<number | null>(null);
  const itRafRef = useRef<number | null>(null);

  // ---- 4. Hick Choice RT state ----
  const [crtStepIdx, setCrtStepIdx] = useState(0);
  const [crtSubPhase, setCrtSubPhase] = useState<ChoiceSubPhase>('wait');
  const [crtLastRtMs, setCrtLastRtMs] = useState<number | null>(null);
  const [crtFalseStarts, setCrtFalseStarts] = useState(0);
  const crtSignalPerfRef = useRef<number>(0);
  const crtFlagsRef = useRef<boolean[]>([]);
  const crtValidRtsRef = useRef<number[]>([]);
  const crtFalseStartsRef = useRef<number>(0);

  // Reset all state when item changes
  useEffect(() => {
    completedRef.current = false;
    setPhase('ready');

    setSdIdx(0);
    setSdCorrect(0);
    setSdErrors(0);
    setSdRemainingPct(100);
    setSdRemainingSec(stimulus.kind === 'symbol_digit' ? stimulus.windowSec : 15);
    setSdFlashState('none');
    sdCorrectRef.current = 0;
    sdErrorsRef.current = 0;
    sdLatenciesRef.current = [];

    setVmRowIdx(0);
    setVmFlash('none');
    vmFlagsRef.current = [];
    vmLatenciesRef.current = [];

    setItFlashIdx(0);
    setItSubPhase('fixation');
    setItLastMeasuredMs(null);
    setItStaircase({
      currentExposureMs:
        stimulus.kind === 'inspection_time'
          ? quantizeToRefreshFrames(stimulus.initialExposureMs, refreshHz)
          : 83,
      consecutiveCorrect: 0,
      lastDirection: null,
      reversalsMs: [],
      historyExposuresMs: [],
      historyCorrect: [],
    });

    setCrtStepIdx(0);
    setCrtSubPhase('wait');
    setCrtLastRtMs(null);
    setCrtFalseStarts(0);
    crtFlagsRef.current = [];
    crtValidRtsRef.current = [];
    crtFalseStartsRef.current = 0;

    return () => {
      if (itRafRef.current !== null) {
        cancelAnimationFrame(itRafRef.current);
      }
    };
  }, [item.id, stimulus, refreshHz]);

  const emitComplete = useCallback(
    (summary: SpeedResponseSummary) => {
      if (completedRef.current) return;
      completedRef.current = true;
      const elapsed = Math.max(500, Math.round(performance.now() - trialStartPerfRef.current));
      onComplete(summary, elapsed);
    },
    [onComplete]
  );

  const handleBeginTrial = useCallback(() => {
    if (disabled || phase !== 'ready') return;
    const now = performance.now();
    trialStartPerfRef.current = now;
    if (stimulus.kind === 'symbol_digit') {
      sdStartPerfRef.current = now;
      sdLastTapPerfRef.current = now;
    } else if (stimulus.kind === 'visual_matching') {
      vmRowStartPerfRef.current = now;
    } else if (stimulus.kind === 'inspection_time') {
      setItFlashIdx(0);
      setItSubPhase('fixation');
    } else if (stimulus.kind === 'choice_rt') {
      setCrtStepIdx(0);
      setCrtSubPhase('wait');
    }
    setPhase('active');
  }, [disabled, phase, stimulus.kind]);

  // Space / Enter on ready screen
  useEffect(() => {
    if (disabled || phase !== 'ready') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleBeginTrial();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabled, phase, handleBeginTrial]);

  // =========================================================================
  // 1. SYMBOL-DIGIT CODING Timer & Input Handler
  // =========================================================================
  useEffect(() => {
    if (disabled || phase !== 'active' || stimulus.kind !== 'symbol_digit') return;
    const windowMs = stimulus.windowSec * 1000;
    const start = sdStartPerfRef.current;

    const timer = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const rem = Math.max(0, windowMs - elapsed);
      setSdRemainingPct((rem / windowMs) * 100);
      setSdRemainingSec(Math.ceil(rem / 1000));
      if (elapsed >= windowMs) {
        window.clearInterval(timer);
        const summary = scoreSymbolDigit(
          stimulus,
          sdCorrectRef.current,
          sdErrorsRef.current,
          windowMs,
          sdLatenciesRef.current
        );
        emitComplete(summary);
      }
    }, 60);

    return () => window.clearInterval(timer);
  }, [disabled, phase, stimulus, emitComplete]);

  const handleSymbolDigitInput = useCallback(
    (digit: number) => {
      if (disabled || phase !== 'active' || stimulus.kind !== 'symbol_digit') return;
      if (completedRef.current) return;

      const now = performance.now();
      const tapLatency = Math.max(80, Math.round(now - sdLastTapPerfRef.current));
      sdLastTapPerfRef.current = now;

      const expected = stimulus.expectedDigits[sdIdx];
      if (digit === expected) {
        sdCorrectRef.current += 1;
        sdLatenciesRef.current.push(tapLatency);
        setSdCorrect(sdCorrectRef.current);
        setSdFlashState('ok');
      } else {
        sdErrorsRef.current += 1;
        setSdErrors(sdErrorsRef.current);
        setSdFlashState('err');
      }
      window.setTimeout(() => setSdFlashState('none'), 120);

      const nextIdx = sdIdx + 1;
      if (nextIdx >= stimulus.stream.length) {
        const elapsed = Math.max(1000, now - sdStartPerfRef.current);
        emitComplete(
          scoreSymbolDigit(
            stimulus,
            sdCorrectRef.current,
            sdErrorsRef.current,
            elapsed,
            sdLatenciesRef.current
          )
        );
      } else {
        setSdIdx(nextIdx);
      }
    },
    [disabled, phase, stimulus, sdIdx, emitComplete]
  );

  useEffect(() => {
    if (disabled || phase !== 'active' || stimulus.kind !== 'symbol_digit') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        handleSymbolDigitInput(Number(e.key));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabled, phase, stimulus.kind, handleSymbolDigitInput]);

  // =========================================================================
  // 2. VISUAL MATCHING Input Handler
  // =========================================================================
  const handleVisualMatchAnswer = useCallback(
    (saysPresent: boolean) => {
      if (disabled || phase !== 'active' || stimulus.kind !== 'visual_matching') return;
      if (completedRef.current) return;

      const now = performance.now();
      const rowLatency = Math.max(150, Math.round(now - vmRowStartPerfRef.current));
      vmRowStartPerfRef.current = now;

      const currentRow = stimulus.rows[vmRowIdx];
      const ok = saysPresent === currentRow.isTargetPresent;
      vmFlagsRef.current.push(ok);
      vmLatenciesRef.current.push(rowLatency);
      setVmFlash(ok ? 'ok' : 'err');
      window.setTimeout(() => setVmFlash('none'), 120);

      const nextRow = vmRowIdx + 1;
      if (nextRow >= stimulus.rowCount) {
        emitComplete(
          scoreVisualMatching(stimulus, vmFlagsRef.current, vmLatenciesRef.current)
        );
      } else {
        setVmRowIdx(nextRow);
      }
    },
    [disabled, phase, stimulus, vmRowIdx, emitComplete]
  );

  useEffect(() => {
    if (disabled || phase !== 'active' || stimulus.kind !== 'visual_matching') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'y' || k === 'j' || e.key === 'ArrowLeft') {
        e.preventDefault();
        handleVisualMatchAnswer(true);
      } else if (k === 'n' || k === 'k' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleVisualMatchAnswer(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabled, phase, stimulus.kind, handleVisualMatchAnswer]);

  // =========================================================================
  // 3. INSPECTION TIME — V-Sync requestAnimationFrame Loop
  // =========================================================================
  useEffect(() => {
    if (disabled || phase !== 'active' || stimulus.kind !== 'inspection_time') return;
    if (itSubPhase === 'respond') return;

    const targetDurationMs =
      itSubPhase === 'fixation'
        ? stimulus.fixationMs
        : itSubPhase === 'stimulus'
          ? quantizeToRefreshFrames(itStaircase.currentExposureMs, refreshHz)
          : stimulus.maskMs;

    let startTs: number | null = null;
    let cancelled = false;

    const tick = (ts: number) => {
      if (cancelled) return;
      if (startTs === null) startTs = ts;
      const elapsed = ts - startTs;
      // Subtract half a frame quantum so v-sync flips closest to target duration
      const halfFrame = 500 / Math.max(30, refreshHz);
      if (elapsed + halfFrame >= targetDurationMs) {
        if (itSubPhase === 'fixation') {
          setItSubPhase('stimulus');
        } else if (itSubPhase === 'stimulus') {
          setItLastMeasuredMs(Math.round(elapsed));
          setItSubPhase('mask');
        } else if (itSubPhase === 'mask') {
          setItSubPhase('respond');
        }
        return;
      }
      itRafRef.current = requestAnimationFrame(tick);
    };

    itRafRef.current = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      if (itRafRef.current !== null) cancelAnimationFrame(itRafRef.current);
    };
  }, [disabled, phase, stimulus, itSubPhase, itStaircase.currentExposureMs, refreshHz]);

  const handleInspectionAnswer = useCallback(
    (side: 'left' | 'right') => {
      if (
        disabled ||
        phase !== 'active' ||
        stimulus.kind !== 'inspection_time' ||
        itSubPhase !== 'respond'
      ) {
        return;
      }

      const currentFlash = stimulus.flashes[itFlashIdx];
      const wasCorrect = side === currentFlash.longerSide;
      const frameQuantumStep = quantizeToRefreshFrames(stimulus.stepMs, refreshHz);
      const minQ = quantizeToRefreshFrames(stimulus.minExposureMs, refreshHz);
      const nextState = stepInspectionStaircase(
        itStaircase,
        wasCorrect,
        frameQuantumStep,
        minQ,
        stimulus.maxExposureMs
      );
      setItStaircase(nextState);

      const nextFlashIdx = itFlashIdx + 1;
      if (nextFlashIdx >= stimulus.flashCount) {
        emitComplete(scoreInspectionTime(stimulus, nextState, refreshHz));
      } else {
        setItFlashIdx(nextFlashIdx);
        setItSubPhase('fixation');
      }
    },
    [disabled, phase, stimulus, itSubPhase, itFlashIdx, itStaircase, refreshHz, emitComplete]
  );

  useEffect(() => {
    if (
      disabled ||
      phase !== 'active' ||
      stimulus.kind !== 'inspection_time' ||
      itSubPhase !== 'respond'
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.key === 'ArrowLeft' || k === 'a' || k === 'l') {
        e.preventDefault();
        handleInspectionAnswer('left');
      } else if (e.key === 'ArrowRight' || k === 'd' || k === 'r') {
        e.preventDefault();
        handleInspectionAnswer('right');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabled, phase, stimulus.kind, itSubPhase, handleInspectionAnswer]);

  // =========================================================================
  // 4. HICK CHOICE REACTION TIME Foreperiod & Input Handler
  // =========================================================================
  useEffect(() => {
    if (disabled || phase !== 'active' || stimulus.kind !== 'choice_rt') return;

    if (crtSubPhase === 'wait') {
      const step = stimulus.steps[crtStepIdx];
      const timer = window.setTimeout(() => {
        crtSignalPerfRef.current = performance.now();
        setCrtSubPhase('signal');
      }, step.foreperiodMs);
      return () => window.clearTimeout(timer);
    }

    if (crtSubPhase === 'false_start') {
      const timer = window.setTimeout(() => {
        setCrtSubPhase('wait');
      }, 650);
      return () => window.clearTimeout(timer);
    }

    if (crtSubPhase === 'feedback') {
      const timer = window.setTimeout(() => {
        const nextIdx = crtStepIdx + 1;
        if (nextIdx >= stimulus.stepCount) {
          emitComplete(
            scoreChoiceRt(
              stimulus,
              crtFlagsRef.current,
              crtValidRtsRef.current,
              crtFalseStartsRef.current
            )
          );
        } else {
          setCrtStepIdx(nextIdx);
          setCrtSubPhase('wait');
        }
      }, 280);
      return () => window.clearTimeout(timer);
    }
  }, [disabled, phase, stimulus, crtStepIdx, crtSubPhase, emitComplete]);

  const handleChoiceSlotPress = useCallback(
    (slotIdx: number) => {
      if (disabled || phase !== 'active' || stimulus.kind !== 'choice_rt') return;
      if (completedRef.current) return;

      if (crtSubPhase === 'wait') {
        crtFalseStartsRef.current += 1;
        setCrtFalseStarts(crtFalseStartsRef.current);
        setCrtLastRtMs(null);
        setCrtSubPhase('false_start');
        return;
      }

      if (crtSubPhase !== 'signal') return;

      const rtMs = Math.round(performance.now() - crtSignalPerfRef.current);
      if (rtMs < 120) {
        crtFalseStartsRef.current += 1;
        setCrtFalseStarts(crtFalseStartsRef.current);
        setCrtLastRtMs(rtMs);
        setCrtSubPhase('false_start');
        return;
      }

      const expectedSlot = stimulus.steps[crtStepIdx].targetSlot;
      const ok = slotIdx === expectedSlot;
      crtFlagsRef.current.push(ok);
      if (ok) {
        crtValidRtsRef.current.push(rtMs);
      }
      setCrtLastRtMs(rtMs);
      setCrtSubPhase('feedback');
    },
    [disabled, phase, stimulus, crtSubPhase, crtStepIdx]
  );

  useEffect(() => {
    if (disabled || phase !== 'active' || stimulus.kind !== 'choice_rt') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (stimulus.choiceCount === 2) {
        if (k === 'f' || e.key === 'ArrowLeft' || k === '1') {
          e.preventDefault();
          handleChoiceSlotPress(0);
        } else if (k === 'j' || e.key === 'ArrowRight' || k === '2') {
          e.preventDefault();
          handleChoiceSlotPress(1);
        }
      } else {
        if (k === 'd' || k === '1') {
          e.preventDefault();
          handleChoiceSlotPress(0);
        } else if (k === 'f' || k === '2') {
          e.preventDefault();
          handleChoiceSlotPress(1);
        } else if (k === 'j' || k === '3') {
          e.preventDefault();
          handleChoiceSlotPress(2);
        } else if (k === 'k' || k === '4') {
          e.preventDefault();
          handleChoiceSlotPress(3);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabled, phase, stimulus, handleChoiceSlotPress]);

  // =========================================================================
  // RENDER: READY BRIEFING GATE
  // =========================================================================
  if (phase === 'ready') {
    const specLine =
      stimulus.kind === 'symbol_digit'
        ? `${stimulus.windowSec}s Timed Coding Sprint · 9 Orthogonal Glyphs · Target ≥${stimulus.targetCorrectCount} (${stimulus.targetRatePer90s}/90s)`
        : stimulus.kind === 'visual_matching'
          ? `${stimulus.rowCount} Landolt Search Rows · ${stimulus.distractorCount} Candidates/Row · Target ≤${stimulus.targetMedianMs} ms/row`
          : stimulus.kind === 'inspection_time'
            ? `${stimulus.flashCount} Backward-Masked Flashes · Start ${quantizeToRefreshFrames(stimulus.initialExposureMs, refreshHz)} ms @ ${refreshHz} Hz`
            : `${stimulus.choiceCount}-Choice Hick RT (${stimulus.bits} bit${stimulus.bits > 1 ? 's' : ''}) · ${stimulus.stepCount} Flashes · Target ≤${stimulus.targetMedianRtMs} ms`;

    return (
      <div className="min-h-[370px] flex flex-col items-center justify-center text-center px-4 py-8 border border-slate-200 rounded-lg bg-slate-50/40 space-y-5">
        <div className="space-y-2 max-w-lg">
          <p className="text-xs font-mono text-slate-500">{specLine}</p>
          <p className="text-sm sm:text-base text-slate-800 font-medium leading-relaxed">
            {item.prompt}
          </p>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={handleBeginTrial}
          className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50"
        >
          <Play className="w-4 h-4 fill-current" aria-hidden="true" />
          Begin Trial
        </button>

        <span className="text-xs text-slate-500 font-mono">
          Press Space or Enter when ready
        </span>
      </div>
    );
  }

  // =========================================================================
  // RENDER 1: SYMBOL-DIGIT CODING (SDMT — Gs)
  // =========================================================================
  if (stimulus.kind === 'symbol_digit') {
    const currentGlyph = stimulus.stream[sdIdx];
    const upcoming = stimulus.stream.slice(sdIdx + 1, sdIdx + 4);

    return (
      <div className="min-h-[370px] flex flex-col justify-between px-4 py-5 border border-slate-200 rounded-lg bg-white space-y-5">
        {/* Countdown & live throughput bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-slate-600">
            <span>{`Correct: ${sdCorrect} · Errors: ${sdErrors}`}</span>
            <span className="tabular-nums font-semibold text-slate-900">
              {`${sdRemainingSec}s remaining`}
            </span>
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-[width] duration-75 ${
                sdRemainingPct < 20 ? 'bg-amber-600' : 'bg-blue-700'
              }`}
              style={{ width: `${sdRemainingPct}%` }}
            />
          </div>
        </div>

        {/* Dynamic 9-Symbol Legend Key */}
        <div
          aria-label="Symbol-Digit Key"
          className="grid grid-cols-9 gap-1 sm:gap-1.5 bg-slate-50 border border-slate-200 rounded-lg p-2"
        >
          {stimulus.keyMap.map((entry) => (
            <div
              key={entry.digit}
              className="bg-white border border-slate-200/80 rounded py-1.5 flex flex-col items-center justify-center"
            >
              <CodingGlyphSvg glyph={entry.glyph} className="w-6 h-6 sm:w-7 sm:h-7" />
              <span className="mt-1 text-xs font-mono font-bold tabular-nums text-slate-800">
                {entry.digit}
              </span>
            </div>
          ))}
        </div>

        {/* Active Glyph + Upcoming Queue */}
        <div className="flex items-center justify-center gap-3 py-1">
          <div
            className={`w-20 h-20 rounded-xl border-2 flex items-center justify-center transition-colors ${
              sdFlashState === 'ok'
                ? 'border-emerald-500 bg-emerald-50/40'
                : sdFlashState === 'err'
                  ? 'border-rose-500 bg-rose-50/40'
                  : 'border-blue-700 bg-blue-50/30'
            }`}
          >
            <CodingGlyphSvg glyph={currentGlyph} className="w-12 h-12" />
          </div>
          <div className="flex items-center gap-2 opacity-45">
            {upcoming.map((g, i) => (
              <div
                key={`${sdIdx}-${i}`}
                className="w-12 h-12 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center"
              >
                <CodingGlyphSvg glyph={g} className="w-7 h-7" />
              </div>
            ))}
          </div>
        </div>

        {/* 1-9 Digit Response Keypad */}
        <div className="space-y-1.5">
          <div className="grid grid-cols-9 gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleSymbolDigitInput(digit)}
                className="h-11 rounded-md border border-slate-300 bg-white hover:bg-blue-50 hover:border-blue-600 active:bg-blue-700 active:text-white font-mono text-base font-bold tabular-nums text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {digit}
              </button>
            ))}
          </div>
          <p className="text-center text-[11px] font-mono text-slate-500">
            Press keys 1–9 or tap the matching digit above
          </p>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER 2: VISUAL MATCHING & CANCELLATION (Landolt Rings — Gs)
  // =========================================================================
  if (stimulus.kind === 'visual_matching') {
    const row = stimulus.rows[vmRowIdx];
    const progressPct = Math.round((vmRowIdx / stimulus.rowCount) * 100);

    return (
      <div className="min-h-[370px] flex flex-col justify-between px-4 py-6 border border-slate-200 rounded-lg bg-white space-y-6">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-slate-500">
            <span>{`Row ${vmRowIdx + 1} of ${stimulus.rowCount}`}</span>
            <span>{`Target ceiling ≤ ${stimulus.targetMedianMs} ms/row`}</span>
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-700 transition-[width] duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Target vs Candidate Search Array */}
        <div
          className={`flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6 p-5 rounded-xl border transition-colors ${
            vmFlash === 'ok'
              ? 'border-emerald-300 bg-emerald-50/30'
              : vmFlash === 'err'
                ? 'border-rose-300 bg-rose-50/30'
                : 'border-slate-200 bg-slate-50/50'
          }`}
        >
          <div className="flex flex-col items-center sm:pr-6 sm:border-r border-slate-200">
            <span className="text-[11px] font-mono font-semibold text-blue-700 mb-1.5">
              Target
            </span>
            <div className="w-16 h-16 rounded-lg bg-white border-2 border-blue-700 flex items-center justify-center">
              <LandoltRingSvg spec={row.target} className="w-12 h-12" highlight />
            </div>
          </div>

          <div className="flex flex-col items-center">
            <span className="text-[11px] font-mono text-slate-500 mb-1.5">
              Search Array
            </span>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {row.candidates.map((cand, idx) => (
                <div
                  key={idx}
                  className="w-16 h-16 rounded-lg bg-white border border-slate-200 flex items-center justify-center"
                >
                  <LandoltRingSvg spec={cand} className="w-12 h-12" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Present / Absent Controls */}
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => handleVisualMatchAnswer(true)}
            className="inline-flex items-center justify-center gap-2 min-w-[152px] px-5 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            Present (Y)
          </button>
          <button
            type="button"
            onClick={() => handleVisualMatchAnswer(false)}
            className="inline-flex items-center justify-center gap-2 min-w-[152px] px-5 py-3 text-sm font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            Absent (N)
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER 3: VISUAL INSPECTION TIME (Backward-Masked Pi-Figure — Gt)
  // =========================================================================
  if (stimulus.kind === 'inspection_time') {
    const currentFlash = stimulus.flashes[itFlashIdx];
    const quantizedMs = quantizeToRefreshFrames(itStaircase.currentExposureMs, refreshHz);
    const frameCount = Math.max(1, Math.round(quantizedMs / (1000 / Math.max(30, refreshHz))));

    return (
      <div className="min-h-[370px] flex flex-col justify-between px-4 py-6 border border-slate-200 rounded-lg bg-white space-y-5">
        <div className="flex items-center justify-between text-xs font-mono text-slate-500">
          <span>{`Flash ${itFlashIdx + 1} of ${stimulus.flashCount} · 2-Down / 1-Up PEST`}</span>
          <span className="tabular-nums">
            {`Exposure: ${quantizedMs} ms (${frameCount}f @ ${refreshHz} Hz)`}
          </span>
        </div>

        {/* Central Stimulus / Mask Viewport */}
        <div className="flex-1 flex flex-col items-center justify-center">
          <div className="w-56 h-48 rounded-xl border border-slate-200 bg-slate-50/40 flex items-center justify-center">
            <PiInspectionSvg
              mode={itSubPhase === 'respond' ? 'blank' : itSubPhase}
              longerSide={currentFlash.longerSide}
              legRatio={stimulus.legRatio}
              className="w-44 h-44"
            />
          </div>
          <p className="mt-2.5 text-xs font-mono text-slate-500 h-4">
            {itSubPhase === 'fixation'
              ? 'Focus on the fixation cross…'
              : itSubPhase === 'stimulus'
                ? 'Flash'
                : itSubPhase === 'mask'
                  ? 'Mask'
                  : `Which leg was longer?${itLastMeasuredMs !== null ? ` (actual v-sync: ${itLastMeasuredMs} ms)` : ''}`}
          </p>
        </div>

        {/* Unspeeded 2AFC Left / Right Decision */}
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={itSubPhase !== 'respond'}
            onClick={() => handleInspectionAnswer('left')}
            className="min-w-[160px] px-5 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Left Longer (←)
          </button>
          <button
            type="button"
            disabled={itSubPhase !== 'respond'}
            onClick={() => handleInspectionAnswer('right')}
            className="min-w-[160px] px-5 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Right Longer (→)
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER 4: HICK CHOICE REACTION TIME (Gt)
  // =========================================================================
  const keys = stimulus.choiceCount === 2 ? ['F', 'J'] : ['D', 'F', 'J', 'K'];
  const activeSlot = stimulus.steps[crtStepIdx].targetSlot;

  return (
    <div className="min-h-[370px] flex flex-col justify-between px-4 py-6 border border-slate-200 rounded-lg bg-white space-y-6">
      <div className="flex items-center justify-between text-xs font-mono text-slate-500">
        <span>{`Signal ${crtStepIdx + 1} of ${stimulus.stepCount} · ${stimulus.choiceCount}-Choice (${stimulus.bits} bit${stimulus.bits > 1 ? 's' : ''})`}</span>
        <span className="tabular-nums">
          {crtFalseStarts > 0 ? `Premature: ${crtFalseStarts}` : `Target ≤ ${stimulus.targetMedianRtMs} ms`}
        </span>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-5">
        <div
          className={`grid ${
            stimulus.choiceCount === 2 ? 'grid-cols-2 max-w-xs' : 'grid-cols-4 max-w-md'
          } gap-3 w-full`}
        >
          {keys.map((keyLabel, idx) => {
            const isLit = crtSubPhase === 'signal' && idx === activeSlot;
            return (
              <button
                key={keyLabel}
                type="button"
                onClick={() => handleChoiceSlotPress(idx)}
                className={`h-24 rounded-xl border-2 flex flex-col items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isLit
                    ? 'bg-blue-700 border-blue-700 text-white'
                    : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                <span className="font-mono text-2xl font-bold">{keyLabel}</span>
                <span className={`text-[10px] font-mono mt-1 ${isLit ? 'text-blue-100' : 'text-slate-400'}`}>
                  {`Key ${idx + 1}`}
                </span>
              </button>
            );
          })}
        </div>

        <p
          className={`text-xs font-mono h-5 ${
            crtSubPhase === 'false_start'
              ? 'text-amber-700 font-semibold'
              : crtSubPhase === 'signal'
                ? 'text-blue-700 font-semibold'
                : 'text-slate-500'
          }`}
        >
          {crtSubPhase === 'wait'
            ? 'Wait for a box to illuminate…'
            : crtSubPhase === 'signal'
              ? 'Respond now!'
              : crtSubPhase === 'false_start'
                ? 'Too early (<120 ms) — wait for the blue illumination.'
                : crtLastRtMs !== null
                  ? `Recorded: ${crtLastRtMs} ms`
                  : 'Recorded'}
        </p>
      </div>

      <p className="text-center text-[11px] font-mono text-slate-500">
        {`Use keyboard ${keys.join(' / ')} (or 1–${stimulus.choiceCount}) or tap the illuminated box`}
      </p>
    </div>
  );
}
