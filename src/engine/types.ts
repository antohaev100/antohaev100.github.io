export type PrimaryShape =
  | 'circle'
  | 'square'
  | 'triangle'
  | 'diamond'
  | 'hexagon'
  | 'pentagon'
  | 'chevron'
  | 'cross';

export type FillStyle = 'solid' | 'striped' | 'tinted' | 'outline';

export type ScaleSize = 'sm' | 'md' | 'lg';

export type InnerShape = 'none' | 'dot' | 'square' | 'triangle' | 'ring' | 'plus';

export type LogicOp = 'xor' | 'or' | 'and' | 'xnor' | 'diff' | 'rdiff';

export type LogicAxis = 'row' | 'col';

export type LogicOrder = '0_1_to_2' | '1_2_to_0' | '0_2_to_1';

export type RuleFamily =
  | 'progression'
  | 'distribution'
  | 'rotation'
  | 'logic'
  | 'composition';

export interface PrimaryFigureLayer {
  shape: PrimaryShape;
  fill: FillStyle;
  size: ScaleSize;
  rotation: number; // degrees: 0, 45, 90, 135, 180, 225, 270, 315
  count: number; // 1, 2, 3, or 4
}

export interface InnerCoreLayer {
  shape: InnerShape;
  fill: 'solid' | 'outline';
  rotation: number;
}

export interface SatelliteLayer {
  position: number; // 0..7 around perimeter (top, top-right, right, ...)
  shape: 'dot' | 'square' | 'diamond';
  filled: boolean;
}

export interface PipGridLayer {
  // 3x3 boolean lattice (9 positions, row-major 0..8)
  cells: boolean[];
  pipStyle: 'dot' | 'square';
}

export interface RadialSpokeLayer {
  // 8 spokes (0 = N, 1 = NE, 2 = E, ..., 7 = NW)
  spokes: boolean[];
  outerRing: boolean;
  centerDot: boolean;
}

export interface OuterFrameLayer {
  shape: 'none' | 'square' | 'circle' | 'diamond';
  dashed: boolean;
}

export interface MatrixCellSpec {
  primary?: PrimaryFigureLayer;
  inner?: InnerCoreLayer;
  satellite?: SatelliteLayer;
  pipGrid?: PipGridLayer;
  radial?: RadialSpokeLayer;
  frame?: OuterFrameLayer;
}

export interface MatrixItem {
  id: string;
  seed: number;
  tier: number; // 1..10
  difficulty: number; // IRT b parameter (-2.4 to +2.6)
  discrimination: number; // IRT a parameter (1.0 to 1.85)
  guessing: number; // IRT c parameter (0.125 for 8 options)
  ruleFamily: RuleFamily;
  ruleCount: number;
  ruleSummary: string[]; // Human-readable rules explaining the matrix
  cells: MatrixCellSpec[]; // Length 9 (indices 0..7 shown, index 8 is true target)
  options: MatrixCellSpec[]; // Length 8 (1 correct + 7 systematic distractors)
  correctIndex: number; // 0..7
  distractorTypes: string[]; // Diagnostic label for each option (e.g. "Correct", "Wrong Principle", "Near Miss")
}

export interface TrialRecord {
  trialNumber: number;
  item: MatrixItem;
  selectedIndex: number; // 0..N-1 in multiple choice, -1 in builder mode
  builtCell?: MatrixCellSpec; // Populated in builder mode
  isCorrect: boolean;
  responseTimeMs: number;
  thetaBefore: number;
  thetaAfter: number;
  seAfter: number;
  iqBefore: number;
  iqAfter: number;
  percentileAfter: number;
}

export interface AbilityEstimate {
  theta: number; // Latent trait (-3.5 to +3.5, starts at 0.0)
  se: number; // Posterior standard error
  iq: number; // 100 + 15 * theta (clamped 55..160)
  iqLow: number; // 95% CI lower bound
  iqHigh: number; // 95% CI upper bound
  percentile: number; // 0.1 to 99.9 (starts at 50.0)
  classification: string;
}

