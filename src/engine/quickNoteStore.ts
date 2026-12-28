/**
 * KUROGANE · Global Floating QuickNote Multi-Document Notepad Persistence Store
 *
 * Pure TypeScript module (zero CSS/DOM imports; Node ESM testable).
 * Persists multiple named study notes (title, tags, sanitized rich HTML, checklist)
 * plus floating window geometry (position, size, pinned, dense opacity, font size)
 * automatically and on explicit Save across reloads and sessions.
 *
 * Lossless migration: legacy single-note v1 saves automatically migrate into `documents[0]`
 * and top-level `title`, `tags`, `bodyHtml`, `checklist`, `savedAt` stay mirrored to the
 * active document for full backward compatibility.
 */

export const QUICKNOTE_STORAGE_KEY = 'kurogane_quicknote_v1';

export interface QuickNoteChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface QuickNoteDocument {
  id: string;
  title: string;
  tags: string[];
  bodyHtml: string;
  checklist: QuickNoteChecklistItem[];
  createdAt: number;
  updatedAt: number;
}

export interface QuickNoteStateV1 {
  schema: 1;
  open: boolean;
  minimized: boolean;
  pinned: boolean;
  denseMode: boolean;
  /** When true (default), every edit persists immediately across sessions. */
  autoSave: boolean;
  /** Sentinel -1 means auto-anchor cleanly inside the right side of the viewport. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Editor text font size in pixels (10..28, default 13). */
  fontSize: number;
  /** Multi-document list (always >= 1 document). */
  documents: QuickNoteDocument[];
  /** Currently active document id inside `documents`. */
  activeDocumentId: string;
  /** Legacy-mirrored fields synced to the active document for backward compatibility. */
  title: string;
  tags: string[];
  bodyHtml: string;
  checklist: QuickNoteChecklistItem[];
  savedAt: number;
}

export interface QuickNoteStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const MIN_WIDTH = 264;
const MAX_WIDTH = 760;
const MIN_HEIGHT = 180;
const MAX_HEIGHT = 760;
export const QUICKNOTE_MIN_FONT_SIZE = 10;
export const QUICKNOTE_MAX_FONT_SIZE = 28;
export const QUICKNOTE_DEFAULT_FONT_SIZE = 13;

function resolveDefaultStorage(): QuickNoteStorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    // Ignore restricted storage environments
  }
  return null;
}

function mirrorActiveDocument(state: QuickNoteStateV1): QuickNoteStateV1 {
  const active =
    state.documents.find((d) => d.id === state.activeDocumentId) ?? state.documents[0];
  if (!active) return state;
  return {
    ...state,
    activeDocumentId: active.id,
    title: active.title,
    tags: active.tags,
    bodyHtml: active.bodyHtml,
    checklist: active.checklist,
  };
}

export function createQuickNoteDocumentObj(
  nowMs: number = Date.now(),
  title: string = 'Study Notes',
  id?: string
): QuickNoteDocument {
  return {
    id: id && id.trim() ? id.trim() : `qn_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    title: title.slice(0, 120) || 'Untitled Note',
    tags: ['#kanji', '#grammar'],
    bodyHtml: '',
    checklist: [],
    createdAt: nowMs,
    updatedAt: nowMs,
  };
}

export function createDefaultQuickNoteState(nowMs: number = Date.now()): QuickNoteStateV1 {
  const initialDoc = createQuickNoteDocumentObj(nowMs, 'Study Notes', 'doc_default');
  return {
    schema: 1,
    open: false,
    minimized: false,
    pinned: true,
    denseMode: false,
    autoSave: true,
    x: -1,
    y: -1,
    width: 340,
    height: 368,
    fontSize: QUICKNOTE_DEFAULT_FONT_SIZE,
    documents: [initialDoc],
    activeDocumentId: initialDoc.id,
    title: initialDoc.title,
    tags: initialDoc.tags,
    bodyHtml: initialDoc.bodyHtml,
    checklist: initialDoc.checklist,
    savedAt: nowMs,
  };
}

/**
 * Strips potentially unsafe script/event/iframe markup while preserving the QuickNote
 * formatting primitives (bold, italic, neon highlight marks, bullet lists, inline code, line breaks).
 */
export function sanitizeQuickNoteHtml(raw: string): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<(script|style|iframe|object|embed|svg|form)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|svg|form)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '')
    .slice(0, 32_000);
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function normalizeTags(rawTags: unknown, fallback: string[]): string[] {
  if (!Array.isArray(rawTags)) return [...fallback];
  const tags: string[] = [];
  const seen = new Set<string>();
  for (const t of rawTags) {
    if (typeof t !== 'string') continue;
    const clean = t.trim().slice(0, 28);
    if (!clean) continue;
    const formatted = clean.startsWith('#') ? clean : `#${clean}`;
    const key = formatted.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(formatted);
    if (tags.length >= 12) break;
  }
  return tags;
}

