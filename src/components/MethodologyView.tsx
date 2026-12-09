import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { AssessmentBattery } from '../engine/types';

interface MethodologyViewProps {
  initialTab?: AssessmentBattery;
  onStartMatrixAssessment: () => void;
  onStartSpatialAssessment: () => void;
  onStartWmAssessment: () => void;
  onStartSpeedAssessment: () => void;
  onStartQuantAssessment: () => void;
}

const MATRIX_TIER_SPEC = [
  { tier: 1, b: '-2.00', pct: '2nd', rules: '1 Rule', desc: 'Row-constant shape with count progression (1→2→3) or single Distribution of 3' },
  { tier: 2, b: '-1.45', pct: '7th', rules: '1 Rule', desc: 'Quantitative size scaling or 90° directional rotation across rows' },
  { tier: 3, b: '-0.85', pct: '20th', rules: '2 Rules', desc: 'Row-constant shape + Distribution-of-3 shading, or orbital satellite motion' },
  { tier: 4, b: '-0.35', pct: '36th', rules: '2 Rules', desc: 'Classic SGMT 2-relation: independent opposing Distribution-of-3 shape & shading' },
  { tier: 5, b: '+0.00', pct: '50th', rules: '2 Rules', desc: 'Starting baseline: directional rotation + shading, or opposing shape & scale distributions' },
  { tier: 6, b: '+0.45', pct: '67th', rules: '1–3 Rules', desc: '3×3 lattice Visuospatial Union (OR) or nested outer/inner shape composition' },
  { tier: 7, b: '+0.90', pct: '82nd', rules: '3 Rules', desc: 'SGMT 3-relation: shape + shading + multi-axis orbital progression with near-miss lures' },
  { tier: 8, b: '+1.35', pct: '91st', rules: '2 Rules', desc: 'Visuospatial Exclusive-OR (XOR) on 8-spoke radial diagrams or 3×3 lattices' },
  { tier: 9, b: '+1.85', pct: '97th', rules: '3 Rules', desc: 'Radial XOR logic combined with Distribution-of-3 outer frame and parity dashed strokes' },
  { tier: 10, b: '+2.35', pct: '99th', rules: '4 Rules', desc: 'Compound 4-rule matrices (45° counter-rotation + core + orbit, or lattice XOR + frame + orbit)' },
];

const SPATIAL_PIPELINES = [
  {
    code: 'SR',
    title: '01. Mental Rotation (Shepard–Metzler / Vandenberg–Kuse)',
    summary:
      'Generates connected unit-cube voxel skeletons on Z³ (8–11 cubes, 3–4 orthogonal 90° bends) verified for strict mathematical chirality across all 24 proper cube rotations. Applies locked camera-space shading and SO(3) rotations scaled linearly by angular disparity (Δθ = 35° to 172°). Distractors consist of mirror-reflected enantiomorphs (x → −x) and structurally distorted limbs.',
  },
  {
    code: 'Vz',
    title: '02. Paper Folding Test (PFT — Inverse Reflection Chain)',
    summary:
      'Applies 2 to 3 sequential fold lines L: ax + by + c = 0 (orthogonal, diagonal, and quarter folds) onto a square domain [−1, 1]² via Sutherland–Hodgman half-plane polygon clipping and affine reflections T_fold. Punched interior holes are traced backward through ∏ T_k⁻¹ across every pierced polygon layer to compute ground-truth unfolded coordinates.',
  },
  {
    code: 'Vz',
    title: '03. 3D Surface Unfolding (11 Valid Cube Hexomino Nets)',
    summary:
      'Samples from all 11 mathematically valid hexomino cube nets (six 1-4-1, three 2-3-1, one 2-2-2, and one 3-3), attaches 6 orientation-sensitive geometric glyphs, and folds the net via exact right-handed 90° basis propagation (u × up = n) onto an isometric 3D cube. Distractors test 90°/180° glyph rotations, chiral adjacent face swaps, and impossible opposite-face adjacencies.',
  },
  {
    code: 'CF / SS',
    title: '04. Visual Puzzles / Form Board Dissections',
    summary:
      'Partitions regular and irregular target silhouettes into 3 to 4 non-overlapping polygon pieces via controlled cutting planes conserving exact total area. Pieces are rigidly rotated in 2D at uniform scale; distractors apply aspect-ratio scaling, affine edge-angle shear, or vertex proportion perturbations.',
  },
];