export type AssessmentBattery = 'matrix' | 'spatial' | 'wm' | 'speed' | 'quant';

export type AssessmentMode = 'standard' | 'practice';

export type ResponseFormat = 'choices' | 'builder';

export type AssessmentLength = 12 | 18 | 24 | 'unlimited' | 'confidence';

export type SpatialTaskType =
  | 'mental_rotation'
  | 'paper_folding'
  | 'cube_net';

export type SpatialTaskFilter = 'all' | SpatialTaskType;

export type SpatialSubfactor = 'SR' | 'Vz_fold' | 'Vz_cube';

export type Vec3 = [number, number, number];
export type Point2D = [number, number];

// 1. Mental Rotation (Shepard-Metzler / Vandenberg-Kuse)
export interface MentalRotationOption {
  voxels: Vec3[];
  rotationDeg: Vec3; // Euler XYZ degrees in SO(3)
  isMirrored: boolean;
  isDistorted: boolean;
}

export interface MentalRotationStimulus {
  kind: 'mental_rotation';
  referenceVoxels: Vec3[];
  referenceRotationDeg: Vec3;
  angularDisparityDeg: number;
  bendCount: number;
  cubeCount: number;
  options: MentalRotationOption[];
}

// 2. Paper Folding Test (PFT)
export interface FoldLine {
  // Normalized line a*x + b*y + c = 0
  a: number;
  b: number;
  c: number;
  // Endpoints on [-1, 1]^2 for rendering the dashed crease line
  p1: Point2D;
  p2: Point2D;
  // Direction vector indicating which side is folded over (unit normal pointing toward stationary half)
  foldArrowFrom: Point2D;
  foldArrowTo: Point2D;
  description: string;
}

export interface PaperFoldStep {
  polygonsBefore: Point2D[][];
  polygonsAfter: Point2D[][];
  foldLine: FoldLine;
}

export interface PaperFoldingOption {
  holes: Point2D[];
  creases: [Point2D, Point2D][];
}

export interface PaperFoldingStimulus {
  kind: 'paper_folding';
  steps: PaperFoldStep[];
  finalPolygons: Point2D[][];
  punches: Point2D[];
  options: PaperFoldingOption[];
}

// 3. 3D Surface Unfolding (Cube Nets)
export type CubeGlyphType =
  | 'arrow'
  | 'l_bracket'
  | 'half_split'
  | 't_bar'
  | 'chevron'
  | 'corner_dot'
  | 'notched_disc'
  | 'flag';

export interface CubeFaceGlyph {
  glyph: CubeGlyphType;
  rotationSteps: number; // 0, 1, 2, 3 (multiples of 90 deg clockwise in local face coords)
  accent: 'ink' | 'cobalt' | 'teal';
}

export interface CubeNetCell {
  col: number;
  row: number;
  faceId: number; // 0..5
  glyph: CubeFaceGlyph;
}

export interface IsometricCubeFace {
  // Rendered face mapped to isometric cube slot
  glyph: CubeGlyphType;
  rotationSteps: number; // 0..3 relative to the rendered isometric face local basis
  accent: 'ink' | 'cobalt' | 'teal';
  faceId: number;
}

export interface CubeNetOption {
  top: IsometricCubeFace;
  left: IsometricCubeFace;
  right: IsometricCubeFace;
}

export interface CubeNetStimulus {
  kind: 'cube_net';
  netName: string;
  netCells: CubeNetCell[];
  options: CubeNetOption[];
}

export type SpatialStimulus =
  | MentalRotationStimulus
  | PaperFoldingStimulus
  | CubeNetStimulus;

export interface SpatialItem {
  id: string;
  seed: number;
  tier: number; // 0..11
  difficulty: number; // IRT b (-2.6 to +3.0)
  discrimination: number; // IRT a
  guessing: number; // IRT c (1/6 ≈ 0.1667 for 6 options)
  taskType: SpatialTaskType;
  subfactor: SpatialSubfactor;
  prompt: string;
  transformationSummary: string[];
  stimulus: SpatialStimulus;
  correctIndex: number; // 0..5
  distractorTypes: string[];
}

