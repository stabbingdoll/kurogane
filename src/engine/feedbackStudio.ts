/**
 * KUROGANE · Feedback Studio Store & Submit-to-Verified Workflow Engine
 *
 * Pure TypeScript module (zero CSS/DOM imports; Node ESM testable).
 * Persists structured bug/UX/pedagogy reports locally across page reloads and sessions,
 * supporting the complete lifecycle:
 *   submitted -> triaged -> in_progress -> fixed -> verified
 */

export const FEEDBACK_STORAGE_KEY = 'kurogane_feedback_studio_v1';

export type FeedbackStatus = 'submitted' | 'triaged' | 'in_progress' | 'fixed' | 'verified';

export type FeedbackCategory =
  | 'bug'
  | 'ux_layout'
  | 'japanese_pedagogy'
  | 'audio_voice'
  | 'analytics_sync'
  | 'feature_idea';

export type FeedbackSeverity = 'blocker' | 'high' | 'medium' | 'low';

export interface FeedbackHistoryEntry {
  status: FeedbackStatus;
  at: number;
  note?: string;
}

export interface FeedbackReportV1 {
  schema: 1;
  id: string;
  createdAt: number;
  updatedAt: number;
  title: string;
  category: FeedbackCategory;
  severity: FeedbackSeverity;
  studio: string;
  screenLabel: string;
  viewport: string;
  theme: 'dark' | 'light';
  description: string;
  reproSteps: string;
  status: FeedbackStatus;
  verificationNote?: string;
  history: FeedbackHistoryEntry[];
}

export interface FeedbackStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const FEEDBACK_STATUS_ORDER: readonly FeedbackStatus[] = [
  'submitted',
  'triaged',
  'in_progress',
  'fixed',
  'verified',
];

export const FEEDBACK_STATUS_META: Record<
  FeedbackStatus,
  { label: string; nextActionLabel?: string; nextStatus?: FeedbackStatus; accentHex: string }
> = {
  submitted: {
    label: 'Submitted',
    nextActionLabel: 'Triage Report',
    nextStatus: 'triaged',
    accentHex: '#7dd3fc',
  },
  triaged: {
    label: 'Triaged',
    nextActionLabel: 'Start Fix',
    nextStatus: 'in_progress',
    accentHex: '#c084fc',
  },
  in_progress: {
    label: 'In Progress',
    nextActionLabel: 'Mark Fixed',
    nextStatus: 'fixed',
    accentHex: '#f59e0b',
  },
  fixed: {
    label: 'Fixed',
    nextActionLabel: 'Verify Fix',
    nextStatus: 'verified',
    accentHex: '#38bdf8',
  },
  verified: {
    label: 'Verified',
    accentHex: '#34d399',
  },
};

export const FEEDBACK_CATEGORY_META: Record<FeedbackCategory, { label: string }> = {
  bug: { label: 'Bug / Crash' },
  ux_layout: { label: 'UX / Layout' },
  japanese_pedagogy: { label: 'Japanese / Pedagogy' },
  audio_voice: { label: 'Audio / AI.RI Voice' },
  analytics_sync: { label: 'Analytics / Save Sync' },
  feature_idea: { label: 'Feature Idea' },
};

export const FEEDBACK_SEVERITY_META: Record<FeedbackSeverity, { label: string; accentHex: string }> = {
  blocker: { label: 'Blocker', accentHex: '#fb7185' },
  high: { label: 'High', accentHex: '#f97316' },
  medium: { label: 'Medium', accentHex: '#f5d076' },
  low: { label: 'Low', accentHex: '#94a3b8' },
};

function isValidStatus(v: unknown): v is FeedbackStatus {
  return typeof v === 'string' && (FEEDBACK_STATUS_ORDER as readonly string[]).includes(v);
}

function isValidCategory(v: unknown): v is FeedbackCategory {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(FEEDBACK_CATEGORY_META, v);
}

function isValidSeverity(v: unknown): v is FeedbackSeverity {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(FEEDBACK_SEVERITY_META, v);
}

function resolveDefaultStorage(): FeedbackStorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    // Ignore restricted storage environments
  }
  return null;
}