const SPATIAL_REFERENCES = [
  {
    name: 'ICAR (International Cognitive Ability Resource)',
    focus: '3D Rotations & Cube Comparisons',
    details: 'Open-access validated cognitive assessment forms for Gv (3D Mental Rotation & Cube Comparison).',
  },
  {
    name: 'LeonardoJost/MRExperiment & 3D-Mental-Rotation-Test',
    focus: 'Chronometric & Procedural 3D Block Rotation',
    details: 'Procedural Shepard–Metzler / Vandenberg–Kuse stimulus generation and angular disparity slope modeling.',
  },
  {
    name: 'PEBL & PsychoPy Mental Rotation Tasks',
    focus: 'Spatial Perspective & Psychometric Batteries',
    details: 'Open experimental cognitive test paradigms for spatial reasoning and chronometric analysis.',
  },
  {
    name: 'CUHK-ARISE/VisFactor & MARBLE',
    focus: 'Spatial Automatic Item Generation Benchmarks',
    details: 'Generative computational benchmarks for Paper Folding (VZ-2), view transformations, and visual abstraction.',
  },
];

const WM_PIPELINES = [
  {
    code: 'CS · OSpan & SymSpan',
    title: '01. Complex Span Generators (EngleLab Paradigm)',
    summary:
      'Interleaves primary serial storage (set size k ∈ [2, 7]) with speeded secondary processing to block subvocal rehearsal. Operation Span uses (a × b) ± c = d arithmetic verifications (a, b, c ∈ [1, 9]; 50% false offsets of ±1 or ±2) paired with vowel-free, non-adjacent consonants. Symmetry Span pairs 8×8 vertical symmetry judgments (2–3 inverted cells on false trials) with 4×4 coordinates enforcing Chebyshev distance ≥ 2. Individual processing timeouts adapt via Timeout = μ_RT + 2.5·σ_RT.',
  },
  {
    code: 'CU · N-Back & MU',
    title: '02. Continuous Updating (N-Back with Lures & Oberauer MU)',
    summary:
      'Evaluates dynamic focal-attention updating. Continuous N-Back (N = 1..4) enforces P(target) ≈ 0.30 and explicitly injects (N−1)-back and (N+1)-back interference lures to test familiarity rejection. Oberauer Memory Updating initializes 2–5 spatial frames in [1, 9] and applies alternating arithmetic deltas constrained strictly to single-digit [1, 9] intermediate and final states.',
  },
  {
    code: 'SS · Corsi',
    title: '03. Spatial Span / Path Updating (Corsi Forward & Backward)',
    summary:
      'Samples 9 non-overlapping blocks on an irregular spatial canvas and generates paths of length k ∈ [3, 8] (switching to Backward reversal on Tiers 7–11). Candidate paths are verified to minimize segment-crossing intersections and maintain minimum consecutive Euclidean clearance d_min > 0.26 to prevent accidental Gestalt clustering.',
  },
];

const WM_REFERENCES = [
  {
    name: 'EngleLab / Automated Complex Spans (OSpan, SymSpan, RotSpan)',
    focus: 'Gold-Standard Complex Span & Executive Attention',
    details: 'Validated automated complex span architecture (Unsworth, Heitz & Engle) with PCU/AU scoring and μ + 2.5σ processing timeouts.',
  },
  {
    name: 'OpenWMB (Open Working Memory Battery)',
    focus: 'Multi-Facet Storage, Updating & Binding',
    details: 'Modern open-source standardized battery spanning complex spans, N-back, Oberauer Memory Updating, and relational binding.',
  },
  {
    name: 'neuropsychology/ComplexSpan & Gonthier et al.',
    focus: 'Shortened Adaptive Complex Spans',
    details: 'Open experimental implementation of shortened automated operation and symmetry span protocols.',
  },
  {
    name: 'PEBL & vekteo/Nback_jsPsych',
    focus: 'Corsi Spatial Span & Browser N-Back',
    details: 'Open-source clinical implementations of Corsi block tapping and procedural lure-controlled N-back tasks.',
  },
];

