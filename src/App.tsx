import { useCallback, useEffect, useState } from 'react';
import { AdBanner } from './components/AdBanner';
import { AssessmentView } from './components/AssessmentView';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import { IntroView } from './components/IntroView';
import { MethodologyView } from './components/MethodologyView';
import { PredictorsQuizView, type QuizTopic } from './components/PredictorsQuizView';
import { PrivacyView } from './components/PrivacyView';
import { QuantAssessmentView } from './components/QuantAssessmentView';
import { QuantIntroView } from './components/QuantIntroView';
import { QuantResultsView } from './components/QuantResultsView';
import { ResultsView } from './components/ResultsView';
import { SpatialAssessmentView } from './components/SpatialAssessmentView';
import { SpatialIntroView } from './components/SpatialIntroView';
import { SpatialResultsView } from './components/SpatialResultsView';
import { SpeedAssessmentView } from './components/SpeedAssessmentView';
import { SpeedIntroView } from './components/SpeedIntroView';
import { SpeedResultsView } from './components/SpeedResultsView';
import { TopBar, type AppRoute } from './components/TopBar';
import { WmAssessmentView } from './components/WmAssessmentView';
import { WmIntroView } from './components/WmIntroView';
import { WmResultsView } from './components/WmResultsView';
import { generateMatrixItem, serializeCell } from './engine/matrixGenerator';
import {
  computeAdaptiveTimeoutMs,
  computeMedian,
  createInitialEstimate,
  estimateAbilityEAP,
  iqToTheta,
  selectNextTargetDifficulty,
} from './engine/psychometrics';
import { generateQuantItem, selectQuantTaskForTrial } from './engine/quantGenerator';
import { generateSpatialItem, selectSpatialTaskForTrial } from './engine/spatialGenerator';
import { generateSpeedItem, selectSpeedTaskForTrial } from './engine/speedGenerator';
import { generateWmItem, selectWmTaskForTrial } from './engine/wmGenerator';
import type {
  AbilityEstimate,
  AssessmentBattery,
  AssessmentLength,
  AssessmentMode,
  MatrixCellSpec,
  MatrixItem,
  QuantItem,
  QuantTaskFilter,
  QuantTrialRecord,
  ResponseFormat,
  SavedSession,
  SpatialItem,
  SpatialTaskFilter,
  SpatialTrialRecord,
  SpeedItem,
  SpeedResponseSummary,
  SpeedTaskFilter,
  SpeedTrialRecord,
  TrialRecord,
  WmItem,
  WmResponseSummary,
  WmTaskFilter,
  WmTrialRecord,
} from './engine/types';

const STORAGE_KEY = 'matricat_history_v1';
const ACTIVE_SESSION_KEY = 'matricat_active_session_v1';

interface ActiveSessionSnapshot {
  route: AppRoute;
  activeBattery: AssessmentBattery;
  sessionLength: AssessmentLength;
  sessionMode: AssessmentMode;
  sessionFormat: ResponseFormat;
  sessionSpatialFilter: SpatialTaskFilter;
  sessionWmFilter: WmTaskFilter;
  sessionSpeedFilter: SpeedTaskFilter;
  sessionQuantFilter: QuantTaskFilter;
  sessionSeedBase: number;
  sessionHideTelemetry: boolean;
  sessionStartingTheta: number;
  sessionTargetSeIq: number;
  estimate: AbilityEstimate;
  lastIqDelta: number | null;
  currentMatrixItem: MatrixItem | null;
  matrixTrials: TrialRecord[];
  pendingMatrixReview: TrialRecord | null;
  currentSpatialItem: SpatialItem | null;
  spatialTrials: SpatialTrialRecord[];
  pendingSpatialReview: SpatialTrialRecord | null;
  currentWmItem: WmItem | null;
  wmTrials: WmTrialRecord[];
  wmObservedRts: number[];
  pendingWmReview: WmTrialRecord | null;
  currentSpeedItem: SpeedItem | null;
  speedTrials: SpeedTrialRecord[];
  pendingSpeedReview: SpeedTrialRecord | null;
  currentQuantItem: QuantItem | null;
  quantTrials: QuantTrialRecord[];
  pendingQuantReview: QuantTrialRecord | null;
}

function loadActiveSession(): ActiveSessionSnapshot | null {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return null;
    const raw = window.localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveSessionSnapshot>;
    if (!parsed || !parsed.activeBattery || !parsed.estimate) return null;
    const hasCurrentItem =
      (parsed.activeBattery === 'matrix' && Boolean(parsed.currentMatrixItem)) ||
      (parsed.activeBattery === 'spatial' && Boolean(parsed.currentSpatialItem)) ||
      (parsed.activeBattery === 'wm' && Boolean(parsed.currentWmItem)) ||
      (parsed.activeBattery === 'speed' && Boolean(parsed.currentSpeedItem)) ||
      (parsed.activeBattery === 'quant' && Boolean(parsed.currentQuantItem));
    if (!hasCurrentItem) return null;
    return parsed as ActiveSessionSnapshot;
  } catch {
    return null;
  }
}

function persistActiveSession(snapshot: ActiveSessionSnapshot | null): void {
  try {
    if (!snapshot) {
      window.localStorage.removeItem(ACTIVE_SESSION_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(snapshot));
    }
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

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
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions.slice(0, 40)));
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

function makeFreshSeed(salt: number): number {
  return (Date.now() ^ (salt * 2654435761)) >>> 0;
}

const MIN_CONFIDENCE_ITEMS = 6;
const MAX_CONFIDENCE_ITEMS = 60;

function shouldCompleteSession(
  trialCount: number,
  est: AbilityEstimate,
  lengthMode: AssessmentLength,
  targetSeIq: number
): boolean {
  if (typeof lengthMode === 'number') {
    return trialCount >= lengthMode;
  }
  if (lengthMode === 'confidence') {
    return (
      (trialCount >= MIN_CONFIDENCE_ITEMS && est.se <= targetSeIq / 15) ||
      trialCount >= MAX_CONFIDENCE_ITEMS
    );
  }
  return false;
}

