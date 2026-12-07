import { ArrowLeft } from 'lucide-react';

interface PrivacyViewProps {
  onBack: () => void;
}

export function PrivacyView({ onBack }: PrivacyViewProps) {
  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 mb-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to Assessment
        </button>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Privacy Policy
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {`${__APP_NAME__} — Client-Side Fluid Intelligence Assessment`}
        </p>
      </div>

      <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-base font-semibold text-slate-900">1. Local-Only Assessment Data</h2>
        <p>
          All matrix generation, adaptive Item Response Theory (IRT) scoring, and session history
          run entirely inside your browser. Your assessment scores and trial logs are stored only
          in your browser&apos;s <code className="font-mono text-xs">localStorage</code> and are
          never transmitted to a backend server. You can export, import, or delete your history at
          any time from the Session History page.
        </p>
      </section>

      <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-base font-semibold text-slate-900">2. Advertising &amp; Cookies</h2>
        <p>
          When Google AdSense is enabled on this site, Google and its partners may use cookies or
          similar technologies to serve and measure advertisements based on your prior visits to
          this or other websites. You can manage or opt out of personalized advertising through{' '}
          <a
            href="https://adssettings.google.com"
            target="_blank"
            rel="noreferrer"
            className="text-blue-700 underline underline-offset-2 hover:text-blue-800"
          >
            Google Ads Settings
          </a>
          .
        </p>
      </section>

      <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-base font-semibold text-slate-900">3. Non-Clinical Disclaimer</h2>
        <p>
          {`${__APP_NAME__} is an open-source research and self-evaluation tool inspired by matRiks and SGMT. Scores are heuristic IRT estimates and are not a substitute for a clinically administered psychometric evaluation.`}
        </p>
      </section>
    </main>
  );
}