const SPEED_PIPELINES = [
  {
    code: 'Gs · SDMT / DSST',
    title: '01. Symbol-Digit & Coding Generators (9 Orthogonal Glyphs)',
    summary:
      'Samples 9 visually orthogonal geometric glyphs paired via dynamic random bijection f: Glyph_i → Digit_j (1–9). Generates a constrained 96-trial stream enforcing pseudo-random uniform symbol distribution, zero consecutive duplicates (x_t ≠ x_{t−1}) to prevent motor double-tap bursts, and zero 3-step sequential numeric runs (e.g., 1→2→3). Scored by correct substitutions per fixed window projected to the 90-second SDMT norm at ≥85% accuracy.',
  },
  {
    code: 'Gs · Landolt Search',
    title: '02. Visual Matching & Cancellation (Feature Matrix Search)',
    summary:
      'Synthesizes parameterized Landolt-C rings across 8 gap angles (45° increments), stroke weight, inner mark, and double-ring flags. Enforces exact P(target) = 0.50 across 12 rows and samples distractors without replacement from the target visual neighborhood (sharing strictly 1–2 visual features) to maintain a constant visual scanning slope across trials.',
  },
  {
    code: 'Gt · Π-Figure PEST',
    title: '03. Backward-Masked Inspection Time (2-Down / 1-Up Staircase)',
    summary:
      'Measures temporal visual encoding threshold independent of motor response speed. Presents a 500 ms fixation cross, a frame-locked Π-figure (38% leg length disparity) for duration t, and an immediate 350 ms heavy backward visual mask clearing iconic sensory persistence. Exposure adapts via a 2-Down/1-Up PEST staircase (2 consecutive correct → t − Δ; 1 incorrect → t + Δ) converging to the 75% threshold t₇₅ in milliseconds.',
  },
  {
    code: 'Gt · Hick RT',
    title: '04. Choice Reaction Time (2- & 4-Choice Hick Paradigm)',
    summary:
      'Evaluates elementary decision speed across 1-bit (2-choice) and 2-bit (4-choice) stimulus sets with randomized 600–1300 ms foreperiods preventing anticipatory timing. Captures high-resolution performance.now() latency and rejects premature <120 ms anticipations.',
  },
];

const SPEED_REFERENCES = [
  {
    name: 'PEBL (Psychology Experiment Building Language)',
    focus: 'SRT, 4-Choice Hick RT & Visual Inspection Time',
    details: 'Heavily validated open-source chronometry battery with sub-millisecond timer benchmarking and adult norms.',
  },
  {
    name: 'PsyToolkit Experiment Library',
    focus: 'DSST, Choice RT, Sternberg & Stroop',
    details: 'Academic browser-native behavioral experiments with verified timing latency scripts.',
  },
  {
    name: 'NIH Toolbox (Open-Source Cognitive Assessments)',
    focus: 'Pattern Comparison Processing Speed',
    details: 'Standardized National Institutes of Health battery for epidemiological and neurocognitive processing speed.',
  },
  {
    name: 'jsPsych Mental Chronometry Plugins',
    focus: '2AFC, Choice RT & RSVP',
    details: 'Standard JavaScript cognitive psychology framework with peer-reviewed browser display and input timing validation.',
  },
];

const QUANT_PIPELINES = [
  {
    code: 'RG · Number Series',
    title: '01. Number Series & Numerical Sequences',
    summary:
      'Generates integer state sequences S = [s₀, s₁, …, sₖ] across 12 tiers using parameterized operator kernels: single-rule linear (sᵢ₊₁ = sᵢ + c), linear affine (2sᵢ ± c), 2nd-order increasing differences, alternating 2-operation streams, power polynomials (n² + c, n³ − n + c), interleaved dual-streams (odd/even indices), Fibonacci-type 2nd-order recurrences, and compound weighted recurrences. Non-triviality filters reject degenerate constant first-differences, and all 5 distractors are derived via algorithmic bug models (applying rule 1 instead of rule 2, sign flips, off-by-one step counts, or previous-delta carryovers).',
  },
  {
    code: 'RQ · Figure Weights',
    title: '02. Quantitative Balance Scales (Linear Systems AX = B)',
    summary:
      'Constructs algebraic systems of 2 to 4 distinct geometric token unknowns rendered on balanced vector beam scales (1–3 premise scales plus 1 query scale). Every generated system is verified via exact Gaussian-elimination rank analysis (rank = unknowns − 1) to guarantee a single unique relative solution weight, and distractors are filtered to ensure zero alternate options share the query pan weight.',
  },
  {
    code: 'RQ · AGen / ETS CDS',
    title: '03. Formalized Algebra Word Problems (Radicals vs. Incidentals)',
    summary:
      'Separates structural Radicals—number of unknowns (1–3), sequential equation steps (1–3), and implicit relational constraints (0–2)—from rotating real-world Incidentals (Studio Billing, Transit Kinematics, Workshop Production, Closing-Speed Kinematics, Cargo Fleet Loading, Parallel Work Rate, Three-Reservoir Conservation, Reagent Concentration Blending, and Harmonic Round-Trip Kinematics). Exact integer Diophantine parameterization guarantees clean whole-number answers paired with 5 structured algebraic bug-model lures.',
  },
];

