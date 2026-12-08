import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { AssessmentBattery } from '../engine/types';

interface MethodologyViewProps {
  initialTab?: AssessmentBattery;
  onStartMatrixAssessment: () => void;
  onStartSpatialAssessment: () => void;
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

export function MethodologyView({
  initialTab = 'matrix',
  onStartMatrixAssessment,
  onStartSpatialAssessment,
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
          Both batteries synthesize novel items on demand from formal mathematical grammars rather
          than drawing from a static memorized bank, paired with real-time 3PL Computerized Adaptive
          Testing (CAT) calibrated from the 50th percentile (IQ 100).
        </p>

        {/* Interactive Battery Documentation Switcher */}
        <div
          role="tablist"
          aria-label="Methodology Battery"
          className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/80"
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
            MatriCat · Fluid Matrices (Gf)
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
            Visual-Spatial (Gv) Pipelines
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
            {activeTab === 'matrix' ? 'c = 0.125 (8 options)' : 'c = 0.1667 (6 options)'}
          </span>
          :
        </p>
        <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 font-mono text-xs sm:text-sm text-slate-800 overflow-x-auto">
          {activeTab === 'matrix'
            ? 'P(correct | θ; a, b, c) = c + (1 − c) / (1 + exp(−a · (θ − b))),  c = 0.125 (or 0.01 in Builder Mode)'
            : 'P(correct | θ; a, b, c) = 0.1667 + 0.8333 / (1 + exp(−a · (θ − b)))'}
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
      ) : (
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
      )}
    </main>
  );
}
