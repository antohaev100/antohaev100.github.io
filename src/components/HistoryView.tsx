import { Fragment, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Download, Trash2, Upload } from 'lucide-react';
import {
  formatOrdinal,
  QUANT_TASK_LABELS,
  SPATIAL_TASK_LABELS,
  SPEED_TASK_LABELS,
  WM_TASK_LABELS,
} from '../engine/psychometrics';
import type {
  AssessmentBattery,
  QuantTaskType,
  RuleFamily,
  SavedSession,
  SpatialTaskType,
  SpeedTaskType,
  WmTaskType,
} from '../engine/types';
import { AdaptiveTrajectoryChart } from './AdaptiveTrajectoryChart';
import { NormalCurveChart } from './NormalCurveChart';

interface HistoryViewProps {
  sessions: SavedSession[];
  onDeleteSession: (id: string) => void;
  onClearAll: () => void;
  onImportSessions: (imported: SavedSession[]) => void;
  onStartMatrixAssessment: () => void;
  onStartSpatialAssessment: () => void;
  onStartWmAssessment: () => void;
  onStartSpeedAssessment: () => void;
  onStartQuantAssessment: () => void;
}

const DOMAIN_LABELS: Record<
  RuleFamily | SpatialTaskType | WmTaskType | SpeedTaskType | QuantTaskType,
  string
> = {
  progression: 'Quantitative Progression',
  distribution: 'Distribution of Three',
  rotation: 'Spatial Rotation & Orbit',
  logic: 'Visuospatial Logic',
  composition: 'Multi-Rule Composition',
  mental_rotation: `${SPATIAL_TASK_LABELS.mental_rotation.label} (SR)`,
  paper_folding: `${SPATIAL_TASK_LABELS.paper_folding.label} (Vz)`,
  cube_net: `${SPATIAL_TASK_LABELS.cube_net.label} (Vz)`,
  operation_span: `${WM_TASK_LABELS.operation_span.label} (CS)`,
  symmetry_span: `${WM_TASK_LABELS.symmetry_span.label} (CS)`,
  n_back: `${WM_TASK_LABELS.n_back.label} (CU)`,
  memory_updating: `${WM_TASK_LABELS.memory_updating.label} (CU)`,
  spatial_span: `${WM_TASK_LABELS.spatial_span.label} (SS)`,
  symbol_digit: `${SPEED_TASK_LABELS.symbol_digit.label} (Gs)`,
  visual_matching: `${SPEED_TASK_LABELS.visual_matching.label} (Gs)`,
  inspection_time: `${SPEED_TASK_LABELS.inspection_time.label} (Gt)`,
  choice_rt: `${SPEED_TASK_LABELS.choice_rt.label} (Gt)`,
  number_series: `${QUANT_TASK_LABELS.number_series.label} (RG)`,
  figure_weights: `${QUANT_TASK_LABELS.figure_weights.label} (RQ)`,
  algebra_word: `${QUANT_TASK_LABELS.algebra_word.label} (RQ)`,
};

export function HistoryView({
  sessions,
  onDeleteSession,
  onClearAll,
  onImportSessions,
  onStartMatrixAssessment,
  onStartSpatialAssessment,
  onStartWmAssessment,
  onStartSpeedAssessment,
  onStartQuantAssessment,
}: HistoryViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [batteryFilter, setBatteryFilter] = useState<'all' | AssessmentBattery>('all');
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredSessions = sessions.filter((s) => {
    const bat: AssessmentBattery = s.battery ?? 'matrix';
    return batteryFilter === 'all' || bat === batteryFilter;
  });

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
          {/* Interactive Battery Filter Tabs */}
          <div
            role="group"
            aria-label="Filter sessions by battery"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/80 mr-1"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'matrix', label: 'Matrices (Gf)' },
                { id: 'spatial', label: 'Spatial (Gv)' },
                { id: 'wm', label: 'Memory (Gwm)' },
                { id: 'speed', label: 'Speed (Gs/Gt)' },
                { id: 'quant', label: 'Quant (Gq)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={batteryFilter === opt.id}
                onClick={() => setBatteryFilter(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  batteryFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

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

      {filteredSessions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
          <p className="text-base font-semibold text-slate-900">
            {sessions.length === 0
              ? 'No completed sessions yet'
              : 'No sessions match the selected battery filter'}
          </p>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Complete an adaptive Fluid Matrix (Gf), Visual-Spatial (Gv), Working Memory (Gwm),
            Cognitive Speed (Gs/Gt), or Quantitative Reasoning (Gq) assessment to record your
            calculated IQ score, confidence interval, and accuracy log here.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onStartMatrixAssessment}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Start Matrix (Gf)
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onStartSpatialAssessment}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Start Spatial (Gv)
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onStartWmAssessment}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Start Memory (Gwm)
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onStartSpeedAssessment}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Start Speed (Gs/Gt)
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onStartQuantAssessment}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Start Quant (Gq)
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Battery</th>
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
                {filteredSessions.map((s) => {
                  const battery: AssessmentBattery = s.battery ?? 'matrix';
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

                  const familyMap = new Map<
                    RuleFamily | SpatialTaskType | WmTaskType | SpeedTaskType | QuantTaskType,
                    { correct: number; total: number }
                  >();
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
                        <td className="py-3 px-4 text-slate-800 font-medium whitespace-nowrap">
                          {battery === 'spatial'
                            ? 'Spatial (Gv)'
                            : battery === 'wm'
                              ? 'Memory (Gwm)'
                              : battery === 'speed'
                                ? 'Speed (Gs/Gt)'
                                : battery === 'quant'
                                  ? 'Quant (Gq)'
                                  : 'MatriCat (Gf)'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                          <span>{s.mode === 'practice' ? 'Practice' : 'Standard'}</span>
                          {s.responseFormat === 'builder' && (
                            <span className="text-xs font-mono text-slate-500"> · Builder</span>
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
                          <td colSpan={9} className="p-4 sm:p-5">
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
                                  {battery === 'spatial'
                                    ? 'Spatial Sub-Factor Breakdown'
                                    : battery === 'wm'
                                      ? 'Working Memory Paradigm Breakdown'
                                      : battery === 'speed'
                                        ? 'Cognitive Speed Paradigm Breakdown'
                                        : battery === 'quant'
                                          ? 'Quantitative Reasoning Breakdown'
                                          : 'Rule Family Breakdown'}
                                </h3>
                                {Array.from(familyMap.entries()).map(([family, stats]) => {
                                  const pct = Math.round((stats.correct / stats.total) * 100);
                                  return (
                                    <div key={family} className="text-xs">
                                      <div className="flex items-center justify-between text-slate-700 gap-2">
                                        <span className="truncate">
                                          {DOMAIN_LABELS[family] ?? family}
                                        </span>
                                        <span className="font-mono tabular-nums text-slate-500 shrink-0">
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