export interface SpatialTrialRecord {
  trialNumber: number;
  item: SpatialItem;
  selectedIndex: number;
  isCorrect: boolean;
  responseTimeMs: number;
  thetaBefore: number;
  thetaAfter: number;
  seAfter: number;
  iqBefore: number;
  iqAfter: number;
  percentileAfter: number;
}

// =========================================================================
// Working Memory Capacity (Gwm) Types
// =========================================================================

export type WmTaskType =
  | 'operation_span'
  | 'symmetry_span'
  | 'n_back'
  | 'memory_updating'
  | 'spatial_span';

export type WmTaskFilter = 'all' | WmTaskType;

export type WmSubfactor = 'CS' | 'CU' | 'SS';

// 1A. Operation Span (OSpan)
export interface OperationSpanStep {
  equation: string; // e.g. "(7 × 4) − 5 = 23"
  trueResult: number;
  displayedResult: number;
  isEquationCorrect: boolean;
  token: string; // Consonant excluding vowels
}

export interface OperationSpanStimulus {
  kind: 'operation_span';
  setSize: number; // k in [2, 7]
  steps: OperationSpanStep[];
  recallPool: string[]; // 12 consonants containing all target tokens + lures
}

// 1B. Symmetry Span (SymSpan)
export interface SymmetrySpanStep {
  grid: boolean[][]; // 8x8 black/white pixel grid
  isSymmetric: boolean;
  flippedCells: [number, number][]; // 2..3 cells inverted on right half for false trials
  targetCell: [number, number]; // [row, col] on 4x4 grid
}

export interface SymmetrySpanStimulus {
  kind: 'symmetry_span';
  setSize: number; // k in [2, 6]
  gridSize: number; // 4
  steps: SymmetrySpanStep[];
}

// 2A. Continuous N-Back with (N-1)/(N+1) Lures
export interface NBackStep {
  index: number;
  letter: string;
  isTarget: boolean; // matches step i - n
  lureType: 'none' | 'n_minus_1' | 'n_plus_1';
}

export interface NBackStimulus {
  kind: 'n_back';
  n: number; // 1..4
  sequenceLength: number; // L
  targetCount: number;
  lureCount: number;
  stepDurationMs: number; // pacing window per stimulus
  steps: NBackStep[];
}

// 2B. Oberauer Memory Updating (MU)
export interface MemoryUpdatingOp {
  boxIndex: number;
  delta: number; // non-zero signed integer, e.g. +3, -4
  valueAfter: number; // strictly in [1, 9]
}

export interface MemoryUpdatingStimulus {
  kind: 'memory_updating';
  boxCount: number; // 2..5
  initialValues: number[]; // each in [1, 9]
  operations: MemoryUpdatingOp[];
  finalValues: number[]; // ground-truth final integer states in [1, 9]
  stepDurationMs: number;
}

// 3. Spatial Span / Corsi Path Updating
export interface CorsiBlock {
  id: number;
  x: number; // normalized [0, 1]
  y: number; // normalized [0, 1]
}

export interface SpatialSpanStimulus {
  kind: 'spatial_span';
  blocks: CorsiBlock[]; // 9 non-overlapping blocks
  sequence: number[]; // indices into blocks (presentation order)
  expectedOrder: number[]; // forward or reversed sequence
  direction: 'forward' | 'backward';
  minStepDistance: number;
  crossingCount: number;
  stepDurationMs: number;
}

export type WmStimulus =
  | OperationSpanStimulus
  | SymmetrySpanStimulus
  | NBackStimulus
  | MemoryUpdatingStimulus
  | SpatialSpanStimulus;

export interface WmItem {
  id: string;
  seed: number;
  tier: number; // 0..11
  difficulty: number; // IRT b (-2.55 to +2.85)
  discrimination: number; // IRT a
  guessing: number; // IRT c
  taskType: WmTaskType;
  subfactor: WmSubfactor;
  prompt: string;
  specificationSummary: string[];
  stimulus: WmStimulus;
}

