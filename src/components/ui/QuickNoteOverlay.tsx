import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  Bug,
  Check,
  CheckSquare,
  Code,
  Contrast,
  Highlighter,
  List,
  Minus,
  Pin,
  Plus,
  Save,
  StickyNote,
  Type,
  X,
} from 'lucide-react';
import {
  countQuickNoteWords,
  createQuickNoteDocument,
  deleteQuickNoteDocument,
  loadQuickNoteState,
  QUICKNOTE_DEFAULT_FONT_SIZE,
  QUICKNOTE_MAX_FONT_SIZE,
  QUICKNOTE_MIN_FONT_SIZE,
  QUICKNOTE_STORAGE_KEY,
  renameQuickNoteDocument,
  sanitizeQuickNoteHtml,
  saveQuickNoteState,
  selectQuickNoteDocument,
  updateActiveQuickNoteDocument,
  type QuickNoteChecklistItem,
  type QuickNoteStateV1,
} from '../../engine/quickNoteStore';
import { playSound } from '../../engine/soundEngine';
import { FluxVolumeSlider } from './FluxVolumeSlider';
import './quickNote.css';

function clampPosition(x: number, y: number, width: number, height: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: Math.max(12, x), y: Math.max(12, y) };
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const defaultX = Math.max(16, vw - width - 24);
  const defaultY = Math.max(16, vh - height - 76);
  const rawX = x < 0 ? defaultX : x;
  const rawY = y < 0 ? defaultY : y;
  return {
    x: Math.max(12, Math.min(Math.max(12, vw - Math.min(width, vw - 24) - 12), rawX)),
    y: Math.max(12, Math.min(Math.max(12, vh - 64), rawY)),
  };
}

