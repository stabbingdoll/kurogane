import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bug,
  Check,
  CheckCircle2,
  Copy,
  MessageSquarePlus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  createFeedbackReport,
  deleteFeedbackReport,
  exportFeedbackReportsMarkdown,
  FEEDBACK_CATEGORY_META,
  FEEDBACK_SEVERITY_META,
  FEEDBACK_STATUS_META,
  FEEDBACK_STATUS_ORDER,
  loadFeedbackReports,
  saveFeedbackReports,
  transitionFeedbackReport,
  type FeedbackCategory,
  type FeedbackReportV1,
  type FeedbackSeverity,
  type FeedbackStatus,
} from '../../engine/feedbackStudio';
import { useColorMode } from '../../engine/colorMode';
import { playSound } from '../../engine/soundEngine';

interface FeedbackStudioModalProps {
  open: boolean;
  studio: string;
  screenLabel: string;
  onClose: () => void;
}

export const FeedbackStudioModal: React.FC<FeedbackStudioModalProps> = ({
  open,
  studio,
  screenLabel,
  onClose,
}) => {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';

  const [reports, setReports] = useState<FeedbackReportV1[]>(() => loadFeedbackReports());
  const [tab, setTab] = useState<'submit' | 'board'>(() =>
    loadFeedbackReports().length > 0 ? 'board' : 'submit'
  );
  const [statusFilter, setStatusFilter] = useState<FeedbackStatus | 'all'>('all');

  // Submit form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<FeedbackCategory>('bug');
  const [severity, setSeverity] = useState<FeedbackSeverity>('medium');
  const [description, setDescription] = useState('');
  const [reproSteps, setReproSteps] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Per-report transition / verification note drafts
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [copiedNotice, setCopiedNotice] = useState(false);

  // Reload fresh from storage whenever modal opens
  useEffect(() => {
    if (!open) return;
    setReports(loadFeedbackReports());
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const countsByStatus = useMemo(() => {
    const map: Record<FeedbackStatus, number> = {
      submitted: 0,
      triaged: 0,
      in_progress: 0,
      fixed: 0,
      verified: 0,
    };
    for (const r of reports) map[r.status] += 1;
    return map;
  }, [reports]);

  const visibleReports = useMemo(() => {
    if (statusFilter === 'all') return reports;
    return reports.filter((r) => r.status === statusFilter);
  }, [reports, statusFilter]);

  if (!open) return null;

  const viewportLabel =
    typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'desktop';

  const persistNext = (next: FeedbackReportV1[]) => {
    setReports(next);
    saveFeedbackReports(next);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Add a short title describing the finding or idea.');
      return;
    }
    setFormError(null);
    const created = createFeedbackReport({
      title,
      category,
      severity,
      studio,
      screenLabel,
      viewport: viewportLabel,
      theme: resolvedTheme,
      description,
      reproSteps,
    });
    const next = [created, ...reports];
    persistNext(next);
    playSound('learned');
    setTitle('');
    setDescription('');
    setReproSteps('');
    setStatusFilter('all');
    setTab('board');
  };

  const handleAdvanceStatus = (report: FeedbackReportV1, targetStatus: FeedbackStatus) => {
    const draft = noteDrafts[report.id]?.trim();
    const next = transitionFeedbackReport(reports, report.id, targetStatus, draft);
    persistNext(next);
    setNoteDrafts((prev) => {
      const copy = { ...prev };
      delete copy[report.id];
      return copy;
    });
    playSound(targetStatus === 'verified' ? 'perfect' : 'choiceSelect');
  };

  const handleDelete = (id: string) => {
    persistNext(deleteFeedbackReport(reports, id));
    playSound('uiClick');
  };

  const handleCopyMarkdown = () => {
    const md = exportFeedbackReportsMarkdown(visibleReports);
    void navigator.clipboard?.writeText(md);
    setCopiedNotice(true);
    playSound('choiceSelect');
    window.setTimeout(() => setCopiedNotice(false), 1800);
  };

  return (
    <div
      data-testid="feedback-studio-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Kurogane Feedback Studio"
      className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-3xl max-h-[88vh] rounded-2xl border flex flex-col overflow-hidden shadow-2xl ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-[#07070b] border-white/[0.12] text-[#edf1f7]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
            isLight ? 'border-slate-200' : 'border-white/[0.08]'
          }`}
        >
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#38bdf8] flex items-center gap-1.5">
              <Bug className="w-3.5 h-3.5" />
              Kurogane Feedback Studio · Local QA Tracker
            </div>
            <h2 className="text-base sm:text-lg font-bold truncate mt-0.5">
              Report Findings &amp; Track Submit-to-Verified Fixes
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`inline-flex p-1 rounded-xl border text-xs ${
                isLight ? 'bg-slate-100 border-slate-200' : 'bg-white/[0.04] border-white/[0.08]'
              }`}
            >
              <button
                type="button"
                data-testid="feedback-tab-submit"
                onClick={() => setTab('submit')}
                className={`px-3 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
                  tab === 'submit'
                    ? isLight
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-black'
                    : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-[#a1a1aa] hover:text-white'
                }`}
              >
                <MessageSquarePlus className="w-3.5 h-3.5 inline mr-1" />
                Submit
              </button>
              <button
                type="button"
                data-testid="feedback-tab-board"
                onClick={() => setTab('board')}
                className={`px-3 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
                  tab === 'board'
                    ? isLight
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-black'
                    : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-[#a1a1aa] hover:text-white'
                }`}
              >
                Board ({reports.length})
              </button>
            </div>

            <button
              type="button"
              data-testid="feedback-close-btn"
              onClick={onClose}
              aria-label="Close Feedback Studio"
              className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer ${
                isLight
                  ? 'bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900'
                  : 'bg-white/[0.04] border-white/[0.1] text-[#a1a1aa] hover:text-white'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'submit' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Auto-captured live studio context */}
              <div
                className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center gap-2 text-[11px] font-mono ${
                  isLight
                    ? 'bg-slate-50 border-slate-200 text-slate-600'
                    : 'bg-white/[0.03] border-white/[0.08] text-[#9aa5ba]'
                }`}
              >
                <span className="text-[#38bdf8] font-semibold">AUTO-CONTEXT:</span>
                <span>{screenLabel}</span>
                <span>·</span>
                <span>{studio}</span>
                <span>·</span>
                <span>{viewportLabel}</span>
                <span>·</span>
                <span>{resolvedTheme} theme</span>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold block" htmlFor="fb-title">
                  Summary Title
                </label>
                <input
                  id="fb-title"
                  data-testid="feedback-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Daily commissions showed 0/3 on Hub after Immersion read"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#38bdf8] ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
                      : 'bg-[#0b0c12] border-white/[0.12] text-white placeholder:text-white/35'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold block" htmlFor="fb-category">
                    Category
                  </label>
                  <select
                    id="fb-category"
                    data-testid="feedback-category-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
                    className={`w-full rounded-xl border px-3 py-2 text-xs font-medium ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-900'
                        : 'bg-[#0b0c12] border-white/[0.12] text-white'
                    }`}
                  >
                    {(Object.keys(FEEDBACK_CATEGORY_META) as FeedbackCategory[]).map((k) => (
                      <option key={k} value={k}>
                        {FEEDBACK_CATEGORY_META[k].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold block" htmlFor="fb-severity">
                    Severity
                  </label>
                  <select
                    id="fb-severity"
                    data-testid="feedback-severity-select"
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as FeedbackSeverity)}
                    className={`w-full rounded-xl border px-3 py-2 text-xs font-medium ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-900'
                        : 'bg-[#0b0c12] border-white/[0.12] text-white'
                    }`}
                  >
                    {(Object.keys(FEEDBACK_SEVERITY_META) as FeedbackSeverity[]).map((k) => (
                      <option key={k} value={k}>
                        {FEEDBACK_SEVERITY_META[k].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold block" htmlFor="fb-desc">
                  Observed Behavior / Details
                </label>
                <textarea
                  id="fb-desc"
                  data-testid="feedback-desc-input"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What happened, and what did you expect instead?"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm resize-y focus:outline-none focus:border-[#38bdf8] ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
                      : 'bg-[#0b0c12] border-white/[0.12] text-white placeholder:text-white/35'
                  }`}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold block" htmlFor="fb-repro">
                  Reproduction Steps (Optional)
                </label>
                <textarea
                  id="fb-repro"
                  data-testid="feedback-repro-input"
                  rows={2}
                  value={reproSteps}
                  onChange={(e) => setReproSteps(e.target.value)}
                  placeholder="1. Open Immersion -> 2. Answer 1 unaided + 1 assisted -> 3. Return to Hub"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm resize-y focus:outline-none focus:border-[#38bdf8] ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
                      : 'bg-[#0b0c12] border-white/[0.12] text-white placeholder:text-white/35'
                  }`}
                />
              </div>

              {formError && <p className="text-xs text-rose-400 font-medium">{formError}</p>}

              <div className="flex items-center justify-between pt-2">
                <span className="text-[11px] font-mono opacity-65">
                  Saved locally in your browser (survives reloads).
                </span>
                <button
                  type="submit"
                  data-testid="feedback-submit-btn"
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    isLight
                      ? 'bg-slate-900 text-white hover:bg-slate-800'
                      : 'bg-white text-black hover:bg-[#e2e8f0]'
                  }`}
                >
                  <span>Submit Report</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Filter strip & export */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStatusFilter('all')}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-mono border cursor-pointer ${
                      statusFilter === 'all'
                        ? isLight
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-black border-white font-semibold'
                        : isLight
                          ? 'bg-slate-100 border-slate-200 text-slate-700'
                          : 'bg-white/[0.04] border-white/[0.1] text-[#a1a1aa]'
                    }`}
                  >
                    All ({reports.length})
                  </button>
                  {FEEDBACK_STATUS_ORDER.map((st) => (
                    <button
                      key={st}
                      type="button"
                      data-testid={`feedback-filter-${st}`}
                      onClick={() => setStatusFilter(st)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-mono border cursor-pointer ${
                        statusFilter === st
                          ? isLight
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-black border-white font-semibold'
                          : isLight
                            ? 'bg-slate-100 border-slate-200 text-slate-700'
                            : 'bg-white/[0.04] border-white/[0.1] text-[#a1a1aa]'
                      }`}
                    >
                      {FEEDBACK_STATUS_META[st].label} ({countsByStatus[st]})
                    </button>
                  ))}
                </div>

                {visibleReports.length > 0 && (
                  <button
                    type="button"
                    data-testid="feedback-copy-md-btn"
                    onClick={handleCopyMarkdown}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono cursor-pointer ${
                      isLight
                        ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                        : 'bg-white/[0.04] border-white/[0.1] text-[#cbd5e1] hover:bg-white/[0.1]'
                    }`}
                  >
                    {copiedNotice ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    {copiedNotice ? 'Copied MD' : 'Copy Markdown'}
                  </button>
                )}
              </div>

              {visibleReports.length === 0 ? (
                <div
                  className={`rounded-xl border border-dashed p-8 text-center space-y-2 ${
                    isLight ? 'border-slate-300 text-slate-500' : 'border-white/[0.12] text-[#8f99ad]'
                  }`}
                >
                  <p className="text-sm font-medium">No reports in this view yet.</p>
                  <button
                    type="button"
                    onClick={() => setTab('submit')}
                    className="px-3.5 py-1.5 rounded-lg bg-[#38bdf8]/15 border border-[#38bdf8]/40 text-[#7dd3fc] text-xs font-semibold cursor-pointer"
                  >
                    Submit a New Report
                  </button>
                </div>
              ) : (
                <div className="space-y-3" data-testid="feedback-report-list">
                  {visibleReports.map((r) => {
                    const stMeta = FEEDBACK_STATUS_META[r.status];
                    const sevMeta = FEEDBACK_SEVERITY_META[r.severity];
                    const stepIdx = FEEDBACK_STATUS_ORDER.indexOf(r.status);
                    return (
                      <article
                        key={r.id}
                        data-testid={`feedback-card-${r.id}`}
                        data-status={r.status}
                        className={`rounded-xl border p-4 space-y-3 ${
                          isLight
                            ? 'bg-slate-50 border-slate-200'
                            : 'bg-[#0b0c12] border-white/[0.1]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                              <span
                                data-testid={`feedback-status-badge-${r.id}`}
                                className="px-2 py-0.5 rounded-full font-bold uppercase border"
                                style={{
                                  borderColor: `${stMeta.accentHex}60`,
                                  backgroundColor: `${stMeta.accentHex}18`,
                                  color: stMeta.accentHex,
                                }}
                              >
                                {stMeta.label}
                              </span>
                              <span
                                className="px-2 py-0.5 rounded-full border"
                                style={{
                                  borderColor: `${sevMeta.accentHex}50`,
                                  color: sevMeta.accentHex,
                                }}
                              >
                                {sevMeta.label}
                              </span>
                              <span className="opacity-70">{FEEDBACK_CATEGORY_META[r.category].label}</span>
                              <span className="opacity-50">· {r.screenLabel} ({r.viewport})</span>
                            </div>
                            <h3 className="text-sm font-bold">{r.title}</h3>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDelete(r.id)}
                            aria-label="Delete report"
                            className="p-1.5 rounded-lg opacity-55 hover:opacity-100 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {r.description && <p className="text-xs leading-relaxed opacity-85">{r.description}</p>}
                        {r.reproSteps && (
                          <div className="text-[11px] font-mono opacity-75 rounded-lg bg-black/25 px-3 py-2 whitespace-pre-wrap">
                            {r.reproSteps}
                          </div>
                        )}

                        {/* 5-Stage Lifecycle Pipeline Bar */}
                        <div className="grid grid-cols-5 gap-1 pt-0.5">
                          {FEEDBACK_STATUS_ORDER.map((stage, i) => (
                            <div key={stage} className="space-y-1">
                              <div
                                className="h-1.5 rounded-full transition-colors"
                                style={{
                                  backgroundColor:
                                    i <= stepIdx
                                      ? FEEDBACK_STATUS_META[stage].accentHex
                                      : isLight
                                        ? 'rgba(15,23,42,0.1)'
                                        : 'rgba(255,255,255,0.08)',
                                }}
                              />
                              <div className="text-[9px] font-mono text-center opacity-65">
                                {FEEDBACK_STATUS_META[stage].label}
                              </div>
                            </div>
                          ))}
                        </div>

                        {r.verificationNote && (
                          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 text-xs text-emerald-300 flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>
                              <strong>Verified:</strong> {r.verificationNote}
                            </span>
                          </div>
                        )}

                        {/* Workflow Action Controls */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                          <div className="text-[10px] font-mono opacity-60">
                            {r.history.length} stage event{r.history.length === 1 ? '' : 's'}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {r.status === 'fixed' && (
                              <input
                                type="text"
                                data-testid={`feedback-verify-note-${r.id}`}
                                value={noteDrafts[r.id] ?? ''}
                                onChange={(e) =>
                                  setNoteDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))
                                }
                                placeholder="Verification note (optional)"
                                className={`rounded-lg border px-2.5 py-1 text-xs w-48 focus:outline-none focus:border-[#34d399] ${
                                  isLight
                                    ? 'bg-white border-slate-300 text-slate-900'
                                    : 'bg-black/40 border-white/[0.14] text-white placeholder:text-white/35'
                                }`}
                              />
                            )}

                            {stMeta.nextStatus && (
                              <button
                                type="button"
                                data-testid={`feedback-advance-${r.id}`}
                                onClick={() => handleAdvanceStatus(r, stMeta.nextStatus!)}
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                  stMeta.nextStatus === 'verified'
                                    ? 'bg-emerald-500 text-black hover:bg-emerald-400'
                                    : isLight
                                      ? 'bg-slate-900 text-white hover:bg-slate-800'
                                      : 'bg-white text-black hover:bg-[#e2e8f0]'
                                }`}
                              >
                                {stMeta.nextStatus === 'verified' && <CheckCircle2 className="w-3.5 h-3.5" />}
                                <span>{stMeta.nextActionLabel}</span>
                                {stMeta.nextStatus !== 'verified' && <ArrowRight className="w-3 h-3" />}
                              </button>
                            )}

                            {r.status === 'verified' && (
                              <button
                                type="button"
                                data-testid={`feedback-reopen-${r.id}`}
                                onClick={() => handleAdvanceStatus(r, 'triaged')}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                                  isLight
                                    ? 'bg-slate-100 border-slate-300 text-slate-700'
                                    : 'bg-white/[0.05] border-white/[0.12] text-[#cbd5e1]'
                                }`}
                              >
                                <RotateCcw className="w-3 h-3" /> Reopen
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