const QUANT_REFERENCES = [
  {
    name: 'AGen (Arendasy & Sommer)',
    focus: 'Automatic Item Generation for Quantitative Reasoning',
    details: 'Psychometric AIG framework formalizing radical complexity structures and incidental surface isomorphism for algebra and numerical reasoning.',
  },
  {
    name: 'ICAR (International Cognitive Ability Resource)',
    focus: 'Letter-Number Series & Arithmetic Reasoning',
    details: 'Open-access validated cognitive item forms assessing inductive sequence rules (RG) and mathematical modeling (RQ).',
  },
  {
    name: 'numseq / Algorithmic Sequence Generators (PsychoPy / OpenSesame)',
    focus: 'Procedural Number Series Parameterization',
    details: 'Open experimental sequence engines controlling operator count, interleaving periodicity, and working-memory carry load.',
  },
  {
    name: 'ETS Math Item Generative Models (Bejar et al., CDS)',
    focus: 'Cognitive Design Systems & Linear Balance Systems',
    details: 'Foundational Embretson & Bejar Cognitive Design System modeling item difficulty (b) directly from structural radical parameters.',
  },
];

export function MethodologyView({
  initialTab = 'matrix',
  onStartMatrixAssessment,
  onStartSpatialAssessment,
  onStartWmAssessment,
  onStartSpeedAssessment,
  onStartQuantAssessment,
}: MethodologyViewProps) {
  const [activeTab, setActiveTab] = useState<AssessmentBattery>(initialTab);

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <header className="space-y-4 border-b border-slate-200 pb-6">
        <p className="text-xs font-medium text-slate-500">
          Psychometric Architecture <span aria-hidden="true">·</span> Procedural Item Generation
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Methodology &amp; Adaptive Scoring Model
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">
          All five batteries synthesize novel items on demand from formal mathematical grammars
          rather than drawing from a static memorized bank, paired with real-time 3PL Computerized
          Adaptive Testing (CAT) calibrated from the 50th percentile (IQ 100).
        </p>

        {/* Interactive Battery Documentation Switcher */}
        <div
          role="tablist"
          aria-label="Methodology Battery"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/80"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'matrix'}
            onClick={() => setActiveTab('matrix')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              activeTab === 'matrix'
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            MatriCat · Matrices (Gf)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'spatial'}
            onClick={() => setActiveTab('spatial')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              activeTab === 'spatial'
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            SpatiaCat · Spatial (Gv)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'wm'}
            onClick={() => setActiveTab('wm')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              activeTab === 'wm'
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            MemoCat · Memory (Gwm)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'speed'}
            onClick={() => setActiveTab('speed')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              activeTab === 'speed'
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ChronoCat · Speed (Gs/Gt)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'quant'}
            onClick={() => setActiveTab('quant')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              activeTab === 'quant'
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            QuantiCat · Quant (Gq)
          </button>
        </div>
      </header>

      {/* Shared IRT 3PL Scoring Architecture */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">
          Item Response Theory (3PL) &amp; Real-Time EAP Scoring
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Every examinee begins at the population mean (
          <span className="font-mono text-slate-800">θ = 0.00</span>,{' '}
          <span className="font-mono text-slate-800">IQ 100</span>,{' '}
          <span className="font-mono text-slate-800">50.0th percentile</span>) with a standard normal
          prior <span className="font-mono text-slate-800">N(0, 1)</span>. Response probabilities use
          the Three-Parameter Logistic (3PL) function with task-calibrated guessing asymptote{' '}
          <span className="font-mono text-slate-800">
            {activeTab === 'matrix'
              ? 'c = 0.125 (8 options)'
              : activeTab === 'spatial'
                ? 'c = 0.1667 (6 options)'
                : activeTab === 'quant'
                  ? 'c = 0.1667 (6 bug-model options)'
                  : activeTab === 'wm'
                    ? 'c = 0.04–0.12 (serial recall / N-back)'
                    : 'c = 0.05–0.12 (speed & staircase benchmarks)'}
          </span>
          :
        </p>
        <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 font-mono text-xs sm:text-sm text-slate-800 overflow-x-auto">
          {activeTab === 'matrix'
            ? 'P(correct | θ; a, b, c) = c + (1 − c) / (1 + exp(−a · (θ − b))),  c = 0.125 (or 0.01 in Builder Mode)'
            : activeTab === 'spatial' || activeTab === 'quant'
              ? 'P(correct | θ; a, b, c) = 0.1667 + 0.8333 / (1 + exp(−a · (θ − b)))'
              : activeTab === 'wm'
                ? 'P(pass | θ; a, b, c) = c + (1 − c) / (1 + exp(−a · (θ − b))),  scored alongside PCU & AU metrics'
                : 'P(pass | θ; a, b, c) = c + (1 − c) / (1 + exp(−a · (θ − b))),  calibrated to Gs throughput & Gt latency norms'}
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          After every submission, Expected A Posteriori (EAP) integration across a 161-point
          quadrature grid updates <span className="font-mono text-slate-800">θ̂</span> and posterior
          error <span className="font-mono text-slate-800">SE(θ̂)</span>, mapping directly onto the
          Wechsler scale (<span className="font-mono text-slate-800">IQ = 100 + 15·θ̂</span>,
          clamped 55–160) while targeting maximum Fisher information for the next generated item.
        </p>
      </section>

      {activeTab === 'matrix' ? (
        <>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Systematic Distractor Taxonomy (matRiks / SGMT)
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Rather than filling incorrect options with random figures, MatriCat constructs
              structured cognitive lures with canonical symmetry deduplication guaranteeing every
              choice is visually unique:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-slate-900">Repetition Lures</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Directly echo adjacent cells (left, above, or center) to detect perceptual copying bias.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-slate-900">Wrong Principle</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Apply a competing rule (such as Union instead of XOR, or reversed rotation direction).
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-slate-900">Near-Miss Correlates</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Satisfy all active rules except a single subtle attribute (1 flipped spoke, angle, or fill).
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Procedural Matrix Difficulty Scale
            </h2>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                      <th className="py-2.5 px-4">Tier</th>
                      <th className="py-2.5 px-4">Base b</th>
                      <th className="py-2.5 px-4">Norm Pct</th>
                      <th className="py-2.5 px-4">Load</th>
                      <th className="py-2.5 px-4">Generative Rule Composition</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {MATRIX_TIER_SPEC.map((row) => (
                      <tr key={row.tier} className={row.tier === 5 ? 'bg-blue-50/40' : undefined}>
                        <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 tabular-nums">
                          {row.tier}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-700 tabular-nums">{row.b}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-600 tabular-nums">{row.pct}</td>
                        <td className="py-2.5 px-4 whitespace-nowrap text-slate-700">{row.rules}</td>
                        <td className="py-2.5 px-4 text-slate-600">{row.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <div className="pt-2 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onStartMatrixAssessment}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Begin Fluid Matrix Assessment
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </>
      ) : activeTab === 'spatial' ? (
        <>
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">
              Procedural Generation Pipelines for Visual-Spatial (Gv)
            </h2>
            <div className="grid grid-cols-1 gap-4">
              {SPATIAL_PIPELINES.map((pipe) => (
                <div
                  key={pipe.title}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                      {pipe.title}
                    </h3>
                    <span className="font-mono text-xs text-slate-500">
                      {`CHC Sub-factor: ${pipe.code}`}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {pipe.summary}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Open-Source Psychometric Foundations &amp; Studied Paradigms
            </h2>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                      <th className="py-2.5 px-4">Project / Paradigm</th>
                      <th className="py-2.5 px-4">Focus Area</th>
                      <th className="py-2.5 px-4">Psychometric Basis</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {SPATIAL_REFERENCES.map((ref) => (
                      <tr key={ref.name}>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{ref.name}</td>
                        <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">{ref.focus}</td>
                        <td className="py-2.5 px-4 text-slate-600">{ref.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <div className="pt-2 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onStartSpatialAssessment}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Begin Visual-Spatial (Gv) Assessment
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </>
      ) : activeTab === 'wm' ? (
        <>
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">
              Procedural Generation Pipelines for Working Memory Capacity (Gwm)
            </h2>
            <div className="grid grid-cols-1 gap-4">
              {WM_PIPELINES.map((pipe) => (
                <div
                  key={pipe.title}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                      {pipe.title}
                    </h3>
                    <span className="font-mono text-xs text-slate-500">
                      {`Domain: ${pipe.code}`}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {pipe.summary}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Open-Source Psychometric Foundations &amp; Consensus Standards
            </h2>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                      <th className="py-2.5 px-4">Project / Paradigm</th>
                      <th className="py-2.5 px-4">Focus Area</th>
                      <th className="py-2.5 px-4">Psychometric Basis</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {WM_REFERENCES.map((ref) => (
                      <tr key={ref.name}>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{ref.name}</td>
                        <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">{ref.focus}</td>
                        <td className="py-2.5 px-4 text-slate-600">{ref.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <div className="pt-2 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onStartWmAssessment}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Begin Working Memory (Gwm) Assessment
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </>
      ) : activeTab === 'speed' ? (
        <>
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">
              Procedural Generation Pipelines for Cognitive Speed (Gs &amp; Gt)
            </h2>
            <div className="grid grid-cols-1 gap-4">
              {SPEED_PIPELINES.map((pipe) => (
                <div
                  key={pipe.title}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                      {pipe.title}
                    </h3>
                    <span className="font-mono text-xs text-slate-500">
                      {`Domain: ${pipe.code}`}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {pipe.summary}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3 bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-base font-semibold text-slate-900">
              Hardware Latency &amp; Display V-Sync Calibration (Gt Caveat)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Unlike fluid (<span className="font-mono">Gf</span>) or spatial (
              <span className="font-mono">Gv</span>) reasoning, browser-based{' '}
              <span className="font-mono">Gt</span> chronometry is constrained by consumer hardware:
              a 60 Hz display updates once every <span className="font-mono">16.67 ms</span>, and OS
              USB/keyboard polling buffers introduce <span className="font-mono">15–40 ms</span> of
              input jitter. ChronoCat probes your monitor&apos;s vertical blanking interval via{' '}
              <span className="font-mono">requestAnimationFrame</span>, quantizes Inspection Time
              exposures to integer display frames, and logs actual v-sync exposure durations.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Open-Source Psychometric Foundations &amp; Chronometry Frameworks
            </h2>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                      <th className="py-2.5 px-4">Project / Framework</th>
                      <th className="py-2.5 px-4">Focus Area</th>
                      <th className="py-2.5 px-4">Psychometric Basis</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {SPEED_REFERENCES.map((ref) => (
                      <tr key={ref.name}>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{ref.name}</td>
                        <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">{ref.focus}</td>
                        <td className="py-2.5 px-4 text-slate-600">{ref.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <div className="pt-2 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onStartSpeedAssessment}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Begin Cognitive Speed (Gs / Gt) Assessment
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </>
      ) : (
        <>
          <section className="space-y-3 bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-base font-semibold text-slate-900">
              Cognitive Design Systems (CDS): Radicals vs. Incidentals
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Following Susan Embretson&apos;s{' '}
              <span className="font-medium text-slate-800">Cognitive Design System</span> and Isaac
              Bejar&apos;s Automatic Item Generation (AIG) framework, QuantiCat separates{' '}
              <span className="font-medium text-slate-800">Radicals</span> (structural complexity
              variables—number of unknowns, interleaved operator periods, matrix rank, and implicit
              relational steps—that govern item difficulty <span className="font-mono">b</span>) from{' '}
              <span className="font-medium text-slate-800">Incidentals</span> (surface cover domains,
              token silhouettes, and units that refresh every trial without distorting psychometric
              calibration).
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">
              Procedural Generation Pipelines for Quantitative Reasoning (Gq)
            </h2>
            <div className="grid grid-cols-1 gap-4">
              {QUANT_PIPELINES.map((pipe) => (
                <div
                  key={pipe.title}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                      {pipe.title}
                    </h3>
                    <span className="font-mono text-xs text-slate-500">
                      {`Domain: ${pipe.code}`}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {pipe.summary}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Open-Source Psychometric Foundations &amp; AIG Frameworks
            </h2>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                      <th className="py-2.5 px-4">Project / Framework</th>
                      <th className="py-2.5 px-4">Focus Area</th>
                      <th className="py-2.5 px-4">Psychometric Basis</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {QUANT_REFERENCES.map((ref) => (
                      <tr key={ref.name}>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{ref.name}</td>
                        <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">{ref.focus}</td>
                        <td className="py-2.5 px-4 text-slate-600">{ref.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <div className="pt-2 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onStartQuantAssessment}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Begin Quantitative Reasoning (Gq) Assessment
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </>
      )}
    </main>
  );
}
