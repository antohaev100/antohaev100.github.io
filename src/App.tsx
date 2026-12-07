import { useCallback, useEffect, useState } from 'react';
import { AdBanner } from './components/AdBanner';
import { AssessmentView } from './components/AssessmentView';
import { HistoryView } from './components/HistoryView';
import { IntroView } from './components/IntroView';
import { MethodologyView } from './components/MethodologyView';
import { ResultsView } from './components/ResultsView';
import { TopBar, type AppRoute } from './components/TopBar';
import { generateMatrixItem } from './engine/matrixGenerator';
import {
  computeMedian,
  createInitialEstimate,
  estimateAbilityEAP,
  selectNextTargetDifficulty,
} from './engine/psychometrics';
import type {
  AbilityEstimate,
  AssessmentLength,
  AssessmentMode,
  MatrixItem,
  SavedSession,
  TrialRecord,
} from './engine/types';

const STORAGE_KEY = 'matricat_history_v1';

function loadSavedSessions(): SavedSession[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistSessions(sessions: SavedSession[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions.slice(0, 30)));
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

function makeFreshSeed(salt: number): number {
  return (Date.now() ^ (salt * 2654435761)) >>> 0;
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>('intro');
  const [selectedLength, setSelectedLength] = useState<AssessmentLength>(18);
  const [selectedMode, setSelectedMode] = useState<AssessmentMode>('standard');

  // Active assessment session state
  const [isActive, setIsActive] = useState<boolean>(false);
  const [sessionLength, setSessionLength] = useState<AssessmentLength>(18);
  const [sessionMode, setSessionMode] = useState<AssessmentMode>('standard');
  const [currentItem, setCurrentItem] = useState<MatrixItem | null>(null);
  const [trials, setTrials] = useState<TrialRecord[]>([]);
  const [estimate, setEstimate] = useState<AbilityEstimate>(() => createInitialEstimate());
  const [lastIqDelta, setLastIqDelta] = useState<number | null>(null);
  const [pendingReviewTrial, setPendingReviewTrial] = useState<TrialRecord | null>(null);

  // Completed history
  const [history, setHistory] = useState<SavedSession[]>(() => loadSavedSessions());

  const startSession = useCallback(
    (lengthOverride?: AssessmentLength, modeOverride?: AssessmentMode) => {
      const len = lengthOverride ?? selectedLength;
      const mode = modeOverride ?? selectedMode;
      const initialEst = createInitialEstimate();
      const firstTargetDifficulty = selectNextTargetDifficulty(initialEst.theta, []);
      const firstItem = generateMatrixItem(firstTargetDifficulty, makeFreshSeed(1));

      setSessionLength(len);
      setSessionMode(mode);
      setEstimate(initialEst);
      setTrials([]);
      setLastIqDelta(null);
      setPendingReviewTrial(null);
      setCurrentItem(firstItem);
      setIsActive(true);
      setRoute('assessment');
    },
    [selectedLength, selectedMode]
  );

  // Support ?autostart=1 (& optional ?mode=practice&length=12) for fast launch & verification
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const modeParam = params.get('mode') === 'practice' ? 'practice' : 'standard';
      const lenRaw = Number(params.get('length'));
      const lenParam: AssessmentLength =
        lenRaw === 12 || lenRaw === 18 || lenRaw === 24 ? lenRaw : 18;
      setSelectedMode(modeParam);
      setSelectedLength(lenParam);
      startSession(lenParam, modeParam);
    }
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finalizeSession = useCallback(
    (finalTrials: TrialRecord[], finalEst: AbilityEstimate, mode: AssessmentMode, total: number) => {
      setIsActive(false);
      setPendingReviewTrial(null);
      setRoute('results');

      if (finalTrials.length > 0) {
        const record: SavedSession = {
          id: `sess-${Date.now().toString(36)}`,
          completedAt: new Date().toISOString(),
          mode,
          totalItems: total,
          answeredItems: finalTrials.length,
          correctCount: finalTrials.filter((t) => t.isCorrect).length,
          finalEstimate: finalEst,
          medianTimeMs: computeMedian(finalTrials.map((t) => t.responseTimeMs)),
          trials: finalTrials.map((t) => ({
            trialNumber: t.trialNumber,
            tier: t.item.tier,
            difficulty: t.item.difficulty,
            ruleFamily: t.item.ruleFamily,
            isCorrect: t.isCorrect,
            iqAfter: t.iqAfter,
            responseTimeMs: t.responseTimeMs,
          })),
        };
        setHistory((prev) => {
          const next = [record, ...prev];
          persistSessions(next);
          return next;
        });
      }
    },
    []
  );

  const handleSubmitAnswer = useCallback(
    (selectedIndex: number, elapsedMs: number) => {
      if (!currentItem || pendingReviewTrial) return;

      const isCorrect = selectedIndex === currentItem.correctIndex;
      const observations = [
        ...trials.map((t) => ({
          a: t.item.discrimination,
          b: t.item.difficulty,
          c: t.item.guessing,
          isCorrect: t.isCorrect,
        })),
        {
          a: currentItem.discrimination,
          b: currentItem.difficulty,
          c: currentItem.guessing,
          isCorrect,
        },
      ];

      const nextEstimate = estimateAbilityEAP(observations);
      const trialRecord: TrialRecord = {
        trialNumber: trials.length + 1,
        item: currentItem,
        selectedIndex,
        isCorrect,
        responseTimeMs: elapsedMs,
        thetaBefore: estimate.theta,
        thetaAfter: nextEstimate.theta,
        seAfter: nextEstimate.se,
        iqBefore: estimate.iq,
        iqAfter: nextEstimate.iq,
        percentileAfter: nextEstimate.percentile,
      };

      const nextTrials = [...trials, trialRecord];
      setTrials(nextTrials);
      setEstimate(nextEstimate);
      setLastIqDelta(nextEstimate.iq - estimate.iq);

      if (sessionMode === 'practice') {
        // Pause on current item to display the generative rules
        setPendingReviewTrial(trialRecord);
        return;
      }

      // Standard adaptive mode: immediately complete or generate next calibrated item
      if (nextTrials.length >= sessionLength) {
        finalizeSession(nextTrials, nextEstimate, sessionMode, sessionLength);
        return;
      }

      const nextTargetB = selectNextTargetDifficulty(
        nextEstimate.theta,
        nextTrials.map((t) => ({ isCorrect: t.isCorrect, difficulty: t.item.difficulty }))
      );
      const nextItem = generateMatrixItem(nextTargetB, makeFreshSeed(nextTrials.length + 1));
      setCurrentItem(nextItem);
    },
    [
      currentItem,
      pendingReviewTrial,
      trials,
      estimate,
      sessionMode,
      sessionLength,
      finalizeSession,
    ]
  );

  const handleAdvanceFromPractice = useCallback(() => {
    if (!pendingReviewTrial) return;

    if (trials.length >= sessionLength) {
      finalizeSession(trials, estimate, sessionMode, sessionLength);
      return;
    }

    const nextTargetB = selectNextTargetDifficulty(
      estimate.theta,
      trials.map((t) => ({ isCorrect: t.isCorrect, difficulty: t.item.difficulty }))
    );
    const nextItem = generateMatrixItem(nextTargetB, makeFreshSeed(trials.length + 1));
    setPendingReviewTrial(null);
    setCurrentItem(nextItem);
  }, [pendingReviewTrial, trials, sessionLength, estimate, sessionMode, finalizeSession]);

  const handleFinishEarly = useCallback(() => {
    if (trials.length === 0) {
      setIsActive(false);
      setRoute('intro');
      return;
    }
    finalizeSession(trials, estimate, sessionMode, sessionLength);
  }, [trials, estimate, sessionMode, sessionLength, finalizeSession]);

  const handleDeleteSession = useCallback((id: string) => {
    setHistory((prev) => {
      const next = prev.filter((s) => s.id !== id);
      persistSessions(next);
      return next;
    });
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    persistSessions([]);
  }, []);

  const hasResults = !isActive && trials.length > 0;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeRoute={route}
        isAssessmentActive={isActive}
        hasResults={hasResults}
        onNavigate={(r) => setRoute(r)}
        onStartNewAssessment={() => startSession()}
      />

      <div className="flex-1">
        {route === 'intro' && (
          <IntroView
            selectedLength={selectedLength}
            selectedMode={selectedMode}
            onChangeLength={setSelectedLength}
            onChangeMode={setSelectedMode}
            onStart={() => startSession()}
            onOpenMethodology={() => setRoute('methodology')}
          />
        )}

        {route === 'assessment' && currentItem && (
          <AssessmentView
            mode={sessionMode}
            totalItems={sessionLength}
            currentItemIndex={pendingReviewTrial ? trials.length - 1 : trials.length}
            currentItem={currentItem}
            estimate={estimate}
            trials={trials}
            lastIqDelta={lastIqDelta}
            pendingReviewTrial={pendingReviewTrial}
            onSubmitAnswer={handleSubmitAnswer}
            onAdvanceFromPractice={handleAdvanceFromPractice}
            onFinishEarly={handleFinishEarly}
          />
        )}

        {route === 'results' && (
          <ResultsView
            mode={sessionMode}
            totalPlannedItems={sessionLength}
            estimate={estimate}
            trials={trials}
            onStartNewAssessment={() => startSession()}
            onOpenHistory={() => setRoute('history')}
          />
        )}

        {route === 'methodology' && (
          <MethodologyView onStartAssessment={() => startSession()} />
        )}

        {route === 'history' && (
          <HistoryView
            sessions={history}
            onDeleteSession={handleDeleteSession}
            onClearAll={handleClearHistory}
            onStartAssessment={() => startSession()}
          />
        )}
      </div>

      {route !== 'assessment' && <AdBanner />}

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>{__APP_NAME__} · Procedural Fluid Matrix Reasoning Assessment</span>
          <span>
            Inspired by matRiks &amp; Sandia Generated Matrix Test (SGMT) · For research &amp; self-evaluation
          </span>
        </div>
      </footer>
    </div>
  );
}
