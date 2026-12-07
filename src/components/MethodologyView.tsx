import { ArrowRight } from 'lucide-react';

interface MethodologyViewProps {
  onStartAssessment: () => void;
}

const TIER_SPEC = [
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

export function MethodologyView({ onStartAssessment }: MethodologyViewProps) {
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <header className="space-y-3 border-b border-slate-200 pb-6">
        <p className="text-xs font-medium text-slate-500">
          Psychometric Architecture <span aria-hidden="true">·</span> Procedural Item Generation
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Methodology &amp; Adaptive Scoring Model
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">
          {__APP_NAME__} synthesizes novel 3×3 fluid reasoning items on demand rather than drawing from a
          fixed static bank, combining rule grammars from the <strong>matRiks</strong> framework and
          the <strong>Sandia Generated Matrix Test (SGMT)</strong> with real-time Computerized
          Adaptive Testing (CAT).
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">
          01. Item Response Theory (3PL) &amp; Real-Time EAP Scoring
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Every examinee begins at the population mean (<span className="font-mono text-slate-800">θ = 0.00</span>,{' '}
          <span className="font-mono text-slate-800">IQ 100</span>,{' '}
          <span className="font-mono text-slate-800">50.0th percentile</span>) with a standard normal
          prior <span className="font-mono text-slate-800">N(0, 1)</span>. Because each item presents
          8 alternatives, response probabilities are modeled using the Three-Parameter Logistic (3PL)
          function with guessing asymptote <span className="font-mono text-slate-800">c = 0.125</span>:
        </p>
        <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 font-mono text-xs sm:text-sm text-slate-800 overflow-x-auto">
          P(correct | θ; a, b, c) = 0.125 + 0.875 / (1 + exp(−a · (θ − b)))
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          After every response, Expected A Posteriori (EAP) numerical integration over a 161-point
          quadrature grid updates the latent trait estimate <span className="font-mono text-slate-800">θ̂</span> and
          its posterior standard error <span className="font-mono text-slate-800">SE(θ̂)</span>. IQ is
          mapped directly onto the Wechsler-standard deviation scale (<span className="font-mono text-slate-800">IQ = 100 + 15·θ̂</span>,
          clamped to 55–160), and the next item is procedurally generated at the target difficulty that
          maximizes Fisher information around your live estimate.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">
          02. Systematic Distractor Taxonomy
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Rather than filling the 7 incorrect options with random figures, {__APP_NAME__} constructs
          structured cognitive lures modeled on Raven&apos;s and matRiks error categories, with
          canonical symmetry deduplication guaranteeing all 8 choices are visually distinct:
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
          03. Ten-Tier Procedural Difficulty Scale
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
                {TIER_SPEC.map((row) => (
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

      <div className="pt-2">
        <button
          type="button"
          onClick={onStartAssessment}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          Begin Adaptive Assessment
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </main>
  );
}
