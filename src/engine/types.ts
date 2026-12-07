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

export type AssessmentMode = 'standard' | 'practice';

export type ResponseFormat = 'choices' | 'builder';

export type AssessmentLength = 12 | 18 | 24 | 'unlimited' | 'confidence';

export interface SavedSession {
  id: string;
  completedAt: string;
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
    ruleFamily: RuleFamily;
    isCorrect: boolean;
    iqAfter: number;
    responseTimeMs: number;
  }[];
}