export function normalizeFeedbackReports(raw: unknown): FeedbackReportV1[] {
  if (!Array.isArray(raw)) return [];
  const out: FeedbackReportV1[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : '';
    const title = typeof r.title === 'string' && r.title.trim() ? r.title.trim() : '';
    if (!id || !title || seen.has(id)) continue;
    seen.add(id);

    const createdAt =
      typeof r.createdAt === 'number' && Number.isFinite(r.createdAt) ? r.createdAt : Date.now();
    const updatedAt =
      typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : createdAt;
    const status: FeedbackStatus = isValidStatus(r.status) ? r.status : 'submitted';
    const rawHistory = Array.isArray(r.history) ? r.history : [];
    const history: FeedbackHistoryEntry[] = rawHistory
      .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
      .map((h) => ({
        status: isValidStatus(h.status) ? h.status : 'submitted',
        at: typeof h.at === 'number' && Number.isFinite(h.at) ? h.at : createdAt,
        ...(typeof h.note === 'string' && h.note.trim() ? { note: h.note.trim() } : {}),
      }));

    if (history.length === 0) {
      history.push({ status, at: createdAt });
    }

    out.push({
      schema: 1,
      id,
      createdAt,
      updatedAt,
      title: title.slice(0, 140),
      category: isValidCategory(r.category) ? r.category : 'bug',
      severity: isValidSeverity(r.severity) ? r.severity : 'medium',
      studio: typeof r.studio === 'string' && r.studio.trim() ? r.studio.trim() : 'hub',
      screenLabel:
        typeof r.screenLabel === 'string' && r.screenLabel.trim()
          ? r.screenLabel.trim()
          : 'Training Studio',
      viewport: typeof r.viewport === 'string' && r.viewport.trim() ? r.viewport.trim() : 'unknown',
      theme: r.theme === 'light' ? 'light' : 'dark',
      description: typeof r.description === 'string' ? r.description.trim().slice(0, 2000) : '',
      reproSteps: typeof r.reproSteps === 'string' ? r.reproSteps.trim().slice(0, 2000) : '',
      status,
      ...(typeof r.verificationNote === 'string' && r.verificationNote.trim()
        ? { verificationNote: r.verificationNote.trim().slice(0, 600) }
        : {}),
      history,
    });
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function loadFeedbackReports(storage?: FeedbackStorageLike | null): FeedbackReportV1[] {
  const store = storage === undefined ? resolveDefaultStorage() : storage;
  if (!store) return [];
  try {
    const raw = store.getItem(FEEDBACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { schema?: number; reports?: unknown } | unknown[];
    if (Array.isArray(parsed)) return normalizeFeedbackReports(parsed);
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.reports)) {
      return normalizeFeedbackReports(parsed.reports);
    }
    return [];
  } catch {
    return [];
  }
}

export function saveFeedbackReports(
  reports: readonly FeedbackReportV1[],
  storage?: FeedbackStorageLike | null
): boolean {
  const store = storage === undefined ? resolveDefaultStorage() : storage;
  if (!store) return false;
  try {
    store.setItem(
      FEEDBACK_STORAGE_KEY,
      JSON.stringify({
        schema: 1,
        savedAt: Date.now(),
        reports: reports.slice(0, 200),
      })
    );
    return true;
  } catch {
    return false;
  }
}

export function createFeedbackReport(
  input: {
    title: string;
    category: FeedbackCategory;
    severity: FeedbackSeverity;
    studio: string;
    screenLabel: string;
    viewport: string;
    theme: 'dark' | 'light';
    description: string;
    reproSteps?: string;
  },
  nowMs: number = Date.now()
): FeedbackReportV1 {
  const title = input.title.trim().slice(0, 140);
  if (!title) {
    throw new Error('Feedback report title is required');
  }
  const suffix = Math.random().toString(36).slice(2, 7);
  return {
    schema: 1,
    id: `fb_${nowMs.toString(36)}_${suffix}`,
    createdAt: nowMs,
    updatedAt: nowMs,
    title,
    category: input.category,
    severity: input.severity,
    studio: input.studio.trim() || 'hub',
    screenLabel: input.screenLabel.trim() || 'Training Studio',
    viewport: input.viewport.trim() || 'unknown',
    theme: input.theme,
    description: input.description.trim().slice(0, 2000),
    reproSteps: (input.reproSteps ?? '').trim().slice(0, 2000),
    status: 'submitted',
    history: [{ status: 'submitted', at: nowMs, note: 'Report submitted in Feedback Studio' }],
  };
}

export function transitionFeedbackReport(
  reports: readonly FeedbackReportV1[],
  reportId: string,
  nextStatus: FeedbackStatus,
  note?: string,
  nowMs: number = Date.now()
): FeedbackReportV1[] {
  const cleanNote = note?.trim().slice(0, 600);
  return reports.map((r) => {
    if (r.id !== reportId) return r;
    const nextHistory: FeedbackHistoryEntry[] = [
      ...r.history,
      {
        status: nextStatus,
        at: nowMs,
        ...(cleanNote ? { note: cleanNote } : {}),
      },
    ];
    return {
      ...r,
      status: nextStatus,
      updatedAt: nowMs,
      ...(nextStatus === 'verified' && cleanNote ? { verificationNote: cleanNote } : {}),
      history: nextHistory,
    };
  });
}

export function deleteFeedbackReport(
  reports: readonly FeedbackReportV1[],
  reportId: string
): FeedbackReportV1[] {
  return reports.filter((r) => r.id !== reportId);
}

export function exportFeedbackReportsMarkdown(reports: readonly FeedbackReportV1[]): string {
  if (reports.length === 0) return '# Kurogane Feedback Studio\n\nNo reports recorded.\n';
  const lines: string[] = [
    '# Kurogane Feedback Studio Reports',
    '',
    `Exported: ${new Date().toISOString()} (${reports.length} report${reports.length === 1 ? '' : 's'})`,
    '',
  ];
  for (const r of reports) {
    lines.push(`## [${FEEDBACK_STATUS_META[r.status].label.toUpperCase()}] ${r.title}`);
    lines.push(
      `- **ID:** \`${r.id}\` | **Category:** ${FEEDBACK_CATEGORY_META[r.category].label} | **Severity:** ${FEEDBACK_SEVERITY_META[r.severity].label}`
    );
    lines.push(`- **Context:** ${r.screenLabel} (\`${r.studio}\`) | ${r.viewport} | ${r.theme} mode`);
    if (r.description) lines.push(`- **Details:** ${r.description}`);
    if (r.reproSteps) lines.push(`- **Repro:** ${r.reproSteps}`);
    if (r.verificationNote) lines.push(`- **Verification:** ${r.verificationNote}`);
    lines.push('');
  }
  return lines.join('\n');
}