function normalizeChecklist(rawList: unknown): QuickNoteChecklistItem[] {
  if (!Array.isArray(rawList)) return [];
  const checklist: QuickNoteChecklistItem[] = [];
  const seen = new Set<string>();
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const it = item as Record<string, unknown>;
    const id =
      typeof it.id === 'string' && it.id.trim()
        ? it.id.trim()
        : `chk_${checklist.length + 1}`;
    if (seen.has(id)) continue;
    seen.add(id);
    checklist.push({
      id,
      text: typeof it.text === 'string' ? it.text.slice(0, 240) : '',
      checked: Boolean(it.checked),
    });
    if (checklist.length >= 40) break;
  }
  return checklist;
}

export function normalizeQuickNoteState(raw: unknown): QuickNoteStateV1 {
  const base = createDefaultQuickNoteState();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const savedAt =
    typeof r.savedAt === 'number' && Number.isFinite(r.savedAt) ? r.savedAt : base.savedAt;

  // Migrate legacy single-note v1 OR normalize multi-doc documents[]
  const documents: QuickNoteDocument[] = [];
  if (Array.isArray(r.documents) && r.documents.length > 0) {
    const seenIds = new Set<string>();
    for (const d of r.documents) {
      if (!d || typeof d !== 'object') continue;
      const doc = d as Record<string, unknown>;
      const id =
        typeof doc.id === 'string' && doc.id.trim()
          ? doc.id.trim().slice(0, 64)
          : `doc_${documents.length + 1}`;
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      documents.push({
        id,
        title: typeof doc.title === 'string' ? doc.title.slice(0, 120) : 'Untitled Note',
        tags: normalizeTags(doc.tags, []),
        bodyHtml: typeof doc.bodyHtml === 'string' ? sanitizeQuickNoteHtml(doc.bodyHtml) : '',
        checklist: normalizeChecklist(doc.checklist),
        createdAt:
          typeof doc.createdAt === 'number' && Number.isFinite(doc.createdAt)
            ? doc.createdAt
            : savedAt,
        updatedAt:
          typeof doc.updatedAt === 'number' && Number.isFinite(doc.updatedAt)
            ? doc.updatedAt
            : savedAt,
      });
      if (documents.length >= 30) break;
    }
  }

  if (documents.length === 0) {
    // Lossless migration from legacy single-note payload
    documents.push({
      id: 'doc_default',
      title: typeof r.title === 'string' ? r.title.slice(0, 120) : base.title,
      tags: normalizeTags(r.tags, base.tags),
      bodyHtml: typeof r.bodyHtml === 'string' ? sanitizeQuickNoteHtml(r.bodyHtml) : '',
      checklist: normalizeChecklist(r.checklist),
      createdAt: savedAt,
      updatedAt: savedAt,
    });
  }

  const rawActiveId = typeof r.activeDocumentId === 'string' ? r.activeDocumentId : '';
  const activeDoc = documents.find((d) => d.id === rawActiveId) ?? documents[0];

  // If caller mutated legacy top-level fields without updating documents[], sync them cleanly when 1 doc exists
  if (
    !Array.isArray(r.documents) &&
    typeof r.bodyHtml === 'string' &&
    activeDoc.bodyHtml !== sanitizeQuickNoteHtml(r.bodyHtml)
  ) {
    activeDoc.bodyHtml = sanitizeQuickNoteHtml(r.bodyHtml);
  }

  return mirrorActiveDocument({
    schema: 1,
    open: Boolean(r.open),
    minimized: Boolean(r.minimized),
    pinned: typeof r.pinned === 'boolean' ? r.pinned : true,
    denseMode: Boolean(r.denseMode),
    autoSave: typeof r.autoSave === 'boolean' ? r.autoSave : true,
    x: typeof r.x === 'number' && Number.isFinite(r.x) ? Math.round(r.x) : -1,
    y: typeof r.y === 'number' && Number.isFinite(r.y) ? Math.round(r.y) : -1,
    width:
      typeof r.width === 'number' && Number.isFinite(r.width)
        ? clamp(r.width, MIN_WIDTH, MAX_WIDTH)
        : base.width,
    height:
      typeof r.height === 'number' && Number.isFinite(r.height)
        ? clamp(r.height, MIN_HEIGHT, MAX_HEIGHT)
        : base.height,
    fontSize:
      typeof r.fontSize === 'number' && Number.isFinite(r.fontSize)
        ? clamp(r.fontSize, QUICKNOTE_MIN_FONT_SIZE, QUICKNOTE_MAX_FONT_SIZE)
        : QUICKNOTE_DEFAULT_FONT_SIZE,
    documents,
    activeDocumentId: activeDoc.id,
    title: activeDoc.title,
    tags: activeDoc.tags,
    bodyHtml: activeDoc.bodyHtml,
    checklist: activeDoc.checklist,
    savedAt,
  });
}