export default function App() {
  const [restored] = useState<ActiveSessionSnapshot | null>(() => loadActiveSession());
  const [route, setRoute] = useState<AppRoute>(() => restored?.route ?? 'home');
  const [activeBattery, setActiveBattery] = useState<AssessmentBattery>(
    () => restored?.activeBattery ?? 'matrix'
  );
  const [methodologyTab, setMethodologyTab] = useState<AssessmentBattery>('matrix');
  const [quizTopic, setQuizTopic] = useState<QuizTopic>('predictors');

  // Shared configuration preferences
  const [selectedLength, setSelectedLength] = useState<AssessmentLength>(18);
  const [selectedMode, setSelectedMode] = useState<AssessmentMode>('standard');
  const [responseFormat, setResponseFormat] = useState<ResponseFormat>('choices');
  const [spatialTaskFilter, setSpatialTaskFilter] = useState<SpatialTaskFilter>('all');
  const [wmTaskFilter, setWmTaskFilter] = useState<WmTaskFilter>('all');
  const [speedTaskFilter, setSpeedTaskFilter] = useState<SpeedTaskFilter>('all');
  const [quantTaskFilter, setQuantTaskFilter] = useState<QuantTaskFilter>('all');
  const [hideTelemetry, setHideTelemetry] = useState<boolean>(false);
  const [startingIq, setStartingIq] = useState<number>(100);
  const [targetSeIq, setTargetSeIq] = useState<number>(4);
  const [displayRefreshHz, setDisplayRefreshHz] = useState<number>(60);

  // Active session shared psychometric state
  const [isActive, setIsActive] = useState<boolean>(() => Boolean(restored));
  const [sessionLength, setSessionLength] = useState<AssessmentLength>(
    () => restored?.sessionLength ?? 18
  );
  const [sessionMode, setSessionMode] = useState<AssessmentMode>(
    () => restored?.sessionMode ?? 'standard'
  );
  const [sessionFormat, setSessionFormat] = useState<ResponseFormat>(
    () => restored?.sessionFormat ?? 'choices'
  );
  const [sessionSpatialFilter, setSessionSpatialFilter] = useState<SpatialTaskFilter>(
    () => restored?.sessionSpatialFilter ?? 'all'
  );
  const [sessionWmFilter, setSessionWmFilter] = useState<WmTaskFilter>(
    () => restored?.sessionWmFilter ?? 'all'
  );
  const [sessionSpeedFilter, setSessionSpeedFilter] = useState<SpeedTaskFilter>(
    () => restored?.sessionSpeedFilter ?? 'all'
  );
  const [sessionQuantFilter, setSessionQuantFilter] = useState<QuantTaskFilter>(
    () => restored?.sessionQuantFilter ?? 'all'
  );
  const [sessionSeedBase, setSessionSeedBase] = useState<number>(
    () => restored?.sessionSeedBase ?? 1
  );
  const [sessionHideTelemetry, setSessionHideTelemetry] = useState<boolean>(
    () => restored?.sessionHideTelemetry ?? false
  );
  const [sessionStartingTheta, setSessionStartingTheta] = useState<number>(
    () => restored?.sessionStartingTheta ?? 0
  );
  const [sessionTargetSeIq, setSessionTargetSeIq] = useState<number>(
    () => restored?.sessionTargetSeIq ?? 4
  );
  const [estimate, setEstimate] = useState<AbilityEstimate>(
    () => restored?.estimate ?? createInitialEstimate()
  );
  const [lastIqDelta, setLastIqDelta] = useState<number | null>(
    () => restored?.lastIqDelta ?? null
  );

  // Matrix (Gf) session items & trials
  const [currentMatrixItem, setCurrentMatrixItem] = useState<MatrixItem | null>(
    () => restored?.currentMatrixItem ?? null
  );
  const [matrixTrials, setMatrixTrials] = useState<TrialRecord[]>(
    () => restored?.matrixTrials ?? []
  );
  const [pendingMatrixReview, setPendingMatrixReview] = useState<TrialRecord | null>(
    () => restored?.pendingMatrixReview ?? null
  );

  // Visual-Spatial (Gv) session items & trials
  const [currentSpatialItem, setCurrentSpatialItem] = useState<SpatialItem | null>(
    () => restored?.currentSpatialItem ?? null
  );
  const [spatialTrials, setSpatialTrials] = useState<SpatialTrialRecord[]>(
    () => restored?.spatialTrials ?? []
  );
  const [pendingSpatialReview, setPendingSpatialReview] = useState<SpatialTrialRecord | null>(
    () => restored?.pendingSpatialReview ?? null
  );

  // Working Memory (Gwm) session items, trials & adaptive processing RTs
  const [currentWmItem, setCurrentWmItem] = useState<WmItem | null>(
    () => restored?.currentWmItem ?? null
  );
  const [wmTrials, setWmTrials] = useState<WmTrialRecord[]>(() => restored?.wmTrials ?? []);
  const [wmObservedRts, setWmObservedRts] = useState<number[]>(
    () => restored?.wmObservedRts ?? []
  );
  const [pendingWmReview, setPendingWmReview] = useState<WmTrialRecord | null>(
    () => restored?.pendingWmReview ?? null
  );

  // Cognitive Speed (Gs/Gt) session items & trials
  const [currentSpeedItem, setCurrentSpeedItem] = useState<SpeedItem | null>(
    () => restored?.currentSpeedItem ?? null
  );
  const [speedTrials, setSpeedTrials] = useState<SpeedTrialRecord[]>(
    () => restored?.speedTrials ?? []
  );
  const [pendingSpeedReview, setPendingSpeedReview] = useState<SpeedTrialRecord | null>(
    () => restored?.pendingSpeedReview ?? null
  );

  // Quantitative Reasoning (Gq) session items & trials
  const [currentQuantItem, setCurrentQuantItem] = useState<QuantItem | null>(
    () => restored?.currentQuantItem ?? null
  );
  const [quantTrials, setQuantTrials] = useState<QuantTrialRecord[]>(
    () => restored?.quantTrials ?? []
  );
  const [pendingQuantReview, setPendingQuantReview] = useState<QuantTrialRecord | null>(
    () => restored?.pendingQuantReview ?? null
  );

  // Completed history across all five batteries
  const [history, setHistory] = useState<SavedSession[]>(() => loadSavedSessions());

  // Persist in-progress assessment to localStorage so browser refreshes resume seamlessly
  useEffect(() => {
    if (!isActive) {
      persistActiveSession(null);
      return;
    }
    persistActiveSession({
      route,
      activeBattery,
      sessionLength,
      sessionMode,
      sessionFormat,
      sessionSpatialFilter,
      sessionWmFilter,
      sessionSpeedFilter,
      sessionQuantFilter,
      sessionSeedBase,
      sessionHideTelemetry,
      sessionStartingTheta,
      sessionTargetSeIq,
      estimate,
      lastIqDelta,
      currentMatrixItem,
      matrixTrials,
      pendingMatrixReview,
      currentSpatialItem,
      spatialTrials,
      pendingSpatialReview,
      currentWmItem,
      wmTrials,
      wmObservedRts,
      pendingWmReview,
      currentSpeedItem,
      speedTrials,
      pendingSpeedReview,
      currentQuantItem,
      quantTrials,
      pendingQuantReview,
    });
  }, [
    isActive,
    route,
    activeBattery,
    sessionLength,
    sessionMode,
    sessionFormat,
    sessionSpatialFilter,
    sessionWmFilter,
    sessionSpeedFilter,
    sessionQuantFilter,
    sessionSeedBase,
    sessionHideTelemetry,
    sessionStartingTheta,
    sessionTargetSeIq,
    estimate,
    lastIqDelta,
    currentMatrixItem,
    matrixTrials,
    pendingMatrixReview,
    currentSpatialItem,
    spatialTrials,
    pendingSpatialReview,
    currentWmItem,
    wmTrials,
    wmObservedRts,
    pendingWmReview,
    currentSpeedItem,
    speedTrials,
    pendingSpeedReview,
    currentQuantItem,
    quantTrials,
    pendingQuantReview,
  ]);

  // Always reset scroll position when navigating between views
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route]);

  // Measure monitor v-sync refresh rate once via 18-frame requestAnimationFrame probe
  useEffect(() => {
    let rafId: number | null = null;
    const timestamps: number[] = [];
    const probe = (ts: number) => {
      timestamps.push(ts);
      if (timestamps.length < 18) {
        rafId = requestAnimationFrame(probe);
        return;
      }
      const deltas: number[] = [];
      for (let i = 1; i < timestamps.length; i++) {
        const dt = timestamps[i] - timestamps[i - 1];
        if (dt >= 3 && dt <= 50) deltas.push(dt);
      }
      if (deltas.length >= 6) {
        const med = computeMedian(deltas);
        if (med > 0) {
          const rawHz = Math.round(1000 / med);
          // Snap cleanly to common monitor refresh rates when within 4 Hz
          const standardRates = [60, 75, 90, 120, 144, 165, 240];
          const snapped = standardRates.find((r) => Math.abs(r - rawHz) <= 4) ?? rawHz;
          setDisplayRefreshHz(Math.max(30, Math.min(240, snapped)));
        }
      }
    };
    rafId = requestAnimationFrame(probe);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  // =========================================================================
  // Start Matrix (Gf) Session
  // =========================================================================
  const startMatrixSession = useCallback(
    (
      lengthOverride?: AssessmentLength,
      modeOverride?: AssessmentMode,
      iqOverride?: number,
      formatOverride?: ResponseFormat
    ) => {
      const len = lengthOverride ?? selectedLength;
      const mode = modeOverride ?? selectedMode;
      const fmt = formatOverride ?? responseFormat;
      const startIq = Math.max(55, Math.min(160, Math.round(iqOverride ?? startingIq)));
      const startTheta = iqToTheta(startIq);
      const initialEst = createInitialEstimate(startIq);
      const firstTargetDifficulty = selectNextTargetDifficulty(initialEst.theta, [], startTheta);
      const firstItem = generateMatrixItem(firstTargetDifficulty, makeFreshSeed(1));

      setActiveBattery('matrix');
      setSessionLength(len);
      setSessionMode(mode);
      setSessionFormat(fmt);
      setSessionHideTelemetry(mode === 'standard' ? hideTelemetry : false);
      setSessionStartingTheta(startTheta);
      setSessionTargetSeIq(targetSeIq);
      setEstimate(initialEst);
      setMatrixTrials([]);
      setSpatialTrials([]);
      setWmTrials([]);
      setSpeedTrials([]);
      setQuantTrials([]);
      setWmObservedRts([]);
      setLastIqDelta(null);
      setPendingMatrixReview(null);
      setPendingSpatialReview(null);
      setPendingWmReview(null);
      setPendingSpeedReview(null);
      setPendingQuantReview(null);
      setCurrentMatrixItem(firstItem);
      setCurrentSpatialItem(null);
      setCurrentWmItem(null);
      setCurrentSpeedItem(null);
      setCurrentQuantItem(null);
      setIsActive(true);
      setRoute('matrix_assessment');
    },
    [selectedLength, selectedMode, responseFormat, hideTelemetry, startingIq, targetSeIq]
  );

  // =========================================================================
  // Start Visual-Spatial (Gv) Session
  // =========================================================================
  const startSpatialSession = useCallback(
    (
      lengthOverride?: AssessmentLength,
      modeOverride?: AssessmentMode,
      iqOverride?: number,
      filterOverride?: SpatialTaskFilter
    ) => {
      const len = lengthOverride ?? selectedLength;
      const mode = modeOverride ?? selectedMode;
      const filter = filterOverride ?? spatialTaskFilter;
      const startIq = Math.max(55, Math.min(160, Math.round(iqOverride ?? startingIq)));
      const startTheta = iqToTheta(startIq);
      const initialEst = createInitialEstimate(startIq);
      const firstTargetDifficulty = selectNextTargetDifficulty(initialEst.theta, [], startTheta);
      const baseSeed = makeFreshSeed(31);
      const firstTask = selectSpatialTaskForTrial(0, filter, baseSeed);
      const firstItem = generateSpatialItem(firstTargetDifficulty, baseSeed, firstTask);

      setActiveBattery('spatial');
      setSessionLength(len);
      setSessionMode(mode);
      setSessionSpatialFilter(filter);
      setSessionSeedBase(baseSeed);
      setSessionHideTelemetry(mode === 'standard' ? hideTelemetry : false);
      setSessionStartingTheta(startTheta);
      setSessionTargetSeIq(targetSeIq);
      setEstimate(initialEst);
      setSpatialTrials([]);
      setMatrixTrials([]);
      setWmTrials([]);
      setSpeedTrials([]);
      setQuantTrials([]);
      setWmObservedRts([]);
      setLastIqDelta(null);
      setPendingSpatialReview(null);
      setPendingMatrixReview(null);
      setPendingWmReview(null);
      setPendingSpeedReview(null);
      setPendingQuantReview(null);
      setCurrentSpatialItem(firstItem);
      setCurrentMatrixItem(null);
      setCurrentWmItem(null);
      setCurrentSpeedItem(null);
      setCurrentQuantItem(null);
      setIsActive(true);
      setRoute('spatial_assessment');
    },
    [selectedLength, selectedMode, spatialTaskFilter, hideTelemetry, startingIq, targetSeIq]
  );

  // =========================================================================
  // Start Working Memory (Gwm) Session
  // =========================================================================
  const startWmSession = useCallback(
    (
      lengthOverride?: AssessmentLength,
      modeOverride?: AssessmentMode,
      iqOverride?: number,
      filterOverride?: WmTaskFilter
    ) => {
      const len = lengthOverride ?? selectedLength;
      const mode = modeOverride ?? selectedMode;
      const filter = filterOverride ?? wmTaskFilter;
      const startIq = Math.max(55, Math.min(160, Math.round(iqOverride ?? startingIq)));
      const startTheta = iqToTheta(startIq);
      const initialEst = createInitialEstimate(startIq);
      const firstTargetDifficulty = selectNextTargetDifficulty(initialEst.theta, [], startTheta);
      const baseSeed = makeFreshSeed(73);
      const firstTask = selectWmTaskForTrial(0, filter, baseSeed);
      const firstItem = generateWmItem(firstTargetDifficulty, baseSeed, firstTask);

      setActiveBattery('wm');
      setSessionLength(len);
      setSessionMode(mode);
      setSessionWmFilter(filter);
      setSessionSeedBase(baseSeed);
      setSessionHideTelemetry(mode === 'standard' ? hideTelemetry : false);
      setSessionStartingTheta(startTheta);
      setSessionTargetSeIq(targetSeIq);
      setEstimate(initialEst);
      setWmTrials([]);
      setWmObservedRts([]);
      setMatrixTrials([]);
      setSpatialTrials([]);
      setSpeedTrials([]);
      setQuantTrials([]);
      setLastIqDelta(null);
      setPendingWmReview(null);
      setPendingMatrixReview(null);
      setPendingSpatialReview(null);
      setPendingSpeedReview(null);
      setPendingQuantReview(null);
      setCurrentWmItem(firstItem);
      setCurrentMatrixItem(null);
      setCurrentSpatialItem(null);
      setCurrentSpeedItem(null);
      setCurrentQuantItem(null);
      setIsActive(true);
      setRoute('wm_assessment');
    },
    [selectedLength, selectedMode, wmTaskFilter, hideTelemetry, startingIq, targetSeIq]
  );

  // =========================================================================
  // Start Cognitive Speed (Gs / Gt) Session
  // =========================================================================
  const startSpeedSession = useCallback(
    (
      lengthOverride?: AssessmentLength,
      modeOverride?: AssessmentMode,
      iqOverride?: number,
      filterOverride?: SpeedTaskFilter
    ) => {
      const len = lengthOverride ?? selectedLength;
      const mode = modeOverride ?? selectedMode;
      const filter = filterOverride ?? speedTaskFilter;
      const startIq = Math.max(55, Math.min(160, Math.round(iqOverride ?? startingIq)));
      const startTheta = iqToTheta(startIq);
      const initialEst = createInitialEstimate(startIq);
      const firstTargetDifficulty = selectNextTargetDifficulty(initialEst.theta, [], startTheta);
      const baseSeed = makeFreshSeed(109);
      const firstTask = selectSpeedTaskForTrial(0, filter, baseSeed);
      const firstItem = generateSpeedItem(firstTargetDifficulty, baseSeed, firstTask);

      setActiveBattery('speed');
      setSessionLength(len);
      setSessionMode(mode);
      setSessionSpeedFilter(filter);
      setSessionSeedBase(baseSeed);
      setSessionHideTelemetry(mode === 'standard' ? hideTelemetry : false);
      setSessionStartingTheta(startTheta);
      setSessionTargetSeIq(targetSeIq);
      setEstimate(initialEst);
      setSpeedTrials([]);
      setMatrixTrials([]);
      setSpatialTrials([]);
      setWmTrials([]);
      setQuantTrials([]);
      setWmObservedRts([]);
      setLastIqDelta(null);
      setPendingSpeedReview(null);
      setPendingMatrixReview(null);
      setPendingSpatialReview(null);
      setPendingWmReview(null);
      setPendingQuantReview(null);
      setCurrentSpeedItem(firstItem);
      setCurrentMatrixItem(null);
      setCurrentSpatialItem(null);
      setCurrentWmItem(null);
      setCurrentQuantItem(null);
      setIsActive(true);
      setRoute('speed_assessment');
    },
    [selectedLength, selectedMode, speedTaskFilter, hideTelemetry, startingIq, targetSeIq]
  );

  // =========================================================================
  // Start Quantitative Reasoning (Gq) Session
  // =========================================================================
  const startQuantSession = useCallback(
    (
      lengthOverride?: AssessmentLength,
      modeOverride?: AssessmentMode,
      iqOverride?: number,
      filterOverride?: QuantTaskFilter
    ) => {
      const len = lengthOverride ?? selectedLength;
      const mode = modeOverride ?? selectedMode;
      const filter = filterOverride ?? quantTaskFilter;
      const startIq = Math.max(55, Math.min(160, Math.round(iqOverride ?? startingIq)));
      const startTheta = iqToTheta(startIq);
      const initialEst = createInitialEstimate(startIq);
      const firstTargetDifficulty = selectNextTargetDifficulty(initialEst.theta, [], startTheta);
      const baseSeed = makeFreshSeed(149);
      const firstTask = selectQuantTaskForTrial(0, filter, baseSeed);
      const firstItem = generateQuantItem(firstTargetDifficulty, baseSeed, firstTask);

      setActiveBattery('quant');
      setSessionLength(len);
      setSessionMode(mode);
      setSessionQuantFilter(filter);
      setSessionSeedBase(baseSeed);
      setSessionHideTelemetry(mode === 'standard' ? hideTelemetry : false);
      setSessionStartingTheta(startTheta);
      setSessionTargetSeIq(targetSeIq);
      setEstimate(initialEst);
      setQuantTrials([]);
      setMatrixTrials([]);
      setSpatialTrials([]);
      setWmTrials([]);
      setSpeedTrials([]);
      setWmObservedRts([]);
      setLastIqDelta(null);
      setPendingQuantReview(null);
      setPendingMatrixReview(null);
      setPendingSpatialReview(null);
      setPendingWmReview(null);
      setPendingSpeedReview(null);
      setCurrentQuantItem(firstItem);
      setCurrentMatrixItem(null);
      setCurrentSpatialItem(null);
      setCurrentWmItem(null);
      setCurrentSpeedItem(null);
      setIsActive(true);
      setRoute('quant_assessment');
    },
    [selectedLength, selectedMode, quantTaskFilter, hideTelemetry, startingIq, targetSeIq]
  );

  // Support ?autostart=1 (& optional ?battery=quant|gq|speed|gs|gt|gwm|wm|gv|spatial|matrix&mode=practice&length=...&iq=...&task=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const rawBat = params.get('battery');
      const batteryParam: AssessmentBattery =
        rawBat === 'quant' || rawBat === 'gq'
          ? 'quant'
          : rawBat === 'speed' || rawBat === 'gs' || rawBat === 'gt'
            ? 'speed'
            : rawBat === 'gwm' || rawBat === 'wm'
              ? 'wm'
              : rawBat === 'gv' || rawBat === 'spatial'
                ? 'spatial'
                : 'matrix';
      const modeParam = params.get('mode') === 'practice' ? 'practice' : 'standard';
      const fmtParam: ResponseFormat = params.get('format') === 'builder' ? 'builder' : 'choices';
      const rawLen = params.get('length');
      const lenRaw = Number(rawLen);
      const lenParam: AssessmentLength =
        rawLen === 'unlimited' || rawLen === 'confidence'
          ? rawLen
          : lenRaw === 12 || lenRaw === 18 || lenRaw === 24
            ? lenRaw
            : 18;
      const iqRaw = Number(params.get('iq'));
      const iqParam =
        Number.isFinite(iqRaw) && iqRaw >= 55 && iqRaw <= 160 ? Math.round(iqRaw) : 100;
      const rawTask = params.get('task');
      const spatialTaskParam: SpatialTaskFilter =
        rawTask === 'mental_rotation' ||
        rawTask === 'paper_folding' ||
        rawTask === 'cube_net'
          ? rawTask
          : 'all';
      const wmTaskParam: WmTaskFilter =
        rawTask === 'operation_span' ||
        rawTask === 'symmetry_span' ||
        rawTask === 'n_back' ||
        rawTask === 'memory_updating' ||
        rawTask === 'spatial_span'
          ? rawTask
          : 'all';
      const speedTaskParam: SpeedTaskFilter =
        rawTask === 'symbol_digit' ||
        rawTask === 'visual_matching' ||
        rawTask === 'inspection_time' ||
        rawTask === 'choice_rt'
          ? rawTask
          : 'all';
      const quantTaskParam: QuantTaskFilter =
        rawTask === 'number_series' ||
        rawTask === 'figure_weights' ||
        rawTask === 'algebra_word'
          ? rawTask
          : 'all';

      setSelectedMode(modeParam);
      setResponseFormat(fmtParam);
      setSelectedLength(lenParam);
      setStartingIq(iqParam);
      setSpatialTaskFilter(spatialTaskParam);
      setWmTaskFilter(wmTaskParam);
      setSpeedTaskFilter(speedTaskParam);
      setQuantTaskFilter(quantTaskParam);

      if (batteryParam === 'quant') {
        startQuantSession(lenParam, modeParam, iqParam, quantTaskParam);
      } else if (batteryParam === 'speed') {
        startSpeedSession(lenParam, modeParam, iqParam, speedTaskParam);
      } else if (batteryParam === 'wm') {
        startWmSession(lenParam, modeParam, iqParam, wmTaskParam);
      } else if (batteryParam === 'spatial') {
        startSpatialSession(lenParam, modeParam, iqParam, spatialTaskParam);
      } else {
        startMatrixSession(lenParam, modeParam, iqParam, fmtParam);
      }
    }
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // =========================================================================
  // Finalize Matrix Session
  // =========================================================================
  const finalizeMatrixSession = useCallback(
    (
      finalTrials: TrialRecord[],
      finalEst: AbilityEstimate,
      mode: AssessmentMode,
      lengthMode: AssessmentLength,
      fmt: ResponseFormat = sessionFormat
    ) => {
      setIsActive(false);
      setPendingMatrixReview(null);
      setRoute('matrix_results');

      if (finalTrials.length > 0) {
        const totalItemsCount =
          typeof lengthMode === 'number' ? lengthMode : finalTrials.length;
        const record: SavedSession = {
          id: `sess-${Date.now().toString(36)}`,
          completedAt: new Date().toISOString(),
          battery: 'matrix',
          mode,
          responseFormat: fmt,
          totalItems: totalItemsCount,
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
    [sessionFormat]
  );

  // =========================================================================
  // Finalize Spatial (Gv) Session
  // =========================================================================
  const finalizeSpatialSession = useCallback(
    (
      finalTrials: SpatialTrialRecord[],
      finalEst: AbilityEstimate,
      mode: AssessmentMode,
      lengthMode: AssessmentLength
    ) => {
      setIsActive(false);
      setPendingSpatialReview(null);
      setRoute('spatial_results');

      if (finalTrials.length > 0) {
        const totalItemsCount =
          typeof lengthMode === 'number' ? lengthMode : finalTrials.length;
        const record: SavedSession = {
          id: `gv-${Date.now().toString(36)}`,
          completedAt: new Date().toISOString(),
          battery: 'spatial',
          mode,
          totalItems: totalItemsCount,
          answeredItems: finalTrials.length,
          correctCount: finalTrials.filter((t) => t.isCorrect).length,
          finalEstimate: finalEst,
          medianTimeMs: computeMedian(finalTrials.map((t) => t.responseTimeMs)),
          trials: finalTrials.map((t) => ({
            trialNumber: t.trialNumber,
            tier: t.item.tier,
            difficulty: t.item.difficulty,
            ruleFamily: t.item.taskType,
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

  // =========================================================================
  // Finalize Working Memory (Gwm) Session
  // =========================================================================
  const finalizeWmSession = useCallback(
    (
      finalTrials: WmTrialRecord[],
      finalEst: AbilityEstimate,
      mode: AssessmentMode,
      lengthMode: AssessmentLength
    ) => {
      setIsActive(false);
      setPendingWmReview(null);
      setRoute('wm_results');

      if (finalTrials.length > 0) {
        const totalItemsCount =
          typeof lengthMode === 'number' ? lengthMode : finalTrials.length;
        const record: SavedSession = {
          id: `gwm-${Date.now().toString(36)}`,
          completedAt: new Date().toISOString(),
          battery: 'wm',
          mode,
          totalItems: totalItemsCount,
          answeredItems: finalTrials.length,
          correctCount: finalTrials.filter((t) => t.isCorrect).length,
          finalEstimate: finalEst,
          medianTimeMs: computeMedian(finalTrials.map((t) => t.responseTimeMs)),
          trials: finalTrials.map((t) => ({
            trialNumber: t.trialNumber,
            tier: t.item.tier,
            difficulty: t.item.difficulty,
            ruleFamily: t.item.taskType,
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

  // =========================================================================
  // Finalize Cognitive Speed (Gs / Gt) Session
  // =========================================================================
  const finalizeSpeedSession = useCallback(
    (
      finalTrials: SpeedTrialRecord[],
      finalEst: AbilityEstimate,
      mode: AssessmentMode,
      lengthMode: AssessmentLength
    ) => {
      setIsActive(false);
      setPendingSpeedReview(null);
      setRoute('speed_results');

      if (finalTrials.length > 0) {
        const totalItemsCount =
          typeof lengthMode === 'number' ? lengthMode : finalTrials.length;
        const record: SavedSession = {
          id: `gs-${Date.now().toString(36)}`,
          completedAt: new Date().toISOString(),
          battery: 'speed',
          mode,
          totalItems: totalItemsCount,
          answeredItems: finalTrials.length,
          correctCount: finalTrials.filter((t) => t.isCorrect).length,
          finalEstimate: finalEst,
          medianTimeMs: computeMedian(finalTrials.map((t) => t.responseTimeMs)),
          trials: finalTrials.map((t) => ({
            trialNumber: t.trialNumber,
            tier: t.item.tier,
            difficulty: t.item.difficulty,
            ruleFamily: t.item.taskType,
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

  // =========================================================================
  // Finalize Quantitative Reasoning (Gq) Session
  // =========================================================================
  const finalizeQuantSession = useCallback(
    (
      finalTrials: QuantTrialRecord[],
      finalEst: AbilityEstimate,
      mode: AssessmentMode,
      lengthMode: AssessmentLength
    ) => {
      setIsActive(false);
      setPendingQuantReview(null);
      setRoute('quant_results');

      if (finalTrials.length > 0) {
        const totalItemsCount =
          typeof lengthMode === 'number' ? lengthMode : finalTrials.length;
        const record: SavedSession = {
          id: `gq-${Date.now().toString(36)}`,
          completedAt: new Date().toISOString(),
          battery: 'quant',
          mode,
          totalItems: totalItemsCount,
          answeredItems: finalTrials.length,
          correctCount: finalTrials.filter((t) => t.isCorrect).length,
          finalEstimate: finalEst,
          medianTimeMs: computeMedian(finalTrials.map((t) => t.responseTimeMs)),
          trials: finalTrials.map((t) => ({
            trialNumber: t.trialNumber,
            tier: t.item.tier,
            difficulty: t.item.difficulty,
            ruleFamily: t.item.taskType,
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

  // =========================================================================
  // Matrix Trial Handlers
  // =========================================================================
  const recordMatrixTrial = useCallback(
    (selectedIndex: number, elapsedMs: number, isCorrect: boolean, builtCell?: MatrixCellSpec) => {
      if (!currentMatrixItem || pendingMatrixReview) return;

      const guessingForItem = builtCell ? 0.01 : currentMatrixItem.guessing;
      const observations = [
        ...matrixTrials.map((t) => ({
          a: t.item.discrimination,
          b: t.item.difficulty,
          c: t.builtCell ? 0.01 : t.item.guessing,
          isCorrect: t.isCorrect,
        })),
        {
          a: currentMatrixItem.discrimination,
          b: currentMatrixItem.difficulty,
          c: guessingForItem,
          isCorrect,
        },
      ];

      const nextEstimate = estimateAbilityEAP(observations, sessionStartingTheta);
      const trialRecord: TrialRecord = {
        trialNumber: matrixTrials.length + 1,
        item: currentMatrixItem,
        selectedIndex,
        builtCell,
        isCorrect,
        responseTimeMs: elapsedMs,
        thetaBefore: estimate.theta,
        thetaAfter: nextEstimate.theta,
        seAfter: nextEstimate.se,
        iqBefore: estimate.iq,
        iqAfter: nextEstimate.iq,
        percentileAfter: nextEstimate.percentile,
      };

      const nextTrials = [...matrixTrials, trialRecord];
      setMatrixTrials(nextTrials);
      setEstimate(nextEstimate);
      setLastIqDelta(nextEstimate.iq - estimate.iq);

      if (sessionMode === 'practice') {
        setPendingMatrixReview(trialRecord);
        return;
      }

      if (shouldCompleteSession(nextTrials.length, nextEstimate, sessionLength, sessionTargetSeIq)) {
        finalizeMatrixSession(nextTrials, nextEstimate, sessionMode, sessionLength, sessionFormat);
        return;
      }

      const nextTargetB = selectNextTargetDifficulty(
        nextEstimate.theta,
        nextTrials.map((t) => ({
          isCorrect: t.isCorrect,
          difficulty: t.item.difficulty,
          responseTimeMs: t.responseTimeMs,
        })),
        sessionStartingTheta
      );
      const nextItem = generateMatrixItem(nextTargetB, makeFreshSeed(nextTrials.length + 1));
      setCurrentMatrixItem(nextItem);
    },
    [
      currentMatrixItem,
      pendingMatrixReview,
      matrixTrials,
      estimate,
      sessionMode,
      sessionFormat,
      sessionLength,
      sessionStartingTheta,
      sessionTargetSeIq,
      finalizeMatrixSession,
    ]
  );

  const handleSubmitMatrixAnswer = useCallback(
    (selectedIndex: number, elapsedMs: number) => {
      if (!currentMatrixItem) return;
      const isCorrect = selectedIndex === currentMatrixItem.correctIndex;
      recordMatrixTrial(selectedIndex, elapsedMs, isCorrect);
    },
    [currentMatrixItem, recordMatrixTrial]
  );

  const handleSubmitBuiltMatrixAnswer = useCallback(
    (builtCell: MatrixCellSpec, elapsedMs: number) => {
      if (!currentMatrixItem) return;
      const isCorrect = serializeCell(builtCell) === serializeCell(currentMatrixItem.cells[8]);
      recordMatrixTrial(-1, elapsedMs, isCorrect, builtCell);
    },
    [currentMatrixItem, recordMatrixTrial]
  );

  const handleAdvanceMatrixPractice = useCallback(() => {
    if (!pendingMatrixReview) return;

    if (shouldCompleteSession(matrixTrials.length, estimate, sessionLength, sessionTargetSeIq)) {
      finalizeMatrixSession(matrixTrials, estimate, sessionMode, sessionLength);
      return;
    }

    const nextTargetB = selectNextTargetDifficulty(
      estimate.theta,
      matrixTrials.map((t) => ({
        isCorrect: t.isCorrect,
        difficulty: t.item.difficulty,
        responseTimeMs: t.responseTimeMs,
      })),
      sessionStartingTheta
    );
    const nextItem = generateMatrixItem(nextTargetB, makeFreshSeed(matrixTrials.length + 1));
    setPendingMatrixReview(null);
    setCurrentMatrixItem(nextItem);
  }, [
    pendingMatrixReview,
    matrixTrials,
    sessionLength,
    sessionTargetSeIq,
    estimate,
    sessionMode,
    sessionStartingTheta,
    finalizeMatrixSession,
  ]);

  // =========================================================================
  // Spatial (Gv) Trial Handlers
  // =========================================================================
  const handleSubmitSpatialAnswer = useCallback(
    (selectedIndex: number, elapsedMs: number) => {
      if (!currentSpatialItem || pendingSpatialReview) return;
      const isCorrect = selectedIndex === currentSpatialItem.correctIndex;

      const observations = [
        ...spatialTrials.map((t) => ({
          a: t.item.discrimination,
          b: t.item.difficulty,
          c: t.item.guessing,
          isCorrect: t.isCorrect,
        })),
        {
          a: currentSpatialItem.discrimination,
          b: currentSpatialItem.difficulty,
          c: currentSpatialItem.guessing,
          isCorrect,
        },
      ];

      const nextEstimate = estimateAbilityEAP(observations, sessionStartingTheta);
      const trialRecord: SpatialTrialRecord = {
        trialNumber: spatialTrials.length + 1,
        item: currentSpatialItem,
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

      const nextTrials = [...spatialTrials, trialRecord];
      setSpatialTrials(nextTrials);
      setEstimate(nextEstimate);
      setLastIqDelta(nextEstimate.iq - estimate.iq);

      if (sessionMode === 'practice') {
        setPendingSpatialReview(trialRecord);
        return;
      }

      if (shouldCompleteSession(nextTrials.length, nextEstimate, sessionLength, sessionTargetSeIq)) {
        finalizeSpatialSession(nextTrials, nextEstimate, sessionMode, sessionLength);
        return;
      }

      const nextTargetB = selectNextTargetDifficulty(
        nextEstimate.theta,
        nextTrials.map((t) => ({
          isCorrect: t.isCorrect,
          difficulty: t.item.difficulty,
          responseTimeMs: t.responseTimeMs,
        })),
        sessionStartingTheta
      );
      const nextTask = selectSpatialTaskForTrial(
        nextTrials.length,
        sessionSpatialFilter,
        sessionSeedBase
      );
      const nextItem = generateSpatialItem(
        nextTargetB,
        makeFreshSeed(nextTrials.length + 37),
        nextTask
      );
      setCurrentSpatialItem(nextItem);
    },
    [
      currentSpatialItem,
      pendingSpatialReview,
      spatialTrials,
      estimate,
      sessionMode,
      sessionLength,
      sessionStartingTheta,
      sessionTargetSeIq,
      sessionSpatialFilter,
      sessionSeedBase,
      finalizeSpatialSession,
    ]
  );

  const handleAdvanceSpatialPractice = useCallback(() => {
    if (!pendingSpatialReview) return;

    if (shouldCompleteSession(spatialTrials.length, estimate, sessionLength, sessionTargetSeIq)) {
      finalizeSpatialSession(spatialTrials, estimate, sessionMode, sessionLength);
      return;
    }

    const nextTargetB = selectNextTargetDifficulty(
      estimate.theta,
      spatialTrials.map((t) => ({
        isCorrect: t.isCorrect,
        difficulty: t.item.difficulty,
        responseTimeMs: t.responseTimeMs,
      })),
      sessionStartingTheta
    );
    const nextTask = selectSpatialTaskForTrial(
      spatialTrials.length,
      sessionSpatialFilter,
      sessionSeedBase
    );
    const nextItem = generateSpatialItem(
      nextTargetB,
      makeFreshSeed(spatialTrials.length + 37),
      nextTask
    );
    setPendingSpatialReview(null);
    setCurrentSpatialItem(nextItem);
  }, [
    pendingSpatialReview,
    spatialTrials,
    sessionLength,
    sessionTargetSeIq,
    estimate,
    sessionMode,
    sessionStartingTheta,
    sessionSpatialFilter,
    sessionSeedBase,
    finalizeSpatialSession,
  ]);

  // =========================================================================
  // Working Memory (Gwm) Trial Handlers
  // =========================================================================
  const handleSubmitWmTrial = useCallback(
    (response: WmResponseSummary, elapsedMs: number) => {
      if (!currentWmItem || pendingWmReview) return;

      if (response.processingRtsMs.length > 0) {
        setWmObservedRts((prev) => [...prev, ...response.processingRtsMs].slice(-40));
      }

      const observations = [
        ...wmTrials.map((t) => ({
          a: t.item.discrimination,
          b: t.item.difficulty,
          c: t.item.guessing,
          isCorrect: t.isCorrect,
        })),
        {
          a: currentWmItem.discrimination,
          b: currentWmItem.difficulty,
          c: currentWmItem.guessing,
          isCorrect: response.isCorrect,
        },
      ];

      const nextEstimate = estimateAbilityEAP(observations, sessionStartingTheta);
      const trialRecord: WmTrialRecord = {
        trialNumber: wmTrials.length + 1,
        item: currentWmItem,
        response,
        isCorrect: response.isCorrect,
        responseTimeMs: elapsedMs,
        thetaBefore: estimate.theta,
        thetaAfter: nextEstimate.theta,
        seAfter: nextEstimate.se,
        iqBefore: estimate.iq,
        iqAfter: nextEstimate.iq,
        percentileAfter: nextEstimate.percentile,
      };

      const nextTrials = [...wmTrials, trialRecord];
      setWmTrials(nextTrials);
      setEstimate(nextEstimate);
      setLastIqDelta(nextEstimate.iq - estimate.iq);

      if (sessionMode === 'practice') {
        setPendingWmReview(trialRecord);
        return;
      }

      if (shouldCompleteSession(nextTrials.length, nextEstimate, sessionLength, sessionTargetSeIq)) {
        finalizeWmSession(nextTrials, nextEstimate, sessionMode, sessionLength);
        return;
      }

      const nextTargetB = selectNextTargetDifficulty(
        nextEstimate.theta,
        nextTrials.map((t) => ({
          isCorrect: t.isCorrect,
          difficulty: t.item.difficulty,
          responseTimeMs: t.responseTimeMs,
        })),
        sessionStartingTheta
      );
      const nextTask = selectWmTaskForTrial(
        nextTrials.length,
        sessionWmFilter,
        sessionSeedBase
      );
      const nextItem = generateWmItem(
        nextTargetB,
        makeFreshSeed(nextTrials.length + 89),
        nextTask
      );
      setCurrentWmItem(nextItem);
    },
    [
      currentWmItem,
      pendingWmReview,
      wmTrials,
      estimate,
      sessionMode,
      sessionLength,
      sessionStartingTheta,
      sessionTargetSeIq,
      sessionWmFilter,
      sessionSeedBase,
      finalizeWmSession,
    ]
  );

  const handleAdvanceWmPractice = useCallback(() => {
    if (!pendingWmReview) return;

    if (shouldCompleteSession(wmTrials.length, estimate, sessionLength, sessionTargetSeIq)) {
      finalizeWmSession(wmTrials, estimate, sessionMode, sessionLength);
      return;
    }

    const nextTargetB = selectNextTargetDifficulty(
      estimate.theta,
      wmTrials.map((t) => ({
        isCorrect: t.isCorrect,
        difficulty: t.item.difficulty,
        responseTimeMs: t.responseTimeMs,
      })),
      sessionStartingTheta
    );
    const nextTask = selectWmTaskForTrial(wmTrials.length, sessionWmFilter, sessionSeedBase);
    const nextItem = generateWmItem(nextTargetB, makeFreshSeed(wmTrials.length + 89), nextTask);
    setPendingWmReview(null);
    setCurrentWmItem(nextItem);
  }, [
    pendingWmReview,
    wmTrials,
    sessionLength,
    sessionTargetSeIq,
    estimate,
    sessionMode,
    sessionStartingTheta,
    sessionWmFilter,
    sessionSeedBase,
    finalizeWmSession,
  ]);

  // =========================================================================
  // Cognitive Speed (Gs / Gt) Trial Handlers
  // =========================================================================
  const handleSubmitSpeedTrial = useCallback(
    (response: SpeedResponseSummary, elapsedMs: number) => {
      if (!currentSpeedItem || pendingSpeedReview) return;

      const observations = [
        ...speedTrials.map((t) => ({
          a: t.item.discrimination,
          b: t.item.difficulty,
          c: t.item.guessing,
          isCorrect: t.isCorrect,
        })),
        {
          a: currentSpeedItem.discrimination,
          b: currentSpeedItem.difficulty,
          c: currentSpeedItem.guessing,
          isCorrect: response.isCorrect,
        },
      ];

      const nextEstimate = estimateAbilityEAP(observations, sessionStartingTheta);
      const trialRecord: SpeedTrialRecord = {
        trialNumber: speedTrials.length + 1,
        item: currentSpeedItem,
        response,
        isCorrect: response.isCorrect,
        responseTimeMs: elapsedMs,
        thetaBefore: estimate.theta,
        thetaAfter: nextEstimate.theta,
        seAfter: nextEstimate.se,
        iqBefore: estimate.iq,
        iqAfter: nextEstimate.iq,
        percentileAfter: nextEstimate.percentile,
      };

      const nextTrials = [...speedTrials, trialRecord];
      setSpeedTrials(nextTrials);
      setEstimate(nextEstimate);
      setLastIqDelta(nextEstimate.iq - estimate.iq);

      if (sessionMode === 'practice') {
        setPendingSpeedReview(trialRecord);
        return;
      }

      if (shouldCompleteSession(nextTrials.length, nextEstimate, sessionLength, sessionTargetSeIq)) {
        finalizeSpeedSession(nextTrials, nextEstimate, sessionMode, sessionLength);
        return;
      }

      const nextTargetB = selectNextTargetDifficulty(
        nextEstimate.theta,
        nextTrials.map((t) => ({
          isCorrect: t.isCorrect,
          difficulty: t.item.difficulty,
          responseTimeMs: t.responseTimeMs,
        })),
        sessionStartingTheta
      );
      const nextTask = selectSpeedTaskForTrial(
        nextTrials.length,
        sessionSpeedFilter,
        sessionSeedBase
      );
      const nextItem = generateSpeedItem(
        nextTargetB,
        makeFreshSeed(nextTrials.length + 127),
        nextTask
      );
      setCurrentSpeedItem(nextItem);
    },
    [
      currentSpeedItem,
      pendingSpeedReview,
      speedTrials,
      estimate,
      sessionMode,
      sessionLength,
      sessionStartingTheta,
      sessionTargetSeIq,
      sessionSpeedFilter,
      sessionSeedBase,
      finalizeSpeedSession,
    ]
  );

  const handleAdvanceSpeedPractice = useCallback(() => {
    if (!pendingSpeedReview) return;

    if (shouldCompleteSession(speedTrials.length, estimate, sessionLength, sessionTargetSeIq)) {
      finalizeSpeedSession(speedTrials, estimate, sessionMode, sessionLength);
      return;
    }

    const nextTargetB = selectNextTargetDifficulty(
      estimate.theta,
      speedTrials.map((t) => ({
        isCorrect: t.isCorrect,
        difficulty: t.item.difficulty,
        responseTimeMs: t.responseTimeMs,
      })),
      sessionStartingTheta
    );
    const nextTask = selectSpeedTaskForTrial(
      speedTrials.length,
      sessionSpeedFilter,
      sessionSeedBase
    );
    const nextItem = generateSpeedItem(
      nextTargetB,
      makeFreshSeed(speedTrials.length + 127),
      nextTask
    );
    setPendingSpeedReview(null);
    setCurrentSpeedItem(nextItem);
  }, [
    pendingSpeedReview,
    speedTrials,
    sessionLength,
    sessionTargetSeIq,
    estimate,
    sessionMode,
    sessionStartingTheta,
    sessionSpeedFilter,
    sessionSeedBase,
    finalizeSpeedSession,
  ]);

  // =========================================================================
  // Quantitative Reasoning (Gq) Trial Handlers
  // =========================================================================
  const handleSubmitQuantAnswer = useCallback(
    (selectedIndex: number, elapsedMs: number) => {
      if (!currentQuantItem || pendingQuantReview) return;
      const isCorrect = selectedIndex === currentQuantItem.correctIndex;

      const observations = [
        ...quantTrials.map((t) => ({
          a: t.item.discrimination,
          b: t.item.difficulty,
          c: t.item.guessing,
          isCorrect: t.isCorrect,
        })),
        {
          a: currentQuantItem.discrimination,
          b: currentQuantItem.difficulty,
          c: currentQuantItem.guessing,
          isCorrect,
        },
      ];

      const nextEstimate = estimateAbilityEAP(observations, sessionStartingTheta);
      const trialRecord: QuantTrialRecord = {
        trialNumber: quantTrials.length + 1,
        item: currentQuantItem,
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

      const nextTrials = [...quantTrials, trialRecord];
      setQuantTrials(nextTrials);
      setEstimate(nextEstimate);
      setLastIqDelta(nextEstimate.iq - estimate.iq);

      if (sessionMode === 'practice') {
        setPendingQuantReview(trialRecord);
        return;
      }

      if (shouldCompleteSession(nextTrials.length, nextEstimate, sessionLength, sessionTargetSeIq)) {
        finalizeQuantSession(nextTrials, nextEstimate, sessionMode, sessionLength);
        return;
      }

      const nextTargetB = selectNextTargetDifficulty(
        nextEstimate.theta,
        nextTrials.map((t) => ({
          isCorrect: t.isCorrect,
          difficulty: t.item.difficulty,
          responseTimeMs: t.responseTimeMs,
        })),
        sessionStartingTheta
      );
      const nextTask = selectQuantTaskForTrial(
        nextTrials.length,
        sessionQuantFilter,
        sessionSeedBase
      );
      const nextItem = generateQuantItem(
        nextTargetB,
        makeFreshSeed(nextTrials.length + 163),
        nextTask
      );
      setCurrentQuantItem(nextItem);
    },
    [
      currentQuantItem,
      pendingQuantReview,
      quantTrials,
      estimate,
      sessionMode,
      sessionLength,
      sessionStartingTheta,
      sessionTargetSeIq,
      sessionQuantFilter,
      sessionSeedBase,
      finalizeQuantSession,
    ]
  );

  const handleAdvanceQuantPractice = useCallback(() => {
    if (!pendingQuantReview) return;

    if (shouldCompleteSession(quantTrials.length, estimate, sessionLength, sessionTargetSeIq)) {
      finalizeQuantSession(quantTrials, estimate, sessionMode, sessionLength);
      return;
    }

    const nextTargetB = selectNextTargetDifficulty(
      estimate.theta,
      quantTrials.map((t) => ({
        isCorrect: t.isCorrect,
        difficulty: t.item.difficulty,
        responseTimeMs: t.responseTimeMs,
      })),
      sessionStartingTheta
    );
    const nextTask = selectQuantTaskForTrial(
      quantTrials.length,
      sessionQuantFilter,
      sessionSeedBase
    );
    const nextItem = generateQuantItem(
      nextTargetB,
      makeFreshSeed(quantTrials.length + 163),
      nextTask
    );
    setPendingQuantReview(null);
    setCurrentQuantItem(nextItem);
  }, [
    pendingQuantReview,
    quantTrials,
    sessionLength,
    sessionTargetSeIq,
    estimate,
    sessionMode,
    sessionStartingTheta,
    sessionQuantFilter,
    sessionSeedBase,
    finalizeQuantSession,
  ]);

  // =========================================================================
  // Early Finish / Exit / History Handlers
  // =========================================================================
  const handleFinishMatrixEarly = useCallback(() => {
    if (matrixTrials.length === 0) {
      setIsActive(false);
      setRoute('matrix_intro');
      return;
    }
    finalizeMatrixSession(matrixTrials, estimate, sessionMode, sessionLength);
  }, [matrixTrials, estimate, sessionMode, sessionLength, finalizeMatrixSession]);

  const handleFinishSpatialEarly = useCallback(() => {
    if (spatialTrials.length === 0) {
      setIsActive(false);
      setRoute('spatial_intro');
      return;
    }
    finalizeSpatialSession(spatialTrials, estimate, sessionMode, sessionLength);
  }, [spatialTrials, estimate, sessionMode, sessionLength, finalizeSpatialSession]);

  const handleFinishWmEarly = useCallback(() => {
    if (wmTrials.length === 0) {
      setIsActive(false);
      setRoute('wm_intro');
      return;
    }
    finalizeWmSession(wmTrials, estimate, sessionMode, sessionLength);
  }, [wmTrials, estimate, sessionMode, sessionLength, finalizeWmSession]);

  const handleFinishSpeedEarly = useCallback(() => {
    if (speedTrials.length === 0) {
      setIsActive(false);
      setRoute('speed_intro');
      return;
    }
    finalizeSpeedSession(speedTrials, estimate, sessionMode, sessionLength);
  }, [speedTrials, estimate, sessionMode, sessionLength, finalizeSpeedSession]);

  const handleFinishQuantEarly = useCallback(() => {
    if (quantTrials.length === 0) {
      setIsActive(false);
      setRoute('quant_intro');
      return;
    }
    finalizeQuantSession(quantTrials, estimate, sessionMode, sessionLength);
  }, [quantTrials, estimate, sessionMode, sessionLength, finalizeQuantSession]);

  const handleExitAssessment = useCallback(() => {
    const returnRoute: AppRoute =
      activeBattery === 'spatial'
        ? 'spatial_intro'
        : activeBattery === 'wm'
          ? 'wm_intro'
          : activeBattery === 'speed'
            ? 'speed_intro'
            : activeBattery === 'quant'
              ? 'quant_intro'
              : 'matrix_intro';
    setIsActive(false);
    setPendingMatrixReview(null);
    setPendingSpatialReview(null);
    setPendingWmReview(null);
    setPendingSpeedReview(null);
    setPendingQuantReview(null);
    setCurrentMatrixItem(null);
    setCurrentSpatialItem(null);
    setCurrentWmItem(null);
    setCurrentSpeedItem(null);
    setCurrentQuantItem(null);
    setMatrixTrials([]);
    setSpatialTrials([]);
    setWmTrials([]);
    setSpeedTrials([]);
    setQuantTrials([]);
    setLastIqDelta(null);
    setRoute(returnRoute);
  }, [activeBattery]);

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

  const handleImportSessions = useCallback((imported: SavedSession[]) => {
    setHistory((prev) => {
      const byId = new Map<string, SavedSession>();
      for (const s of prev) byId.set(s.id, s);
      for (const s of imported) byId.set(s.id, s);
      const merged = Array.from(byId.values()).sort(
        (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
      );
      persistSessions(merged);
      return merged;
    });
  }, []);

  const handleTopBarPrimaryAction = useCallback(() => {
    if (
      route === 'quant_intro' ||
      route === 'quant_assessment' ||
      route === 'quant_results' ||
      (isActive && activeBattery === 'quant')
    ) {
      startQuantSession();
    } else if (
      route === 'speed_intro' ||
      route === 'speed_assessment' ||
      route === 'speed_results' ||
      (isActive && activeBattery === 'speed')
    ) {
      startSpeedSession();
    } else if (
      route === 'wm_intro' ||
      route === 'wm_assessment' ||
      route === 'wm_results' ||
      (isActive && activeBattery === 'wm')
    ) {
      startWmSession();
    } else if (
      route === 'spatial_intro' ||
      route === 'spatial_assessment' ||
      route === 'spatial_results' ||
      (isActive && activeBattery === 'spatial')
    ) {
      startSpatialSession();
    } else {
      startMatrixSession();
    }
  }, [
    route,
    isActive,
    activeBattery,
    startMatrixSession,
    startSpatialSession,
    startWmSession,
    startSpeedSession,
    startQuantSession,
  ]);

  const isInActiveAssessmentView =
    route === 'matrix_assessment' ||
    route === 'spatial_assessment' ||
    route === 'wm_assessment' ||
    route === 'speed_assessment' ||
    route === 'quant_assessment';
  const currentAdaptiveTimeoutMs = computeAdaptiveTimeoutMs(wmObservedRts);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeRoute={route}
        activeBattery={activeBattery}
        isAssessmentActive={isActive}
        onNavigate={(r) => setRoute(r)}
        onPrimaryAction={handleTopBarPrimaryAction}
      />

      <div className="flex-1">
        {route === 'home' && (
          <HomeView
            recentSessions={history}
            onSelectMatrix={() => setRoute('matrix_intro')}
            onQuickStartMatrix={() => startMatrixSession(18, 'standard')}
            onSelectSpatial={() => setRoute('spatial_intro')}
            onQuickStartSpatial={() => startSpatialSession(18, 'standard')}
            onSelectWm={() => setRoute('wm_intro')}
            onQuickStartWm={() => startWmSession(18, 'standard')}
            onSelectSpeed={() => setRoute('speed_intro')}
            onQuickStartSpeed={() => startSpeedSession(18, 'standard')}
            onSelectQuant={() => setRoute('quant_intro')}
            onQuickStartQuant={() => startQuantSession(18, 'standard')}
            onOpenQuiz={(topic = 'predictors') => {
              setQuizTopic(topic);
              setRoute('quiz');
            }}
            onOpenMethodology={() => {
              setMethodologyTab('matrix');
              setRoute('methodology');
            }}
            onOpenHistory={() => setRoute('history')}
          />
        )}

        {route === 'matrix_intro' && (
          <IntroView
            selectedLength={selectedLength}
            selectedMode={selectedMode}
            responseFormat={responseFormat}
            hideTelemetry={hideTelemetry}
            startingIq={startingIq}
            targetSeIq={targetSeIq}
            onChangeLength={setSelectedLength}
            onChangeMode={setSelectedMode}
            onChangeResponseFormat={setResponseFormat}
            onChangeHideTelemetry={setHideTelemetry}
            onChangeStartingIq={setStartingIq}
            onChangeTargetSeIq={setTargetSeIq}
            onStart={() => startMatrixSession()}
            onOpenMethodology={() => {
              setMethodologyTab('matrix');
              setRoute('methodology');
            }}
            onBackHome={() => setRoute('home')}
          />
        )}

        {route === 'matrix_assessment' && currentMatrixItem && (
          <AssessmentView
            mode={sessionMode}
            responseFormat={sessionFormat}
            hideTelemetry={sessionHideTelemetry}
            lengthMode={sessionLength}
            totalItems={typeof sessionLength === 'number' ? sessionLength : null}
            targetSeIq={sessionTargetSeIq}
            currentItemIndex={pendingMatrixReview ? matrixTrials.length - 1 : matrixTrials.length}
            currentItem={currentMatrixItem}
            estimate={estimate}
            trials={matrixTrials}
            lastIqDelta={lastIqDelta}
            pendingReviewTrial={pendingMatrixReview}
            onSubmitAnswer={handleSubmitMatrixAnswer}
            onSubmitBuiltAnswer={handleSubmitBuiltMatrixAnswer}
            onAdvanceFromPractice={handleAdvanceMatrixPractice}
            onFinishEarly={handleFinishMatrixEarly}
            onExit={handleExitAssessment}
          />
        )}

        {route === 'matrix_results' && (
          <ResultsView
            mode={sessionMode}
            totalPlannedItems={
              typeof sessionLength === 'number' ? sessionLength : matrixTrials.length
            }
            estimate={estimate}
            trials={matrixTrials}
            onStartNewAssessment={() => startMatrixSession()}
            onOpenHistory={() => setRoute('history')}
          />
        )}

        {route === 'spatial_intro' && (
          <SpatialIntroView
            selectedLength={selectedLength}
            selectedMode={selectedMode}
            selectedTaskFilter={spatialTaskFilter}
            hideTelemetry={hideTelemetry}
            startingIq={startingIq}
            targetSeIq={targetSeIq}
            onChangeLength={setSelectedLength}
            onChangeMode={setSelectedMode}
            onChangeTaskFilter={setSpatialTaskFilter}
            onChangeHideTelemetry={setHideTelemetry}
            onChangeStartingIq={setStartingIq}
            onChangeTargetSeIq={setTargetSeIq}
            onStart={() => startSpatialSession()}
            onOpenMethodology={() => {
              setMethodologyTab('spatial');
              setRoute('methodology');
            }}
            onBackHome={() => setRoute('home')}
          />
        )}

        {route === 'spatial_assessment' && currentSpatialItem && (
          <SpatialAssessmentView
            mode={sessionMode}
            hideTelemetry={sessionHideTelemetry}
            lengthMode={sessionLength}
            totalItems={typeof sessionLength === 'number' ? sessionLength : null}
            targetSeIq={sessionTargetSeIq}
            currentItemIndex={
              pendingSpatialReview ? spatialTrials.length - 1 : spatialTrials.length
            }
            currentItem={currentSpatialItem}
            estimate={estimate}
            trials={spatialTrials}
            lastIqDelta={lastIqDelta}
            pendingReviewTrial={pendingSpatialReview}
            onSubmitAnswer={handleSubmitSpatialAnswer}
            onAdvanceFromPractice={handleAdvanceSpatialPractice}
            onFinishEarly={handleFinishSpatialEarly}
            onExit={handleExitAssessment}
          />
        )}

        {route === 'spatial_results' && (
          <SpatialResultsView
            mode={sessionMode}
            totalPlannedItems={
              typeof sessionLength === 'number' ? sessionLength : spatialTrials.length
            }
            estimate={estimate}
            trials={spatialTrials}
            onStartNewAssessment={() => startSpatialSession()}
            onOpenHistory={() => setRoute('history')}
          />
        )}

        {route === 'wm_intro' && (
          <WmIntroView
            selectedLength={selectedLength}
            selectedMode={selectedMode}
            selectedTaskFilter={wmTaskFilter}
            hideTelemetry={hideTelemetry}
            startingIq={startingIq}
            targetSeIq={targetSeIq}
            onChangeLength={setSelectedLength}
            onChangeMode={setSelectedMode}
            onChangeTaskFilter={setWmTaskFilter}
            onChangeHideTelemetry={setHideTelemetry}
            onChangeStartingIq={setStartingIq}
            onChangeTargetSeIq={setTargetSeIq}
            onStart={() => startWmSession()}
            onOpenMethodology={() => {
              setMethodologyTab('wm');
              setRoute('methodology');
            }}
            onBackHome={() => setRoute('home')}
          />
        )}

        {route === 'wm_assessment' && currentWmItem && (
          <WmAssessmentView
            mode={sessionMode}
            hideTelemetry={sessionHideTelemetry}
            lengthMode={sessionLength}
            totalItems={typeof sessionLength === 'number' ? sessionLength : null}
            targetSeIq={sessionTargetSeIq}
            currentItemIndex={pendingWmReview ? wmTrials.length - 1 : wmTrials.length}
            currentItem={currentWmItem}
            estimate={estimate}
            trials={wmTrials}
            lastIqDelta={lastIqDelta}
            adaptiveTimeoutMs={currentAdaptiveTimeoutMs}
            pendingReviewTrial={pendingWmReview}
            onSubmitTrial={handleSubmitWmTrial}
            onAdvanceFromPractice={handleAdvanceWmPractice}
            onFinishEarly={handleFinishWmEarly}
            onExit={handleExitAssessment}
          />
        )}

        {route === 'wm_results' && (
          <WmResultsView
            mode={sessionMode}
            totalPlannedItems={
              typeof sessionLength === 'number' ? sessionLength : wmTrials.length
            }
            estimate={estimate}
            trials={wmTrials}
            finalAdaptiveTimeoutMs={currentAdaptiveTimeoutMs}
            onStartNewAssessment={() => startWmSession()}
            onOpenHistory={() => setRoute('history')}
          />
        )}

        {route === 'speed_intro' && (
          <SpeedIntroView
            selectedLength={selectedLength}
            selectedMode={selectedMode}
            selectedTaskFilter={speedTaskFilter}
            hideTelemetry={hideTelemetry}
            startingIq={startingIq}
            targetSeIq={targetSeIq}
            refreshHz={displayRefreshHz}
            onChangeLength={setSelectedLength}
            onChangeMode={setSelectedMode}
            onChangeTaskFilter={setSpeedTaskFilter}
            onChangeHideTelemetry={setHideTelemetry}
            onChangeStartingIq={setStartingIq}
            onChangeTargetSeIq={setTargetSeIq}
            onStart={() => startSpeedSession()}
            onOpenMethodology={() => {
              setMethodologyTab('speed');
              setRoute('methodology');
            }}
            onBackHome={() => setRoute('home')}
          />
        )}

        {route === 'speed_assessment' && currentSpeedItem && (
          <SpeedAssessmentView
            mode={sessionMode}
            hideTelemetry={sessionHideTelemetry}
            lengthMode={sessionLength}
            totalItems={typeof sessionLength === 'number' ? sessionLength : null}
            targetSeIq={sessionTargetSeIq}
            currentItemIndex={pendingSpeedReview ? speedTrials.length - 1 : speedTrials.length}
            currentItem={currentSpeedItem}
            estimate={estimate}
            trials={speedTrials}
            lastIqDelta={lastIqDelta}
            refreshHz={displayRefreshHz}
            pendingReviewTrial={pendingSpeedReview}
            onSubmitTrial={handleSubmitSpeedTrial}
            onAdvanceFromPractice={handleAdvanceSpeedPractice}
            onFinishEarly={handleFinishSpeedEarly}
            onExit={handleExitAssessment}
          />
        )}

        {route === 'speed_results' && (
          <SpeedResultsView
            mode={sessionMode}
            totalPlannedItems={
              typeof sessionLength === 'number' ? sessionLength : speedTrials.length
            }
            estimate={estimate}
            trials={speedTrials}
            refreshHz={displayRefreshHz}
            onStartNewAssessment={() => startSpeedSession()}
            onOpenHistory={() => setRoute('history')}
          />
        )}

        {route === 'quant_intro' && (
          <QuantIntroView
            selectedLength={selectedLength}
            selectedMode={selectedMode}
            selectedTaskFilter={quantTaskFilter}
            hideTelemetry={hideTelemetry}
            startingIq={startingIq}
            targetSeIq={targetSeIq}
            onChangeLength={setSelectedLength}
            onChangeMode={setSelectedMode}
            onChangeTaskFilter={setQuantTaskFilter}
            onChangeHideTelemetry={setHideTelemetry}
            onChangeStartingIq={setStartingIq}
            onChangeTargetSeIq={setTargetSeIq}
            onStart={() => startQuantSession()}
            onOpenMethodology={() => {
              setMethodologyTab('quant');
              setRoute('methodology');
            }}
            onBackHome={() => setRoute('home')}
          />
        )}

        {route === 'quant_assessment' && currentQuantItem && (
          <QuantAssessmentView
            mode={sessionMode}
            hideTelemetry={sessionHideTelemetry}
            lengthMode={sessionLength}
            totalItems={typeof sessionLength === 'number' ? sessionLength : null}
            targetSeIq={sessionTargetSeIq}
            currentItemIndex={pendingQuantReview ? quantTrials.length - 1 : quantTrials.length}
            currentItem={currentQuantItem}
            estimate={estimate}
            trials={quantTrials}
            lastIqDelta={lastIqDelta}
            pendingReviewTrial={pendingQuantReview}
            onSubmitAnswer={handleSubmitQuantAnswer}
            onAdvanceFromPractice={handleAdvanceQuantPractice}
            onFinishEarly={handleFinishQuantEarly}
            onExit={handleExitAssessment}
          />
        )}

        {route === 'quant_results' && (
          <QuantResultsView
            mode={sessionMode}
            totalPlannedItems={
              typeof sessionLength === 'number' ? sessionLength : quantTrials.length
            }
            estimate={estimate}
            trials={quantTrials}
            onStartNewAssessment={() => startQuantSession()}
            onOpenHistory={() => setRoute('history')}
          />
        )}

        {route === 'quiz' && (
          <PredictorsQuizView initialTopic={quizTopic} onBackHome={() => setRoute('home')} />
        )}

        {route === 'methodology' && (
          <MethodologyView
            initialTab={methodologyTab}
            onStartMatrixAssessment={() => startMatrixSession()}
            onStartSpatialAssessment={() => startSpatialSession()}
            onStartWmAssessment={() => startWmSession()}
            onStartSpeedAssessment={() => startSpeedSession()}
            onStartQuantAssessment={() => startQuantSession()}
          />
        )}

        {route === 'history' && (
          <HistoryView
            sessions={history}
            onDeleteSession={handleDeleteSession}
            onClearAll={handleClearHistory}
            onImportSessions={handleImportSessions}
            onStartMatrixAssessment={() => startMatrixSession()}
            onStartSpatialAssessment={() => startSpatialSession()}
            onStartWmAssessment={() => startWmSession()}
            onStartSpeedAssessment={() => startSpeedSession()}
            onStartQuantAssessment={() => startQuantSession()}
          />
        )}

        {route === 'privacy' && (
          <PrivacyView
            onBack={() =>
              setRoute(
                isActive
                  ? activeBattery === 'spatial'
                    ? 'spatial_assessment'
                    : activeBattery === 'wm'
                      ? 'wm_assessment'
                      : activeBattery === 'speed'
                        ? 'speed_assessment'
                        : activeBattery === 'quant'
                          ? 'quant_assessment'
                          : 'matrix_assessment'
                  : 'home'
              )
            }
          />
        )}
      </div>

      {!isInActiveAssessmentView && <AdBanner />}

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            {__APP_NAME__} · Adaptive Fluid (Gf), Visual-Spatial (Gv), Working Memory (Gwm),
            Cognitive Speed (Gs/Gt) &amp; Quantitative (Gq) Suite
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <span>
              Inspired by matRiks, SGMT, ICAR, EngleLab, OpenWMB, PEBL, AGen &amp; ETS CDS · For
              research &amp; self-evaluation
            </span>
            <button
              type="button"
              onClick={() => setRoute('history')}
              className="text-slate-600 hover:text-slate-900 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
            >
              History
            </button>
            <button
              type="button"
              onClick={() => setRoute('privacy')}
              className="text-slate-600 hover:text-slate-900 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
            >
              Privacy Policy
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