function formatSavedRelative(savedAt: number, nowMs: number, autoSave: boolean, dirty: boolean): string {
  if (dirty) return 'Unsaved changes';
  const prefix = autoSave ? 'Auto' : 'Saved';
  const diffSec = Math.max(0, Math.floor((nowMs - savedAt) / 1000));
  if (diffSec < 5) return `${prefix} • just now`;
  if (diffSec < 60) return `${prefix} • ${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${prefix} • ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `${prefix} • ${diffHr}h ago`;
}

interface QuickNoteOverlayProps {
  onOpenFeedback?: () => void;
}

export const QuickNoteOverlay: React.FC<QuickNoteOverlayProps> = ({ onOpenFeedback }) => {
  const [note, setNote] = useState<QuickNoteStateV1>(() => loadQuickNoteState());
  const [dragging, setDragging] = useState(false);
  const [fontOpen, setFontOpen] = useState(false);
  const [saveFlash, setSaveFlash] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [addingTag, setAddingTag] = useState(false);
  const [tagDraft, setTagDraft] = useState('');
  const [listActive, setListActive] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now);
  const [renamingDocId, setRenamingDocId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const editorRef = useRef<HTMLDivElement | null>(null);
  const noteRef = useRef(note);
  noteRef.current = note;

  // Hydrate contentEditable innerHTML whenever window opens/un-minimizes OR active document changes
  const hydratedKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!note.open || note.minimized) {
      hydratedKeyRef.current = null;
      return;
    }
    if (editorRef.current && hydratedKeyRef.current !== note.activeDocumentId) {
      editorRef.current.innerHTML = note.bodyHtml;
      hydratedKeyRef.current = note.activeDocumentId;
    }
  }, [note.open, note.minimized, note.activeDocumentId, note.bodyHtml]);

  // Update relative saved timestamp gently every 15s while open
  useEffect(() => {
    if (!note.open) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, [note.open]);

  // Global Alt+N keyboard toggle (safe when not inside an input)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setNote((prev) => {
          const next = { ...prev, open: !prev.open, minimized: false };
          saveQuickNoteState(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Re-clamp position on viewport resize so window never drifts off-screen
  useEffect(() => {
    const onResize = () => {
      setNote((prev) => {
        if (prev.x < 0 && prev.y < 0) return prev;
        const clamped = clampPosition(prev.x, prev.y, prev.width, prev.height);
        if (clamped.x === prev.x && clamped.y === prev.y) return prev;
        return { ...prev, x: clamped.x, y: clamped.y };
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Flush any pending auto-save on tab hide / reload / close (including Japanese IME edits)
  useEffect(() => {
    const flushAutoSave = () => {
      if (!noteRef.current.autoSave) return;
      const html = editorRef.current
        ? sanitizeQuickNoteHtml(editorRef.current.innerHTML)
        : noteRef.current.bodyHtml;
      if (html !== noteRef.current.bodyHtml || isDirty) {
        const next: QuickNoteStateV1 = {
          ...noteRef.current,
          bodyHtml: html,
          savedAt: Date.now(),
        };
        saveQuickNoteState(next);
        noteRef.current = next;
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushAutoSave();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key !== QUICKNOTE_STORAGE_KEY || !e.newValue) return;
      // Avoid overwriting active editor text while user is focused inside QuickNote
      if (editorRef.current && document.activeElement === editorRef.current) return;
      setNote(loadQuickNoteState());
      hydratedKeyRef.current = null;
    };
    window.addEventListener('beforeunload', flushAutoSave);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('beforeunload', flushAutoSave);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('storage', onStorage);
    };
  }, [isDirty]);

  const flushEditorIntoState = useCallback((base: QuickNoteStateV1): QuickNoteStateV1 => {
    if (!editorRef.current) return base;
    const html = sanitizeQuickNoteHtml(editorRef.current.innerHTML);
    return updateActiveQuickNoteDocument(base, { bodyHtml: html });
  }, []);

  const commitState = useCallback(
    (updater: (prev: QuickNoteStateV1) => QuickNoteStateV1, touchSavedAt = true) => {
      setNote((prev) => {
        const updatedRaw = updater(prev);
        const updated = touchSavedAt
          ? updateActiveQuickNoteDocument(updatedRaw, {
              title: updatedRaw.title,
              tags: updatedRaw.tags,
              bodyHtml: updatedRaw.bodyHtml,
              checklist: updatedRaw.checklist,
            })
          : updatedRaw;
        const shouldPersist = !touchSavedAt || updated.autoSave;
        const next: QuickNoteStateV1 =
          touchSavedAt && updated.autoSave ? { ...updated, savedAt: Date.now() } : updated;
        if (shouldPersist) {
          saveQuickNoteState(next);
        }
        if (touchSavedAt) {
          setIsDirty(!updated.autoSave);
          if (updated.autoSave) setNowTick(Date.now());
        }
        return next;
      });
    },
    []
  );

  const handleSelectDocument = useCallback(
    (docId: string) => {
      if (docId === noteRef.current.activeDocumentId) return;
      setNote((prev) => {
        const flushed = flushEditorIntoState(prev);
        const next = selectQuickNoteDocument(flushed, docId);
        saveQuickNoteState(next);
        return next;
      });
      setIsDirty(false);
      playSound('uiClick');
    },
    [flushEditorIntoState]
  );

  const handleCreateDocument = useCallback(() => {
    setNote((prev) => {
      const flushed = flushEditorIntoState(prev);
      const next = createQuickNoteDocument(flushed);
      saveQuickNoteState(next);
      return next;
    });
    setIsDirty(false);
    playSound('uiClick');
  }, [flushEditorIntoState]);

  const handleDeleteDocument = useCallback(
    (docId: string) => {
      setNote((prev) => {
        if (prev.documents.length <= 1) return prev;
        const flushed = flushEditorIntoState(prev);
        const next = deleteQuickNoteDocument(flushed, docId);
        saveQuickNoteState(next);
        return next;
      });
      setIsDirty(false);
      playSound('uiClick');
    },
    [flushEditorIntoState]
  );

  const handleCommitRename = useCallback((docId: string, nextTitle: string) => {
    const clean = nextTitle.trim() || 'Untitled Note';
    setNote((prev) => {
      const next = renameQuickNoteDocument(prev, docId, clean);
      saveQuickNoteState(next);
      return next;
    });
    setRenamingDocId(null);
  }, []);

  const handleExplicitSave = useCallback(() => {
    const html = editorRef.current ? sanitizeQuickNoteHtml(editorRef.current.innerHTML) : noteRef.current.bodyHtml;
    const synced = updateActiveQuickNoteDocument(noteRef.current, { bodyHtml: html });
    const next: QuickNoteStateV1 = {
      ...synced,
      savedAt: Date.now(),
    };
    setNote(next);
    saveQuickNoteState(next);
    setIsDirty(false);
    setNowTick(Date.now());
    setSaveFlash(true);
    playSound('choiceSelect');
    window.setTimeout(() => setSaveFlash(false), 1200);
  }, []);

  const handleToggleAutoSave = useCallback(() => {
    setNote((prev) => {
      const nextAuto = !prev.autoSave;
      const html = editorRef.current ? sanitizeQuickNoteHtml(editorRef.current.innerHTML) : prev.bodyHtml;
      const next: QuickNoteStateV1 = {
        ...prev,
        bodyHtml: html,
        autoSave: nextAuto,
        savedAt: nextAuto ? Date.now() : prev.savedAt,
      };
      // Always persist the toggle preference (and flush content when turning Auto-Save ON)
      saveQuickNoteState(next);
      if (nextAuto) {
        setIsDirty(false);
        setNowTick(Date.now());
      }
      return next;
    });
  }, []);

  const handleEditorInput = useCallback(() => {
    if (!editorRef.current) return;
    const html = sanitizeQuickNoteHtml(editorRef.current.innerHTML);
    commitState((prev) => ({ ...prev, bodyHtml: html }), true);
  }, [commitState]);

  // Pointer-events smooth drag via top header bar
  const handleStartDrag = (e: React.PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('[data-qn-control]')) return;
    e.preventDefault();
    const pos = clampPosition(note.x, note.y, note.width, note.height);
    const startOffsetX = e.clientX - pos.x;
    const startOffsetY = e.clientY - pos.y;
    setDragging(true);

    const onMove = (ev: PointerEvent) => {
      const clamped = clampPosition(
        ev.clientX - startOffsetX,
        ev.clientY - startOffsetY,
        noteRef.current.width,
        noteRef.current.height
      );
      setNote((prev) => ({ ...prev, x: clamped.x, y: clamped.y }));
    };
    const onUp = () => {
      setDragging(false);
      saveQuickNoteState(noteRef.current);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Pointer-events smooth corner / edge resize
  const handleStartResize = (
    e: React.PointerEvent<HTMLDivElement>,
    axes: { horizontal?: boolean; vertical?: boolean }
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const startW = noteRef.current.width;
    const startH = noteRef.current.height;
    const startX = e.clientX;
    const startY = e.clientY;

    const onMove = (ev: PointerEvent) => {
      setNote((prev) => {
        const nextW = axes.horizontal
          ? Math.max(264, Math.min(760, Math.round(startW + (ev.clientX - startX))))
          : prev.width;
        const nextH = axes.vertical
          ? Math.max(180, Math.min(760, Math.round(startH + (ev.clientY - startY))))
          : prev.height;
        return { ...prev, width: nextW, height: nextH };
      });
    };
    const onUp = () => {
      saveQuickNoteState(noteRef.current);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Formatting toolbar actions (mirroring notepad.txt)
  const toggleHighlightSelection = () => {
    const editor = editorRef.current;
    if (!editor) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) return;

    const existingMark =
      range.commonAncestorContainer.nodeType === 3
        ? range.commonAncestorContainer.parentElement?.closest('mark.neon-highlight')
        : (range.commonAncestorContainer as Element).closest?.('mark.neon-highlight');

    if (existingMark) {
      const textNode = document.createTextNode(existingMark.textContent ?? '');
      existingMark.replaceWith(textNode);
    } else {
      const mark = document.createElement('mark');
      mark.className = 'neon-highlight';
      try {
        range.surroundContents(mark);
      } catch {
        const frag = range.extractContents();
        mark.appendChild(frag);
        range.insertNode(mark);
      }
    }
    handleEditorInput();
  };

  const handleFormat = (fmt: 'bold' | 'highlight' | 'list' | 'checklist' | 'code') => {
    const editor = editorRef.current;
    if (fmt === 'bold' && editor) {
      editor.focus();
      document.execCommand('bold', false);
      handleEditorInput();
      return;
    }
    if (fmt === 'highlight') {
      toggleHighlightSelection();
      return;
    }
    if (fmt === 'list' && editor) {
      editor.focus();
      document.execCommand('insertUnorderedList', false);
      setListActive(document.queryCommandState('insertUnorderedList'));
      handleEditorInput();
      return;
    }
    if (fmt === 'checklist') {
      const newItem: QuickNoteChecklistItem = {
        id: `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        text: '',
        checked: false,
      };
      commitState((prev) => ({
        ...prev,
        checklist: [...prev.checklist, newItem],
      }));
      return;
    }
    if (fmt === 'code' && editor) {
      editor.focus();
      const sel = window.getSelection();
      const selectedText = sel && !sel.isCollapsed ? sel.toString() : '読み / memo';
      const codeEl = document.createElement('code');
      codeEl.textContent = selectedText;
      if (sel && sel.rangeCount > 0 && editor.contains(sel.getRangeAt(0).commonAncestorContainer)) {
        const range = sel.getRangeAt(0);
        range.deleteContents();
        range.insertNode(codeEl);
        range.setStartAfter(codeEl);
        range.collapse(true);
      } else {
        editor.appendChild(document.createTextNode(' '));
        editor.appendChild(codeEl);
      }
      handleEditorInput();
    }
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tagDraft.trim().replace(/^#+/, '').slice(0, 24);
    if (!cleaned) {
      setAddingTag(false);
      return;
    }
    const formatted = `#${cleaned}`;
    commitState((prev) => ({
      ...prev,
      tags: prev.tags.some((t) => t.toLowerCase() === formatted.toLowerCase())
        ? prev.tags
        : [...prev.tags, formatted].slice(0, 12),
    }));
    setTagDraft('');
    setAddingTag(false);
  };

  const wordCount = useMemo(
    () => countQuickNoteWords(note.bodyHtml, note.checklist),
    [note.bodyHtml, note.checklist]
  );

  const pos = clampPosition(note.x, note.y, note.width, note.height);

  return (
    <>
      {/* Global Bottom-Right Floating Dock: Feedback Studio + QuickNote Notepad (Available on Every Screen) */}
      <div className="fixed bottom-4 right-4 z-[85] flex items-center gap-2 select-none">
        {onOpenFeedback && (
          <button
            type="button"
            data-testid="global-feedback-btn"
            title="Open Feedback Studio"
            onClick={() => {
              playSound('modalOpen');
              onOpenFeedback();
            }}
            className="qn-launcher-pill inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium cursor-pointer"
          >
            <Bug className="w-3.5 h-3.5 text-[#38bdf8]" />
            <span>Feedback</span>
          </button>
        )}

        <button
          type="button"
          data-testid="quicknote-toggle-btn"
          aria-expanded={note.open}
          title="Toggle QuickNote Notepad (Alt+N)"
          onClick={() => {
            playSound(note.open ? 'modalClose' : 'modalOpen');
            commitState((prev) => ({ ...prev, open: !prev.open, minimized: false }), false);
          }}
          className={`qn-launcher-pill inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-medium cursor-pointer ${
            note.open ? 'is-open' : ''
          }`}
        >
          <span
            className="w-2 h-2 rounded-full bg-[#00F0FF] shrink-0"
            style={{ boxShadow: '0 0 8px rgba(0, 240, 255, 0.85)' }}
            aria-hidden="true"
          />
          <StickyNote className="w-3.5 h-3.5 text-[#7DF9FF]" />
          <span>QuickNote</span>
          {wordCount > 0 && (
            <span className="qn-font-mono text-[10px] text-white/55 tabular-nums">
              {wordCount}w
            </span>
          )}
        </button>
      </div>

      {/* Floating Draggable, Resizable Obsidian & Neon Glass Window */}
      {note.open && (
        <section
          data-testid="quicknote-window"
          aria-label="QuickNote floating editor"
          onKeyDown={(e) => {
            // Let Alt+N still toggle QuickNote closed from inside the editor.
            if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'n') return;
            e.stopPropagation();
            e.nativeEvent.stopPropagation();
          }}
          onKeyUp={(e) => {
            e.stopPropagation();
            e.nativeEvent.stopPropagation();
          }}
          onKeyPress={(e) => {
            e.stopPropagation();
            e.nativeEvent.stopPropagation();
          }}
          style={{
            left: `${pos.x}px`,
            top: `${pos.y}px`,
            width: `${note.width}px`,
            height: note.minimized ? 'auto' : `${note.height}px`,
            zIndex: note.pinned ? 110 : 75,
          }}
          className={`qn-glass-window flex flex-col overflow-hidden select-none ${
            note.denseMode ? 'qn-dense-mode' : ''
          } ${dragging ? 'qn-is-dragging' : ''} ${note.minimized ? 'qn-minimized' : ''}`}
        >
          {/* 1. Draggable Top Header Bar (Slim Bezel) */}
          <header
            data-testid="quicknote-drag-handle"
            onPointerDown={handleStartDrag}
            className="flex items-center justify-between px-2.5 py-1.5 border-b border-white/[0.08] cursor-grab active:cursor-grabbing shrink-0"
          >
            <div className="flex items-center gap-1.5">
              <div
                className="flex items-center justify-center text-white/35 hover:text-white/70 transition-colors"
                title="Drag to move window"
              >
                <svg width="8" height="12" viewBox="0 0 10 14" fill="currentColor" aria-hidden="true">
                  <circle cx="2" cy="2" r="1.15" />
                  <circle cx="8" cy="2" r="1.15" />
                  <circle cx="2" cy="7" r="1.15" />
                  <circle cx="8" cy="7" r="1.15" />
                  <circle cx="2" cy="12" r="1.15" />
                  <circle cx="8" cy="12" r="1.15" />
                </svg>
              </div>

              <span
                className="w-1.5 h-1.5 rounded-full bg-[#00F0FF]"
                style={{ boxShadow: '0 0 6px rgba(0, 240, 255, 0.85)' }}
                aria-hidden="true"
              />
              <span className="text-[11px] font-medium tracking-wide text-white/90">QuickNote</span>
            </div>

            {/* Right: Text Size, Pin, Opacity, Minimize, Close */}
            <div className="flex items-center gap-0.5" data-qn-control="true">
              <button
                type="button"
                data-testid="quicknote-font-btn"
                aria-pressed={fontOpen}
                title="Adjust text size"
                onClick={() => setFontOpen((v) => !v)}
                className={`w-[22px] h-[22px] rounded-md flex items-center justify-center border transition-colors cursor-pointer ${
                  fontOpen
                    ? 'bg-[#00F0FF]/[0.12] border-[#00F0FF]/35 text-[#00F0FF]'
                    : 'bg-white/[0.04] hover:bg-white/[0.10] border-white/[0.08] text-white/65 hover:text-white'
                }`}
              >
                <Type className="w-3 h-3" />
              </button>

              <button
                type="button"
                data-testid="quicknote-pin-btn"
                aria-pressed={note.pinned}
                title={note.pinned ? 'Pinned on top' : 'Pin on top'}
                onClick={() => commitState((prev) => ({ ...prev, pinned: !prev.pinned }), false)}
                className={`w-[22px] h-[22px] rounded-md flex items-center justify-center border transition-colors cursor-pointer ${
                  note.pinned
                    ? 'bg-[#00F0FF]/[0.12] border-[#00F0FF]/35 text-[#00F0FF]'
                    : 'bg-white/[0.04] hover:bg-white/[0.10] border-white/[0.08] text-white/65 hover:text-white'
                }`}
                style={
                  note.pinned
                    ? { boxShadow: '0 0 10px -2px rgba(0, 240, 255, 0.35)' }
                    : undefined
                }
              >
                <Pin className="w-3 h-3" />
              </button>

              <button
                type="button"
                data-testid="quicknote-opacity-btn"
                aria-pressed={note.denseMode}
                title="Toggle glass opacity"
                onClick={() => commitState((prev) => ({ ...prev, denseMode: !prev.denseMode }), false)}
                className={`w-[22px] h-[22px] rounded-md flex items-center justify-center border transition-colors cursor-pointer ${
                  note.denseMode
                    ? 'bg-[#00F0FF]/[0.12] border-[#00F0FF]/35 text-[#00F0FF]'
                    : 'bg-white/[0.04] hover:bg-white/[0.10] border-white/[0.08] text-white/65 hover:text-white'
                }`}
              >
                <Contrast className="w-3 h-3" />
              </button>

              <button
                type="button"
                data-testid="quicknote-minimize-btn"
                title={note.minimized ? 'Expand' : 'Minimize'}
                onClick={() => commitState((prev) => ({ ...prev, minimized: !prev.minimized }), false)}
                className="w-[22px] h-[22px] rounded-md flex items-center justify-center bg-white/[0.04] hover:bg-white/[0.10] border border-white/[0.08] text-white/65 hover:text-white transition-colors cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>

              <button
                type="button"
                data-testid="quicknote-close-btn"
                title="Close QuickNote"
                onClick={() => commitState((prev) => ({ ...prev, open: false }), false)}
                className="w-[22px] h-[22px] rounded-md flex items-center justify-center bg-white/[0.04] hover:bg-white/[0.10] border border-white/[0.08] text-white/65 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </header>

          {/* Collapsible Body + Footer */}
          {!note.minimized && (
            <div className="flex-1 flex flex-col min-h-0">
              {/* Multi-Document Tab Switcher Strip */}
              <div
                data-testid="quicknote-doc-strip"
                className="flex items-center gap-1 px-2.5 py-1 border-b border-white/[0.07] bg-black/35 overflow-x-auto shrink-0"
              >
                {note.documents.map((doc) => {
                  const isActive = doc.id === note.activeDocumentId;
                  const isRenaming = renamingDocId === doc.id;
                  return (
                    <div
                      key={doc.id}
                      data-testid={`quicknote-doc-tab-${doc.id}`}
                      onClick={() => !isRenaming && handleSelectDocument(doc.id)}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setRenamingDocId(doc.id);
                        setRenameDraft(doc.title);
                      }}
                      title="Click to open · Double-click to rename"
                      className={`group inline-flex items-center gap-1 max-w-[132px] px-2 py-0.5 rounded-md border text-[10px] shrink-0 cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[#00F0FF]/[0.12] border-[#00F0FF]/40 text-white font-medium'
                          : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.07] text-white/60 hover:text-white'
                      }`}
                    >
                      {isRenaming ? (
                        <input
                          type="text"
                          autoFocus
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onBlur={() => handleCommitRename(doc.id, renameDraft)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleCommitRename(doc.id, renameDraft);
                            } else if (e.key === 'Escape') {
                              setRenamingDocId(null);
                            }
                          }}
                          className="w-20 bg-transparent text-white text-[10px] focus:outline-none"
                        />
                      ) : (
                        <span className="truncate">{doc.title || 'Untitled'}</span>
                      )}
                      {note.documents.length > 1 && !isRenaming && (
                        <button
                          type="button"
                          aria-label={`Delete ${doc.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteDocument(doc.id);
                          }}
                          className="opacity-45 hover:opacity-100 hover:text-[#fb7185] cursor-pointer"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
                <button
                  type="button"
                  data-testid="quicknote-new-doc-btn"
                  title="New note"
                  onClick={handleCreateDocument}
                  className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-white/[0.05] hover:bg-[#00F0FF]/[0.16] border border-white/[0.09] hover:border-[#00F0FF]/40 text-white/75 hover:text-[#7DF9FF] shrink-0 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              {/* Compact Inline Font Size Editor (Uses FluxVolumeSlider) */}
              {fontOpen && (
                <div
                  data-testid="quicknote-font-panel"
                  className="px-3 py-2 border-b border-white/[0.08] bg-black/25 shrink-0 flex flex-col gap-1.5"
                >
                  <FluxVolumeSlider
                    label="Text Size"
                    value={note.fontSize}
                    min={QUICKNOTE_MIN_FONT_SIZE}
                    max={QUICKNOTE_MAX_FONT_SIZE}
                    step={1}
                    size="xs"
                    showScale={false}
                    fluxFrom="#00F0FF"
                    fluxTo="#38bdf8"
                    formatValue={(v) => `${Math.round(v)}px`}
                    readoutTestId="quicknote-font-readout"
                    data-testid="quicknote-font-slider"
                    onDoubleClickReset={() =>
                      commitState((prev) => ({ ...prev, fontSize: QUICKNOTE_DEFAULT_FONT_SIZE }))
                    }
                    onChange={(next) =>
                      commitState((prev) => ({
                        ...prev,
                        fontSize: Math.round(next),
                      }))
                    }
                  />
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      {[11, 13, 16, 20].map((px) => (
                        <button
                          key={px}
                          type="button"
                          data-testid={`quicknote-font-preset-${px}`}
                          onClick={() => commitState((prev) => ({ ...prev, fontSize: px }))}
                          className={`px-1.5 py-0.5 rounded text-[10px] qn-font-mono border cursor-pointer transition-colors ${
                            note.fontSize === px
                              ? 'bg-[#00F0FF]/[0.16] border-[#00F0FF]/45 text-[#7DF9FF]'
                              : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.08] text-white/60 hover:text-white'
                          }`}
                        >
                          {px}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        commitState((prev) => ({ ...prev, fontSize: QUICKNOTE_DEFAULT_FONT_SIZE }))
                      }
                      className="text-[9.5px] qn-font-mono text-white/50 hover:text-white/85 cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              )}

              {/* 2. Note Title & Micro-Pill Tags */}
              <div className="px-3 pt-2 pb-1.5 flex flex-col gap-1.5 shrink-0">
                <input
                  type="text"
                  data-testid="quicknote-title-input"
                  value={note.title}
                  onChange={(e) => commitState((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="Untitled Study Note..."
                  aria-label="Note title"
                  style={{ fontSize: `${Math.min(30, note.fontSize + 2)}px` }}
                  className="w-full !bg-transparent !border-0 !shadow-none p-0 font-semibold leading-[1.3] tracking-[-0.015em] text-white placeholder-white/35 focus:outline-none focus:ring-0"
                />

                <div className="flex flex-wrap items-center gap-1" data-testid="quicknote-tag-row">
                  {note.tags.map((tag, idx) => (
                    <span
                      key={tag}
                      className={`inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full text-[10px] leading-[16px] font-medium border ${
                        idx % 2 === 0
                          ? 'bg-[#00F0FF]/[0.09] border-[#00F0FF]/25 text-[#7DF9FF]'
                          : 'bg-[#A855F7]/[0.12] border-[#A855F7]/28 text-[#D8B4FE]'
                      }`}
                    >
                      <span>{tag}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${tag}`}
                        onClick={() =>
                          commitState((prev) => ({
                            ...prev,
                            tags: prev.tags.filter((t) => t !== tag),
                          }))
                        }
                        className="opacity-60 hover:opacity-100 cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </span>
                  ))}

                  {addingTag ? (
                    <form onSubmit={handleAddTag} className="inline-flex items-center">
                      <input
                        type="text"
                        autoFocus
                        data-testid="quicknote-tag-input"
                        value={tagDraft}
                        onChange={(e) => setTagDraft(e.target.value)}
                        onBlur={handleAddTag}
                        placeholder="tag..."
                        className="w-16 px-1.5 py-0 rounded-full text-[10px] leading-[16px] bg-white/[0.08] border border-[#00F0FF]/45 text-white placeholder-white/40 focus:outline-none"
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      data-testid="quicknote-add-tag-btn"
                      onClick={() => setAddingTag(true)}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full text-[10px] leading-[16px] font-medium text-white/55 hover:text-white/90 hover:bg-white/[0.06] border border-dashed border-white/[0.16] transition-colors cursor-pointer"
                    >
                      <Plus className="w-2.5 h-2.5" />
                      <span>Tag</span>
                    </button>
                  )}
                </div>
              </div>

              {/* 3. Main Rich Editor Body + Interactive Checklist */}
              <div className="flex-1 px-3 py-0.5 overflow-y-auto qn-note-scroll select-text flex flex-col gap-2">
                <div
                  ref={editorRef}
                  data-testid="quicknote-editor"
                  contentEditable
                  suppressContentEditableWarning
                  spellCheck={false}
                  lang="ja"
                  data-placeholder="Jot kanji mnemonics, grammar notes, or sentences to review later..."
                  onInput={handleEditorInput}
                  onCompositionEnd={handleEditorInput}
                  onBlur={() => {
                    if (noteRef.current.autoSave) handleEditorInput();
                  }}
                  style={{ fontSize: `${note.fontSize}px` }}
                  className="qn-editor leading-[1.45] text-[#E6EDF3] focus:outline-none"
                />

                {note.checklist.length > 0 && (
                  <ul
                    data-testid="quicknote-checklist"
                    className="flex flex-col gap-1.5 pt-0.5"
                    aria-label="Study checklist"
                  >
                    {note.checklist.map((item) => (
                      <li key={item.id} className="flex items-center gap-2 group">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={item.checked}
                          onClick={() =>
                            commitState((prev) => ({
                              ...prev,
                              checklist: prev.checklist.map((c) =>
                                c.id === item.id ? { ...c, checked: !c.checked } : c
                              ),
                            }))
                          }
                          className={`w-[15px] h-[15px] rounded-[4px] flex items-center justify-center shrink-0 border transition-colors cursor-pointer ${
                            item.checked
                              ? 'bg-[#00F0FF]/[0.16] border-[#00F0FF]/60 text-[#00F0FF]'
                              : 'bg-white/[0.03] border-white/[0.18] group-hover:border-[#00F0FF]/45 text-transparent'
                          }`}
                          style={
                            item.checked
                              ? { boxShadow: '0 0 8px -2px rgba(0, 240, 255, 0.45)' }
                              : undefined
                          }
                        >
                          <Check className="w-2.5 h-2.5" />
                        </button>

                        <input
                          type="text"
                          value={item.text}
                          placeholder="Study task..."
                          onChange={(e) =>
                            commitState((prev) => ({
                              ...prev,
                              checklist: prev.checklist.map((c) =>
                                c.id === item.id ? { ...c, text: e.target.value } : c
                              ),
                            }))
                          }
                          style={{ fontSize: `${Math.max(10, note.fontSize - 0.5)}px` }}
                          className={`flex-1 !bg-transparent !border-0 !shadow-none p-0 leading-[1.35] focus:outline-none ${
                            item.checked
                              ? 'text-white/45 line-through'
                              : 'text-[#E6EDF3] placeholder-white/35'
                          }`}
                        />

                        <button
                          type="button"
                          aria-label="Remove checklist item"
                          onClick={() =>
                            commitState((prev) => ({
                              ...prev,
                              checklist: prev.checklist.filter((c) => c.id !== item.id),
                            }))
                          }
                          className="opacity-0 group-hover:opacity-70 hover:!opacity-100 text-white/60 hover:text-rose-400 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* 4. Compact Floating Bottom Toolbar & Footer (Slim Bezel) */}
              <footer className="px-2 py-1.5 border-t border-white/[0.08] flex items-center justify-between gap-1.5 shrink-0 relative">
                {/* Recessed dark glass formatting pill bar */}
                <div className="inline-flex items-center gap-0 p-0.5 rounded-full bg-white/[0.04] border border-white/[0.08]">
                  <button
                    type="button"
                    title="Bold selected text"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleFormat('bold')}
                    className="w-[22px] h-[22px] rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                  >
                    <Bold className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Highlight selected text"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleFormat('highlight')}
                    className="w-[22px] h-[22px] rounded-full flex items-center justify-center text-white/60 hover:text-[#00F0FF] hover:bg-[#00F0FF]/[0.10] transition-colors cursor-pointer"
                  >
                    <Highlighter className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Toggle bullet list"
                    aria-pressed={listActive}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleFormat('list')}
                    className={`w-[22px] h-[22px] rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                      listActive
                        ? 'text-[#00F0FF] bg-[#00F0FF]/[0.12]'
                        : 'text-white/60 hover:text-white hover:bg-white/[0.08]'
                    }`}
                  >
                    <List className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    data-testid="quicknote-add-check-btn"
                    title="Add checklist item"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleFormat('checklist')}
                    className="w-[22px] h-[22px] rounded-full flex items-center justify-center text-[#00F0FF]/85 bg-[#00F0FF]/[0.10] hover:bg-[#00F0FF]/[0.18] transition-colors cursor-pointer"
                  >
                    <CheckSquare className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Inline code / kana note"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleFormat('code')}
                    className="w-[22px] h-[22px] rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                  >
                    <Code className="w-3 h-3" />
                  </button>
                </div>

                {/* Auto-save toggle/status + word count + cyan-sheen Save button */}
                <div className="flex items-center gap-1.5 pr-2.5 shrink-0">
                  <div className="flex flex-col items-end leading-none gap-0.5">
                    <button
                      type="button"
                      data-testid="quicknote-autosave-toggle"
                      aria-pressed={note.autoSave}
                      onClick={handleToggleAutoSave}
                      title={
                        note.autoSave
                          ? 'Auto-save is ON (saves on every edit, IME commit & blur). Click to switch to manual save.'
                          : 'Auto-save is OFF (manual save only). Click to enable auto-save.'
                      }
                      className="flex items-center gap-1 whitespace-nowrap cursor-pointer hover:opacity-100 opacity-90 transition-opacity"
                    >
                      <span
                        className={`w-1 h-1 rounded-full shrink-0 ${
                          isDirty ? 'bg-amber-400' : note.autoSave ? 'qn-save-dot bg-[#34D399]' : 'bg-sky-400'
                        }`}
                        style={{
                          boxShadow: isDirty
                            ? '0 0 5px rgba(251, 191, 36, 0.85)'
                            : note.autoSave
                              ? '0 0 5px rgba(52, 211, 153, 0.8)'
                              : '0 0 5px rgba(56, 189, 248, 0.75)',
                        }}
                      />
                      <span
                        data-testid="quicknote-save-status"
                        className={`qn-font-mono text-[9px] ${
                          isDirty ? 'text-amber-300' : 'text-white/65'
                        }`}
                      >
                        {saveFlash
                          ? 'Saved • locked'
                          : formatSavedRelative(note.savedAt, nowTick, note.autoSave, isDirty)}
                      </span>
                    </button>
                    <span
                      data-testid="quicknote-word-count"
                      className="qn-font-mono text-[9px] text-white/45 tabular-nums whitespace-nowrap"
                    >
                      {wordCount} {wordCount === 1 ? 'word' : 'words'}
                    </span>
                  </div>

                  <button
                    type="button"
                    data-testid="quicknote-save-btn"
                    aria-label="Save note"
                    title="Save note across sessions"
                    onClick={handleExplicitSave}
                    className="qn-btn-cyan-sheen w-[26px] h-[26px] rounded-md flex items-center justify-center transition-all cursor-pointer active:scale-95"
                  >
                    {saveFlash ? <Check className="w-3.5 h-3.5 text-[#34D399]" /> : <Save className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {/* Bottom-right corner resize grip */}
                <div
                  data-testid="quicknote-resize-handle"
                  title="Drag to resize"
                  onPointerDown={(e) => handleStartResize(e, { horizontal: true, vertical: true })}
                  className="absolute bottom-0 right-0 w-5 h-5 cursor-nwse-resize flex items-end justify-end p-1 text-white/40 hover:text-[#00F0FF] transition-colors"
                >
                  <svg
                    width="9"
                    height="9"
                    viewBox="0 0 11 11"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.35"
                    strokeLinecap="round"
                  >
                    <line x1="10" y1="2.5" x2="2.5" y2="10" />
                    <line x1="10" y1="6.5" x2="6.5" y2="10" />
                  </svg>
                </div>
              </footer>
            </div>
          )}

          {/* Edge resize strips */}
          {!note.minimized && (
            <>
              <div
                title="Drag to resize width"
                onPointerDown={(e) => handleStartResize(e, { horizontal: true })}
                className="absolute top-8 bottom-5 right-0 w-1.5 cursor-ew-resize"
              />
              <div
                title="Drag to resize height"
                onPointerDown={(e) => handleStartResize(e, { vertical: true })}
                className="absolute bottom-0 left-4 right-5 h-1.5 cursor-ns-resize"
              />
            </>
          )}
        </section>
      )}
    </>
  );
};
