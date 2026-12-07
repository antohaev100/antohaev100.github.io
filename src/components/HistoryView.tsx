import { Fragment, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Download, Trash2, Upload } from 'lucide-react';
import { formatOrdinal } from '../engine/psychometrics';
import type { RuleFamily, SavedSession } from '../engine/types';
import { AdaptiveTrajectoryChart } from './AdaptiveTrajectoryChart';
import { NormalCurveChart } from './NormalCurveChart';

interface HistoryViewProps {
  sessions: SavedSession[];
  onDeleteSession: (id: string) => void;
  onClearAll: () => void;
  onImportSessions: (imported: SavedSession[]) => void;
  onStartAssessment: () => void;
}

const RULE_FAMILY_LABELS: Record<RuleFamily, string> = {
  progression: 'Quantitative Progression',
  distribution: 'Distribution of Three',
  rotation: 'Spatial Rotation & Orbit',
  logic: 'Visuospatial Logic',
  composition: 'Multi-Rule Composition',
};

export function HistoryView({
  sessions,
  onDeleteSession,
  onClearAll,
  onImportSessions,
  onStartAssessment,
}: HistoryViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(sessions, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `matricat-history-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        setImportNotice('Invalid history file: expected a JSON array.');
        return;
      }
      const valid = parsed.filter(
        (item): item is SavedSession =>
          Boolean(
            item &&
              typeof item.id === 'string' &&
              typeof item.completedAt === 'string' &&
              item.finalEstimate &&
              typeof item.finalEstimate.iq === 'number' &&
              Array.isArray(item.trials)
          )
      );
      if (valid.length === 0) {
        setImportNotice('No valid session records found in file.');
        return;
      }
      onImportSessions(valid);
      setImportNotice(`Imported ${valid.length} session${valid.length === 1 ? '' : 's'}.`);
    } catch {
      setImportNotice('Could not parse JSON file.');
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">Local Assessment Log</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Session History
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 transition-colors px-2.5 py-1.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Import JSON
          </button>

          {sessions.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 transition-colors px-2.5 py-1.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={onClearAll}
                className="text-xs font-medium text-slate-500 hover:text-rose-700 transition-colors px-2 py-1.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                Clear All
              </button>
            </>
          )}
        </div>
      </div>

      {importNotice && (
        <div
          role="status"
          className="text-xs font-medium text-slate-700 bg-blue-50 border border-blue-200 rounded-lg px-3.5 py-2 flex items-center justify-between"
        >
          <span>{importNotice}</span>
          <button
            type="button"
            onClick={() => setImportNotice(null)}
            className="text-slate-500 hover:text-slate-800 ml-3"
          >
            Dismiss
          </button>
        </div>
      )}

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
                  const isExpanded = expandedId === s.id;

                  // Summarize rule family breakdown for expanded inspection
                  const familyMap = new Map<RuleFamily, { correct: number; total: number }>();
                  for (const t of s.trials) {
                    const entry = familyMap.get(t.ruleFamily) ?? { correct: 0, total: 0 };
                    entry.total += 1;
                    if (t.isCorrect) entry.correct += 1;
                    familyMap.set(t.ruleFamily, entry);
                  }

                  return (
                    <Fragment key={s.id}>
                      <tr
                        onClick={() => setExpandedId(isExpanded ? null : s.id)}
                        className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                            )}
                            {dateLabel}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                          <span>{s.mode === 'practice' ? 'Practice' : 'Standard'}</span>
                          {s.responseFormat === 'builder' && (
                            <span className="ml-1.5 inline-block px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-blue-50 text-blue-700 rounded">
                              Builder
                            </span>
                          )}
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
                            onClick={(e) => {
                              e.stopPropagation();
                              if (expandedId === s.id) setExpandedId(null);
                              onDeleteSession(s.id);
                            }}
                            aria-label={`Delete session from ${dateLabel}`}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={8} className="p-4 sm:p-5">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              <div className="bg-white border border-slate-200 rounded-lg p-3.5">
                                <h3 className="text-xs font-semibold text-slate-500 mb-2">
                                  Adaptive Trajectory
                                </h3>
                                <AdaptiveTrajectoryChart
                                  points={s.trials.map((t) => ({
                                    trialNumber: t.trialNumber,
                                    iqAfter: t.iqAfter,
                                    difficulty: t.difficulty,
                                    tier: t.tier,
                                    isCorrect: t.isCorrect,
                                  }))}
                                  totalPlannedItems={Math.max(s.totalItems, s.trials.length)}
                                  height={132}
                                />
                              </div>

                              <div className="bg-white border border-slate-200 rounded-lg p-3.5">
                                <h3 className="text-xs font-semibold text-slate-500 mb-2">
                                  Norm Distribution
                                </h3>
                                <NormalCurveChart
                                  iq={s.finalEstimate.iq}
                                  iqLow={s.finalEstimate.iqLow}
                                  iqHigh={s.finalEstimate.iqHigh}
                                  percentile={s.finalEstimate.percentile}
                                  compact
                                />
                              </div>

                              <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-2">
                                <h3 className="text-xs font-semibold text-slate-500">
                                  Rule Family Breakdown
                                </h3>
                                {Array.from(familyMap.entries()).map(([family, stats]) => {
                                  const pct = Math.round((stats.correct / stats.total) * 100);
                                  return (
                                    <div key={family} className="text-xs">
                                      <div className="flex items-center justify-between text-slate-700">
                                        <span>{RULE_FAMILY_LABELS[family] ?? family}</span>
                                        <span className="font-mono tabular-nums text-slate-500">
                                          {`${stats.correct}/${stats.total} (${pct}%)`}
                                        </span>
                                      </div>
                                      <div className="mt-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                          className="h-full bg-blue-600 rounded-full"
                                          style={{ width: `${pct}%` }}
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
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