export interface WmResponseSummary {
  isCorrect: boolean; // Binary IRT outcome for 3PL EAP
  pcuScore: number; // Partial-Credit Unit score in [0, 1]
  auScore: number; // Absolute Unit score (0 or 1)
  processingAccuracy: number | null; // Secondary verification accuracy in [0, 1] for Complex Spans
  speedErrors: number; // Count of secondary verification timeouts
  lureRejections?: number; // N-back lures correctly rejected
  lureTotal?: number; // N-back total lures
  processingRtsMs: number[]; // Observed secondary verification RTs for adaptive timeout update
  expectedLabel: string; // Human-readable ground truth for audit
  recalledLabel: string; // Human-readable user response for audit
  detailNote: string; // Diagnostic summary line
}

export interface WmTrialRecord {
  trialNumber: number;
  item: WmItem;
  response: WmResponseSummary;
  isCorrect: boolean;
  responseTimeMs: number;
  thetaBefore: number;
  thetaAfter: number;
  seAfter: number;
  iqBefore: number;
  iqAfter: number;
  percentileAfter: number;
}

// =========================================================================
// Cognitive Speed (Gs — Processing Speed & Gt — Decision Speed) Types
// =========================================================================

export type SpeedTaskType =
  | 'symbol_digit'
  | 'visual_matching'
  | 'inspection_time'
  | 'choice_rt';

export type SpeedTaskFilter = 'all' | SpeedTaskType;

export type SpeedSubfactor = 'Gs' | 'Gt';

// 1. Symbol-Digit & Coding (SDMT / WAIS Coding / DSST) — Gs
export type CodingGlyphId =
  | 'circle_dot'
  | 'triangle_up'
  | 'square_diag'
  | 'crescent_left'
  | 'cross_plus'
  | 'diamond_hollow'
  | 'chevron_down'
  | 'bars_parallel'
  | 'hourglass';

export interface SymbolDigitKeyEntry {
  glyph: CodingGlyphId;
  digit: number; // 1..9
}

export interface SymbolDigitStimulus {
  kind: 'symbol_digit';
  keyMap: SymbolDigitKeyEntry[]; // 9 orthogonal glyphs mapped bijectively to digits 1..9
  stream: CodingGlyphId[]; // 96 constrained consecutive trials (uniform, no duplicates, no 3-runs)
  expectedDigits: number[]; // length 96
  windowSec: number; // active sprint window in seconds (e.g., 15s)
  targetCorrectCount: number; // minimum correct substitutions in window to pass tier
  targetRatePer90s: number; // equivalent 90s SDMT rate benchmark
}

// 2. Visual Matching & Cancellation (Landolt-C Feature Matrix) — Gs
export interface LandoltGlyphSpec {
  gapAngleDeg: number; // 0, 45, 90, 135, 180, 225, 270, 315
  ringWeight: 'thin' | 'thick';
  innerMark: 'none' | 'dot' | 'tick';
  doubleRing: boolean;
}

export interface VisualMatchingRow {
  target: LandoltGlyphSpec;
  candidates: LandoltGlyphSpec[]; // 4 or 5 search items
  isTargetPresent: boolean; // P(target) = 0.50 across rows
  matchIndex: number; // -1 if absent, else index in candidates
}

export interface VisualMatchingStimulus {
  kind: 'visual_matching';
  rowCount: number; // 12 rows (6 present, 6 absent)
  distractorCount: number; // 4 or 5 items per row
  rows: VisualMatchingRow[];
  targetMedianMs: number; // per-row scanning speed benchmark for tier
}

// 3. Inspection Time (Backward-Masked Pi-Figure + 2-Down/1-Up Staircase) — Gt
export interface InspectionTimeFlash {
  index: number;
  longerSide: 'left' | 'right';
}

