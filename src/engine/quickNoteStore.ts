/**
 * KUROGANE · Global Floating QuickNote Notepad Persistence Store
 *
 * Pure TypeScript module (zero CSS/DOM imports; Node ESM testable).
 * Persists note title, sanitized rich body HTML, checklist items, micro-pill tags,
 * and floating window geometry (position, size, pinned, dense opacity, minimized/open)
 * automatically and on explicit Save across reloads and sessions.
 */

export const QUICKNOTE_STORAGE_KEY = 'kurogane_quicknote_v1';

export interface QuickNoteChecklistItem {
  id: string;
  text: string;
  checked: boolean;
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

export function createDefaultQuickNoteState(nowMs: number = Date.now()): QuickNoteStateV1 {
  return {
    schema: 1,
    open: false,
    minimized: false,
    pinned: true,
    denseMode: false,
    autoSave: true,
    x: -1,
    y: -1,
    width: 320,
    height: 340,
    fontSize: QUICKNOTE_DEFAULT_FONT_SIZE,
    title: 'Study Notes',
    tags: ['#kanji', '#grammar'],
    bodyHtml: '',
    checklist: [],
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

export function normalizeQuickNoteState(raw: unknown): QuickNoteStateV1 {
  const base = createDefaultQuickNoteState();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;

  const tags: string[] = [];
  if (Array.isArray(r.tags)) {
    const seen = new Set<string>();
    for (const t of r.tags) {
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
  } else {
    tags.push(...base.tags);
  }

  const checklist: QuickNoteChecklistItem[] = [];
  if (Array.isArray(r.checklist)) {
    const seen = new Set<string>();
    for (const item of r.checklist) {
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
  }

  return {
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
    title: typeof r.title === 'string' ? r.title.slice(0, 120) : base.title,
    tags,
    bodyHtml: typeof r.bodyHtml === 'string' ? sanitizeQuickNoteHtml(r.bodyHtml) : '',
    checklist,
    savedAt:
      typeof r.savedAt === 'number' && Number.isFinite(r.savedAt) ? r.savedAt : base.savedAt,
  };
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
    const normalized = normalizeQuickNoteState({
      ...state,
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