// =============================================================================
// MULTI-DOCUMENT PURE CRUD HELPERS
// =============================================================================

export function createQuickNoteDocument(
  state: QuickNoteStateV1,
  title?: string,
  nowMs: number = Date.now()
): QuickNoteStateV1 {
  const nextIndex = state.documents.length + 1;
  const doc = createQuickNoteDocumentObj(
    nowMs,
    title && title.trim() ? title.trim() : `Note ${nextIndex}`
  );
  doc.tags = [];
  return mirrorActiveDocument({
    ...state,
    documents: [...state.documents, doc],
    activeDocumentId: doc.id,
    savedAt: nowMs,
  });
}

export function selectQuickNoteDocument(
  state: QuickNoteStateV1,
  docId: string
): QuickNoteStateV1 {
  if (!state.documents.some((d) => d.id === docId)) return state;
  return mirrorActiveDocument({
    ...state,
    activeDocumentId: docId,
  });
}

export function renameQuickNoteDocument(
  state: QuickNoteStateV1,
  docId: string,
  nextTitle: string,
  nowMs: number = Date.now()
): QuickNoteStateV1 {
  const cleanTitle = nextTitle.slice(0, 120);
  const documents = state.documents.map((d) =>
    d.id === docId ? { ...d, title: cleanTitle, updatedAt: nowMs } : d
  );
  return mirrorActiveDocument({ ...state, documents });
}

export function deleteQuickNoteDocument(
  state: QuickNoteStateV1,
  docId: string,
  nowMs: number = Date.now()
): QuickNoteStateV1 {
  // Safety guard: never leave 0 documents
  if (state.documents.length <= 1) return state;
  const remaining = state.documents.filter((d) => d.id !== docId);
  if (remaining.length === state.documents.length) return state;
  const nextActiveId =
    state.activeDocumentId === docId ? remaining[0].id : state.activeDocumentId;
  return mirrorActiveDocument({
    ...state,
    documents: remaining,
    activeDocumentId: nextActiveId,
    savedAt: nowMs,
  });
}

export function updateActiveQuickNoteDocument(
  state: QuickNoteStateV1,
  patch: Partial<Pick<QuickNoteDocument, 'title' | 'tags' | 'bodyHtml' | 'checklist'>>,
  nowMs: number = Date.now()
): QuickNoteStateV1 {
  const documents = state.documents.map((d) => {
    if (d.id !== state.activeDocumentId) return d;
    return {
      ...d,
      ...(patch.title !== undefined ? { title: patch.title.slice(0, 120) } : {}),
      ...(patch.tags !== undefined ? { tags: patch.tags } : {}),
      ...(patch.bodyHtml !== undefined
        ? { bodyHtml: sanitizeQuickNoteHtml(patch.bodyHtml) }
        : {}),
      ...(patch.checklist !== undefined ? { checklist: patch.checklist } : {}),
      updatedAt: nowMs,
    };
  });
  return mirrorActiveDocument({ ...state, documents });
}

export function loadQuickNoteState(storage?: QuickNoteStorageLike | null): QuickNoteStateV1 {
  const store = storage === undefined ? resolveDefaultStorage() : storage;
  if (!store) return createDefaultQuickNoteState();
  try {
    const raw = store.getItem(QUICKNOTE_STORAGE_KEY);
    if (!raw) return createDefaultQuickNoteState();
    return normalizeQuickNoteState(JSON.parse(raw));
  } catch {
    return createDefaultQuickNoteState();
  }
}

export function saveQuickNoteState(
  state: QuickNoteStateV1,
  storage?: QuickNoteStorageLike | null
): boolean {
  const store = storage === undefined ? resolveDefaultStorage() : storage;
  if (!store) return false;
  try {
    // Ensure mirrored top-level edits persist cleanly into the active document
    const synced = updateActiveQuickNoteDocument(state, {
      title: state.title,
      tags: state.tags,
      bodyHtml: state.bodyHtml,
      checklist: state.checklist,
    });
    const normalized = normalizeQuickNoteState({
      ...synced,
      savedAt: state.savedAt || Date.now(),
    });
    store.setItem(QUICKNOTE_STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}

export function stripQuickNoteHtmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(div|p|li)>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .trim();
}

export function countQuickNoteWords(
  bodyHtml: string,
  checklist: readonly QuickNoteChecklistItem[]
): number {
  const combined = `${stripQuickNoteHtmlToText(bodyHtml)} ${checklist.map((c) => c.text).join(' ')}`.trim();
  if (!combined) return 0;
  return combined.split(/\s+/).filter(Boolean).length;
}
