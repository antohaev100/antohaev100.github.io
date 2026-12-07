import { ArrowRight, Trash2 } from 'lucide-react';
import { formatOrdinal } from '../engine/psychometrics';
import type { SavedSession } from '../engine/types';

interface HistoryViewProps {
  sessions: SavedSession[];
  onDeleteSession: (id: string) => void;
  onClearAll: () => void;
  onStartAssessment: () => void;
}

export function HistoryView({
  sessions,
  onDeleteSession,
  onClearAll,
  onStartAssessment,
}: HistoryViewProps) {
  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">Local Assessment Log</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Session History
          </h1>
        </div>

        {sessions.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs font-medium text-slate-500 hover:text-rose-700 transition-colors px-2 py-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            Clear All Records
          </button>
        )}
      </div>

      {sessions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
          <p className="text-base font-semibold text-slate-900">No completed sessions yet</p>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Complete an adaptive matrix assessment to record your calculated IQ score, confidence
            interval, percentile, and accuracy log here.
          </p>
          <button
            type="button"
            onClick={onStartAssessment}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Start First Assessment
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Protocol</th>
                  <th className="py-3 px-4">Calculated IQ</th>
                  <th className="py-3 px-4">95% CI</th>
                  <th className="py-3 px-4">Percentile</th>
                  <th className="py-3 px-4">Accuracy</th>
                  <th className="py-3 px-4">Median Time</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sessions.map((s) => {
                  const dateLabel = new Date(s.completedAt).toLocaleString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const acc =
                    s.answeredItems > 0
                      ? Math.round((s.correctCount / s.answeredItems) * 100)
                      : 0;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{dateLabel}</td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                        {s.mode === 'practice' ? 'Guided Practice' : 'Standard Adaptive'}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold tabular-nums text-blue-700">
                        {s.finalEstimate.iq}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-500 text-xs">
                        {`${s.finalEstimate.iqLow}–${s.finalEstimate.iqHigh}`}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-800">
                        {formatOrdinal(s.finalEstimate.percentile)}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                        {`${s.correctCount}/${s.answeredItems} (${acc}%)`}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-600">
                        {`${(s.medianTimeMs / 1000).toFixed(1)}s`}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteSession(s.id)}
                          aria-label={`Delete session from ${dateLabel}`}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </main>
  );
}