export interface InspectionTimeStimulus {
  kind: 'inspection_time';
  flashCount: number; // e.g., 8 staircase exposures
  initialExposureMs: number; // starting duration t_0 in ms
  stepMs: number; // staircase step size Delta in ms (quantized to display frames)
  minExposureMs: number; // floor duration in ms
  maxExposureMs: number; // ceiling duration in ms
  fixationMs: number; // 500ms fixation cross
  maskMs: number; // 350ms backward visual mask
  legRatio: number; // short/long leg proportion (e.g., 0.60 -> 40% difference)
  targetThresholdMs: number; // 75% threshold target (ms) to pass tier
  flashes: InspectionTimeFlash[];
}

// 4. Choice Reaction Time (PEBL 4-Choice Hick Paradigm) — Gt
export interface ChoiceRtStep {
  index: number;
  targetSlot: number; // 0..(choiceCount - 1)
  foreperiodMs: number; // randomized wait [600, 1300]ms to prevent anticipation
}

export interface ChoiceRtStimulus {
  kind: 'choice_rt';
  choiceCount: 2 | 4;
  bits: number; // log2(choiceCount)
  stepCount: number; // 8 stimulus flashes
  targetMedianRtMs: number; // median RT threshold (ms) to pass tier
  steps: ChoiceRtStep[];
}

export type SpeedStimulus =
  | SymbolDigitStimulus
  | VisualMatchingStimulus
  | InspectionTimeStimulus
  | ChoiceRtStimulus;

export interface SpeedItem {
  id: string;
  seed: number;
  tier: number; // 0..11
  difficulty: number; // IRT b (-2.55 to +2.85)
  discrimination: number; // IRT a
  guessing: number; // IRT c
  taskType: SpeedTaskType;
  subfactor: SpeedSubfactor;
  prompt: string;
  specificationSummary: string[];
  stimulus: SpeedStimulus;
}

export interface SpeedResponseSummary {
  isCorrect: boolean; // Binary IRT pass/fail against tier speed+accuracy benchmark
  accuracyPct: number; // 0..100 accuracy on attempted sub-responses
  primaryMetricValue: number; // SDMT rate/90s, median RT ms, or Inspection t_75 ms
  primaryMetricLabel: string; // e.g. "62 / 90s", "980 ms/row", "t₇₅ = 58 ms", "342 ms"
  medianLatencyMs: number; // Per-response median latency in ms (or t_75 for Inspection Time)
  completedCount: number;
  correctSubCount: number;
  errorCount: number;
  inspectionThresholdMs?: number; // Estimated 75% threshold for Inspection Time
  measuredRefreshHz?: number; // Measured display refresh rate during trial
  expectedLabel: string; // Target benchmark label for audit
  observedLabel: string; // User observed performance label for audit
  detailNote: string; // Diagnostic summary line
}

export interface SpeedTrialRecord {
  trialNumber: number;
  item: SpeedItem;
  response: SpeedResponseSummary;
  isCorrect: boolean;
  responseTimeMs: number;
  thetaBefore: number;
  thetaAfter: number;
  seAfter: number;
  iqBefore: number;
  iqAfter: number;
  percentileAfter: number;
}

// =========================================================================
// Quantitative Reasoning (Gq — AIG Radicals/Incidentals) Types
// =========================================================================

export type QuantTaskType = 'number_series' | 'figure_weights' | 'algebra_word';

export type QuantTaskFilter = 'all' | QuantTaskType;

export type QuantSubfactor = 'RG' | 'RQ_weights' | 'RQ_algebra';

// 1. Number Series & Numerical Sequences (numseq / ICAR paradigm)
export interface NumberSeriesStimulus {
  kind: 'number_series';
  sequence: number[]; // visible prefix [s_0, ..., s_{k-1}]
  patternFamily:
    | 'linear'
    | 'second_order_diff'
    | 'alternating_ops'
    | 'interleaved_dual'
    | 'recurrent_fibonacci'
    | 'power_polynomial'
    | 'compound_recurrence';
  operationCount: number; // Radical: 1 or 2
  interleavingDepth: number; // Radical: 1 (single stream) or 2 (odd/even interleaved)
  options: number[]; // 6 unique numeric options
}

