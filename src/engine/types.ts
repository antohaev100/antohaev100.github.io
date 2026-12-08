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

export type AssessmentBattery = 'matrix' | 'spatial';

export type AssessmentMode = 'standard' | 'practice';

export type ResponseFormat = 'choices' | 'builder';

export type AssessmentLength = 12 | 18 | 24 | 'unlimited' | 'confidence';

export type SpatialTaskType =
  | 'mental_rotation'
  | 'paper_folding'
  | 'cube_net'
  | 'visual_puzzle';

export type SpatialTaskFilter = 'all' | SpatialTaskType;

export type SpatialSubfactor = 'SR' | 'Vz_fold' | 'Vz_cube' | 'CF';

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

// 4. Visual Puzzles / Form Board
export interface PuzzlePieceSpec {
  // Polygon vertices in centered local coordinates
  vertices: Point2D[];
  // Solution vertices in target silhouette coordinates (for audit/practice overlay)
  targetVertices: Point2D[];
  rotationDeg: number;
  shade: number; // 0..3 subtle tonal variation
}

export interface VisualPuzzleOption {
  pieces: PuzzlePieceSpec[];
}

export interface VisualPuzzleStimulus {
  kind: 'visual_puzzle';
  silhouetteName: string;
  silhouette: Point2D[];
  solutionPieces: PuzzlePieceSpec[];
  options: VisualPuzzleOption[];
}

export type SpatialStimulus =
  | MentalRotationStimulus
  | PaperFoldingStimulus
  | CubeNetStimulus
  | VisualPuzzleStimulus;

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
    ruleFamily: RuleFamily | SpatialTaskType;
    isCorrect: boolean;
    iqAfter: number;
    responseTimeMs: number;
  }[];
}