// 2. Figure Weights / Quantitative Balance Scales (WAIS Figure Weights)
export type WeightTokenShape =
  | 'circle'
  | 'square'
  | 'triangle'
  | 'diamond'
  | 'hexagon'
  | 'star';

export type WeightTokenColor = 'ink' | 'cobalt' | 'teal' | 'amber';

export interface WeightTokenDef {
  id: number;
  shape: WeightTokenShape;
  color: WeightTokenColor;
  label: string; // e.g. "Blue Circle", "Amber Triangle"
  weight: number; // Ground-truth positive integer weight
}

export interface WeightPanItem {
  tokenId: number;
  count: number;
}

export interface BalanceScalePremise {
  left: WeightPanItem[];
  right: WeightPanItem[];
}

export interface FigureWeightsStimulus {
  kind: 'figure_weights';
  tokens: WeightTokenDef[]; // 2..4 distinct tokens with integer weights
  premises: BalanceScalePremise[]; // 1..3 balanced premise scales
  queryLeft: WeightPanItem[]; // left pan of the query scale ("LHS = ?")
  deductiveSteps: number; // Radical: 1..3 elimination/substitution steps
  options: WeightPanItem[][]; // 6 candidate right-hand pans (strictly unique total weight for key)
}

// 3. Formalized Algebra Word Problems (AGen / ETS CDS framework)
export interface AlgebraWordStimulus {
  kind: 'algebra_word';
  domainLabel: string; // Incidental surface cover (e.g. "Transit Kinematics", "Laboratory Mixing")
  problemText: string; // Story problem with integer Diophantine constants
  questionText: string; // Specific quantity isolated
  unit: string; // e.g. "km", "hours", "liters", "units", "$"
  unitPosition: 'prefix' | 'suffix';
  unknownCount: number; // Radical: 1..3 unknowns
  equationSteps: number; // Radical: 1..3 partial equations
  implicitRelations: number; // Radical: 0..2 relations implied by phrasing
  equationsSummary: string[]; // Formal algebraic equations (shown in practice/results audit)
  options: number[]; // 6 unique whole-number options
}

export type QuantStimulus =
  | NumberSeriesStimulus
  | FigureWeightsStimulus
  | AlgebraWordStimulus;

export interface QuantItem {
  id: string;
  seed: number;
  tier: number; // 0..11
  difficulty: number; // IRT b (-2.55 to +2.85)
  discrimination: number; // IRT a
  guessing: number; // IRT c (1/6 ≈ 0.1667 for 6 options)
  taskType: QuantTaskType;
  subfactor: QuantSubfactor;
  prompt: string;
  radicalsSummary: string; // Concise CDS Radical descriptor (e.g., "2 operations · Interleaved depth 2")
  derivationSummary: string[]; // Step-by-step formal solution for Practice & Results audit
  stimulus: QuantStimulus;
  correctIndex: number; // 0..5
  distractorTypes: string[]; // Algorithmic bug-model labels for each option
}

export interface QuantTrialRecord {
  trialNumber: number;
  item: QuantItem;
  selectedIndex: number;
  isCorrect: boolean;
  responseTimeMs: number;
  thetaBefore: number;
  thetaAfter: number;
  seAfter: number;
  iqBefore: number;
  iqAfter: number;
  percentileAfter: number;
}

export interface SavedSession {
  id: string;
  completedAt: string;
  battery?: AssessmentBattery; // defaults to 'matrix' for legacy saved records
  mode: AssessmentMode;
  responseFormat?: ResponseFormat;
  totalItems: number;
  answeredItems: number;
  correctCount: number;
  finalEstimate: AbilityEstimate;
  medianTimeMs: number;
  trials: {
    trialNumber: number;
    tier: number;
    difficulty: number;
    ruleFamily: RuleFamily | SpatialTaskType | WmTaskType | SpeedTaskType | QuantTaskType;
    isCorrect: boolean;
    iqAfter: number;
    responseTimeMs: number;
  }[];
}
