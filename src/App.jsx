import React, { Suspense, lazy, useEffect, useState, useRef, useCallback, useMemo } from 'react';
import {
  PenTool,
  ImagePlus,
  Type,
  StickyNote,
  Table2,
  Plus,
  Download,
  RefreshCw,
  X,
  CheckSquare,
  Code2,
  Search,
  ChevronUp,
  ChevronDown,
  Pin,
  Tag,
} from 'lucide-react';
import Sidebar from './components/Sidebar';
import Toolbar from './components/Toolbar';
import FormatDock from './components/FormatDock';
import TextBlock from './components/TextBlock';
import DiagramBlock from './components/DiagramBlock';
import ImageBlock from './components/ImageBlock';
import StickyBlock from './components/StickyBlock';
import TableBlock from './components/TableBlock';
import ChecklistBlock from './components/ChecklistBlock';
import CodeBlock from './components/CodeBlock';
import PaperSvgBackdrop from './components/PaperSvgBackdrop';
import BookPrintView, { buildBookSpreads } from './components/BookPrintView';
import PasteWizardModal from './components/PasteWizardModal';
import StorageModal from './components/StorageModal';
import ShortcutsModal from './components/ShortcutsModal';
const InstallGuidePage = lazy(() => import('./components/InstallGuidePage'));
const AboutPage = lazy(() => import('./components/AboutPage'));
import {
  DEFAULT_NOTE_STYLE,
  HANDWRITING_FONTS,
  INK_COLORS,
} from './constants/styles';
import { STARTER_NOTES, STARTER_SUBJECTS } from './constants/starterData';
import {
  loadWorkspace,
  saveWorkspace,
  saveSingleNote,
  deleteSingleNote,
  saveSubjectsList,
  getMetaValue,
  setMetaValue,
  pickLocalFolder,
  getSavedFolderHandle,
  clearSavedFolderHandle,
  verifyFolderPermission,
  folderHasExistingBackup,
  mergeWorkspaces,
  syncAllToLocalFolder,
  importFromLocalFolder,
  downloadBackupFile,
  sanitizeWorkspaceBackup,
  offloadBackupNotesMedia,
  garbageCollectMediaIds,
  collectAllMediaIds,
  downloadSingleNoteMarkdown,
} from './utils/storage';
import { plainTextToSafeHtml } from './utils/sanitizeHtml';
import {
  extractClipboardImageFile,
  processAndStoreImageFile,
  releaseInactiveMediaUrls,
  isMediaRef,
  resolveMediaDisplayUrl,
} from './utils/mediaStore';
import { createId } from './utils/id';

const MAX_UNDO_STEPS = 25;
const MAX_UNDO_TOTAL_CHARS = 3500000;

function makeId(prefix) {
  return createId(prefix);
}

function countWordsInString(str) {
  if (!str) return 0;
  let words = 0;
  let inWord = false;
  for (let i = 0; i < str.length; i += 1) {
    const c = str.charCodeAt(i);
    const isSpace = c === 32 || c === 10 || c === 13 || c === 9;
    if (isSpace) {
      inWord = false;
    } else if (!inWord) {
      words += 1;
      inWord = true;
    }
  }
  return words;
}

function estimateSnapshotChars(snap) {
  if (!snap) return 0;
  let total = (snap.title || '').length;
  for (const b of snap.blocks || []) {
    total += (b.content || '').length + (b.html || '').length;
  }
  return total;
}

function makeNoteSnapshot(note) {
  return {
    title: note.title || '',
    style: note.style ? { ...note.style } : { ...DEFAULT_NOTE_STYLE },
    blocks: (note.blocks || []).map((b) => ({ ...b })),
  };
}

function isUntouchedStarterWorkspace(subjectsList, notesList) {
  if (!Array.isArray(subjectsList) || !Array.isArray(notesList)) return false;
  if (
    subjectsList.length !== STARTER_SUBJECTS.length ||
    notesList.length !== STARTER_NOTES.length
  ) {
    return false;
  }
  const starterSubIds = new Set(STARTER_SUBJECTS.map((s) => s.id));
  if (!subjectsList.every((s) => starterSubIds.has(s.id))) return false;
  return STARTER_NOTES.every((sn) => {
    const found = notesList.find((n) => n.id === sn.id);
    return (
      Boolean(found) &&
      found.title === sn.title &&
      found.blocks?.length === sn.blocks.length &&
      found.blocks?.[0]?.content === sn.blocks?.[0]?.content
    );
  });
}

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [subjects, setSubjects] = useState([]);
  const [notes, setNotes] = useState([]);
  const [activeSubjectId, setActiveSubjectId] = useState(null);
  const [activeNoteId, setActiveNoteId] = useState(null);
  const [storageBackend, setStorageBackend] = useState('indexeddb');

  const [activeView, setActiveView] = useState('editor'); // 'editor' | 'about'
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [storageModalOpen, setStorageModalOpen] = useState(false);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [bookSpreads, setBookSpreads] = useState(null);
  const [quizMode, setQuizMode] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findMatchIdx, setFindMatchIdx] = useState(0);
  const [tagDraft, setTagDraft] = useState('');
  const findInputRef = useRef(null);

  // PC Folder Sync state
  const [folderHandle, setFolderHandle] = useState(null);
  const [folderNeedsPermission, setFolderNeedsPermission] = useState(false);
  const [lastFolderSync, setLastFolderSync] = useState(null);
  const [syncMessage, setSyncMessage] = useState('');
  const [appToast, setAppToast] = useState('');
  const toastTimerRef = useRef(null);

  // PWA Install prompt
  const [installPromptEvent, setInstallPromptEvent] = useState(null);

  // App Update notification state (Desktop GitHub release + Web PWA service worker)
  const [updateInfo, setUpdateInfo] = useState(null);
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [updateCheckStatus, setUpdateCheckStatus] = useState('');

  const saveTimerRef = useRef(null);
  const folderSyncTimerRef = useRef(null);
  const mediaGcTimerRef = useRef(null);
  const dirtyNoteIdsRef = useRef(new Set());
  const dirtyFolderNoteIdsRef = useRef(new Set());
  const subjectsDirtyRef = useRef(false);
  const fullSaveRef = useRef(false);
  const folderDirtyRef = useRef(false);
  const folderSyncInFlightRef = useRef(false);
  const folderSyncQueuedRef = useRef(false);
  const blockActionsRef = useRef(new Map());
  const sheetRef = useRef(null);
  const [focusedBlockId, setFocusedBlockId] = useState(null);
  const focusedBlockIdRef = useRef(null);
  focusedBlockIdRef.current = focusedBlockId;

  const subjectsRef = useRef([]);
  subjectsRef.current = subjects;
  const notesRef = useRef([]);
  notesRef.current = notes;
  const folderHandleRef = useRef(null);
  folderHandleRef.current = folderHandle;
  const folderNeedsPermissionRef = useRef(false);
  folderNeedsPermissionRef.current = folderNeedsPermission;
  const loadedRef = useRef(false);
  loadedRef.current = loaded;
  const storageBackendRef = useRef('indexeddb');
  storageBackendRef.current = storageBackend;

  const undoStackRef = useRef([]);
  const redoStackRef = useRef([]);
  const lastPushMetaRef = useRef({ time: 0, noteId: null, coalescingKey: null, mode: null });
  const syncSeqRef = useRef(1);
  const [historyState, setHistoryState] = useState({ canUndo: false, canRedo: false });

  const lastClickInfoRef = useRef({ noteId: null, blockId: null, clientY: null, time: 0 });
  const appActionRefs = useRef({});

  const syncHistoryUi = useCallback(() => {
    setHistoryState({
      canUndo: undoStackRef.current.length > 0,
      canRedo: redoStackRef.current.length > 0,
    });
  }, []);

  const clearHistory = useCallback(() => {
    undoStackRef.current = [];
    redoStackRef.current = [];
    lastPushMetaRef.current = { time: 0, noteId: null, coalescingKey: null, mode: null };
    setHistoryState({ canUndo: false, canRedo: false });
  }, []);

  const stampLoadedNotes = useCallback((loadedNotes) => {
    return (loadedNotes || []).map((note) => ({
      ...note,
      blocks: (note.blocks || []).map((b) => {
        if (b.type !== 'text') return b;
        syncSeqRef.current += 1;
        return { ...b, syncToken: syncSeqRef.current };
      }),
    }));
  }, []);

  const flushAllTextBlocks = useCallback(() => {
    blockActionsRef.current.forEach((acts) => {
      acts?.flushPending?.();
    });
  }, []);

  const flushIndexedDbSaves = useCallback(async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (!loadedRef.current) return storageBackendRef.current;

    if (fullSaveRef.current) {
      fullSaveRef.current = false;
      subjectsDirtyRef.current = false;
      dirtyNoteIdsRef.current.clear();
      const backend = await saveWorkspace(subjectsRef.current, notesRef.current);
      setStorageBackend(backend);
      return backend;
    }

    let backend = storageBackendRef.current;
    let didSave = false;
    if (subjectsDirtyRef.current) {
      subjectsDirtyRef.current = false;
      backend = await saveSubjectsList(subjectsRef.current);
      didSave = true;
    }

    const dirtyIds = Array.from(dirtyNoteIdsRef.current);
    dirtyNoteIdsRef.current.clear();
    for (const id of dirtyIds) {
      const target = notesRef.current.find((n) => n.id === id);
      if (target) {
        backend = await saveSingleNote(target);
        didSave = true;
      }
    }
    if (didSave) {
      setStorageBackend(backend);
    }
    return backend;
  }, []);

  const flushFolderSyncNow = useCallback(async ({ force = false } = {}) => {
    if (folderSyncTimerRef.current) {
      clearTimeout(folderSyncTimerRef.current);
      folderSyncTimerRef.current = null;
    }
    const handle = folderHandleRef.current;
    if (!loadedRef.current || !handle || folderNeedsPermissionRef.current) {
      return null;
    }
    if (!force && !folderDirtyRef.current) {
      return null;
    }
    if (folderSyncInFlightRef.current) {
      folderSyncQueuedRef.current = true;
      return null;
    }

    folderSyncInFlightRef.current = true;
    folderDirtyRef.current = false;
    const changedNoteIds = force ? null : new Set(dirtyFolderNoteIdsRef.current);
    dirtyFolderNoteIdsRef.current.clear();
    try {
      const res = await syncAllToLocalFolder(handle, subjectsRef.current, notesRef.current, {
        changedNoteIds,
      });
      setLastFolderSync(res.at);
      void setMetaValue('lastFolderExportAt', res.at);
      return res;
    } catch {
      folderDirtyRef.current = true;
      if (changedNoteIds) {
        changedNoteIds.forEach((id) => dirtyFolderNoteIdsRef.current.add(id));
      }
      setFolderNeedsPermission(true);
      return null;
    } finally {
      folderSyncInFlightRef.current = false;
      if (folderSyncQueuedRef.current) {
        folderSyncQueuedRef.current = false;
        void flushFolderSyncNow();
      }
    }
  }, []);

  const flushAllSaves = useCallback(
    async ({ forceFolder = false } = {}) => {
      flushAllTextBlocks();
      await flushIndexedDbSaves();
      return await flushFolderSyncNow({ force: forceFolder });
    },
    [flushAllTextBlocks, flushIndexedDbSaves, flushFolderSyncNow]
  );

  const registerBlockActions = useCallback((blockId, actionsObj) => {
    if (!blockId) return;
    if (actionsObj) {
      blockActionsRef.current.set(blockId, actionsObj);
    } else {
      blockActionsRef.current.delete(blockId);
    }
  }, []);

  const handleFocusBlock = useCallback((blockId) => {
    setFocusedBlockId(blockId);
    focusedBlockIdRef.current = blockId;
  }, []);

  // Reset Undo/Redo stack and free inactive note image ObjectURLs on note switch
  useEffect(() => {
    if (!loaded) return;
    clearHistory();
    const curNote = notesRef.current.find((n) => n.id === activeNoteId) || null;
    releaseInactiveMediaUrls(curNote);
  }, [activeNoteId, loaded, clearHistory]);

  // Global Keyboard Shortcuts (stable listener via ref to avoid re-attaching per keystroke)
  useEffect(() => {
    const onKeyDown = (e) => {
      appActionRefs.current.handleGlobalKeyDown?.(e);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Global Paste Image Listener (works anywhere on the page, not just inside TextBlock)
  useEffect(() => {
    const onPaste = (e) => {
      appActionRefs.current.handleGlobalPaste?.(e);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  // Load workspace & saved folder handle on startup
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      let initSubjects = STARTER_SUBJECTS;
      let initNotes = STARTER_NOTES;
      let backendName = 'indexeddb';
      let handle = null;
      let folderPermOk = false;
      let loadedFromFolderMsg = '';
      let savedSubId = null;
      let savedNoteId = null;

      try {
        const ws = await loadWorkspace();
        if (cancelled) return;

        if (ws.subjects && ws.subjects.length > 0) {
          initSubjects = ws.subjects;
          initNotes = ws.notes;
        } else {
          await saveWorkspace(initSubjects, initNotes);
        }
        backendName = ws.backend || 'indexeddb';

        try {
          handle = await getSavedFolderHandle();
        } catch {
          handle = null;
        }

        if (handle && !cancelled) {
          folderPermOk = await verifyFolderPermission(handle, false);
          if (folderPermOk) {
            try {
              if (await folderHasExistingBackup(handle)) {
                const raw = await importFromLocalFolder(handle);
                const lastKnownExport = Number(await getMetaValue('lastFolderExportAt')) || 0;
                const diskIsNewer = Boolean(raw.exportedAt && raw.exportedAt > lastKnownExport + 500);
                const untouchedStarter = isUntouchedStarterWorkspace(initSubjects, initNotes);
                if (
                  (untouchedStarter || diskIsNewer) &&
                  (raw.subjects.length > 0 || raw.notes.length > 0)
                ) {
                  const clean = await offloadBackupNotesMedia(raw);
                  const merged = untouchedStarter
                    ? { subjects: clean.subjects, notes: clean.notes }
                    : mergeWorkspaces(initSubjects, initNotes, clean.subjects, clean.notes);
                  initSubjects = merged.subjects;
                  initNotes = merged.notes;
                  backendName = await saveWorkspace(initSubjects, initNotes);
                  const syncAt = raw.exportedAt || Date.now();
                  await setMetaValue('lastFolderExportAt', syncAt);
                  setLastFolderSync(syncAt);
                  loadedFromFolderMsg = untouchedStarter
                    ? `Loaded ${initNotes.length} notes from "${handle.name}"!`
                    : `Synced newer updates from "${handle.name}"!`;
                }
              }
            } catch {
              // Keep existing workspace if startup folder read fails
            }
          }
        }

        savedSubId = await getMetaValue('activeSubjectId');
        savedNoteId = await getMetaValue('activeNoteId');
      } catch {
        // Guarantee UI opens cleanly even if storage backend initialization fails
      }

      if (cancelled) return;

      const validSub =
        initSubjects.find((s) => s.id === savedSubId) || initSubjects[0];
      const validNote =
        initNotes.find((n) => n.id === savedNoteId && n.subjectId === validSub?.id) ||
        initNotes.find((n) => n.subjectId === validSub?.id) ||
        null;

      const stampedInitNotes = stampLoadedNotes(initNotes);
      subjectsRef.current = initSubjects;
      notesRef.current = stampedInitNotes;
      setSubjects(initSubjects);
      setNotes(stampedInitNotes);
      setActiveSubjectId(validSub?.id || null);
      setActiveNoteId(validNote?.id || null);
      setStorageBackend(backendName);

      if (handle) {
        setFolderHandle(handle);
        setFolderNeedsPermission(!folderPermOk);
      }

      if (loadedFromFolderMsg) {
        setAppToast(loadedFromFolderMsg);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setAppToast(''), 4000);
      }

      setLoaded(true);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Capture PWA install prompt
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleCheckForUpdates = useCallback(async (manual = false) => {
    if (manual) {
      setCheckingUpdates(true);
      setUpdateCheckStatus('');
    }
    try {
      if (typeof window !== 'undefined' && typeof window.zywritePlatform?.checkForUpdates === 'function') {
        const res = await window.zywritePlatform.checkForUpdates();
        if (res?.hasUpdate) {
          setUpdateInfo({
            kind: 'desktop',
            currentVersion: res.currentVersion,
            latestVersion: res.latestVersion,
            releaseUrl: res.releaseUrl,
          });
          setUpdateBannerDismissed(false);
          if (manual) {
            setUpdateCheckStatus(`Update v${res.latestVersion} is available!`);
          }
        } else if (manual) {
          setUpdateCheckStatus(
            res?.offline
              ? 'Offline — connect to the internet to check for updates.'
              : `You are on the latest version (v${res?.currentVersion || '1.1.0'}).`
          );
        }
        return;
      }

      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update();
        }
        if (manual) {
          setUpdateCheckStatus(
            'Checked for web updates. New web updates apply automatically when available.'
          );
        }
      }
    } catch {
      if (manual) {
        setUpdateCheckStatus('Could not check for updates right now.');
      }
    } finally {
      if (manual) {
        setCheckingUpdates(false);
      }
    }
  }, []);

  // Check for desktop release updates or browser PWA service-worker updates
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    if (typeof window.zywritePlatform?.checkForUpdates === 'function') {
      const timer = setTimeout(() => {
        void handleCheckForUpdates(false);
      }, 2500);
      return () => clearTimeout(timer);
    }

    if (!('serviceWorker' in navigator)) return undefined;
    const hadController = Boolean(navigator.serviceWorker.controller);
    const onControllerChange = () => {
      if (!hadController) return;
      setUpdateInfo({ kind: 'pwa' });
      setUpdateBannerDismissed(false);
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    void navigator.serviceWorker
      .getRegistration()
      .then((reg) => reg?.update())
      .catch(() => {});

    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, [handleCheckForUpdates]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (mediaGcTimerRef.current) clearTimeout(mediaGcTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.zywritePlatform?.onTriggerPrint !== 'function') {
      return undefined;
    }
    return window.zywritePlatform.onTriggerPrint((mode) => {
      void appActionRefs.current.handlePrintPdf?.(mode || 'paginated');
    });
  }, []);

  // Persist active selection
  useEffect(() => {
    if (!loaded) return;
    if (activeSubjectId) void setMetaValue('activeSubjectId', activeSubjectId);
    if (activeNoteId) void setMetaValue('activeNoteId', activeNoteId);
  }, [activeSubjectId, activeNoteId, loaded]);

  // Incremental Auto-save to IndexedDB + optional PC Folder
  useEffect(() => {
    if (!loaded) return undefined;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

    const hasPending =
      fullSaveRef.current ||
      subjectsDirtyRef.current ||
      dirtyNoteIdsRef.current.size > 0;

    if (hasPending) {
      folderDirtyRef.current = true;
      saveTimerRef.current = setTimeout(() => {
        void flushIndexedDbSaves();
      }, 350);
    }

    if (folderHandle && !folderNeedsPermission && (hasPending || folderDirtyRef.current)) {
      if (folderSyncTimerRef.current) clearTimeout(folderSyncTimerRef.current);
      folderSyncTimerRef.current = setTimeout(() => {
        void flushFolderSyncNow();
      }, 3000);
    }

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (folderSyncTimerRef.current) clearTimeout(folderSyncTimerRef.current);
    };
  }, [subjects, notes, loaded, folderHandle, folderNeedsPermission, flushIndexedDbSaves, flushFolderSyncNow]);

  // Flush unsaved edits & folder sync immediately when app/tab hides or closes
  useEffect(() => {
    const flushNow = () => {
      if (!loadedRef.current) return;
      void flushAllSaves();
    };
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('beforeunload', flushNow);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('beforeunload', flushNow);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [flushAllSaves]);

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === activeSubjectId) || subjects[0],
    [subjects, activeSubjectId]
  );
  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) || null,
    [notes, activeNoteId]
  );

  const activeNoteStats = useMemo(() => {
    if (!activeNote) return { words: 0, blocks: 0, readMins: 0 };
    let words = 0;
    for (const blk of activeNote.blocks || []) {
      if (blk.type === 'text' || blk.type === 'sticky' || blk.type === 'code') {
        words += countWordsInString(blk.content || '');
      } else if (blk.type === 'table') {
        words += countWordsInString(blk.title || '');
        for (const h of blk.headers || []) words += countWordsInString(h);
        for (const row of blk.rows || []) {
          for (const cell of row || []) words += countWordsInString(cell);
        }
      } else if (blk.type === 'checklist') {
        words += countWordsInString(blk.title || '');
        for (const it of blk.items || []) words += countWordsInString(it.text || '');
      }
    }
    return {
      words,
      blocks: (activeNote.blocks || []).length,
      readMins: Math.max(1, Math.ceil(words / 180)),
    };
  }, [activeNote]);

  const findMatches = useMemo(() => {
    const q = findOpen ? findQuery.trim().toLowerCase() : '';
    if (!activeNote || !q) return [];
    const matchedIds = [];
    for (const blk of activeNote.blocks || []) {
      let haystack = '';
      if (blk.type === 'text' || blk.type === 'sticky' || blk.type === 'code') {
        haystack = `${blk.label || ''} ${blk.title || ''} ${blk.content || ''}`;
      } else if (blk.type === 'table') {
        haystack = [blk.title || '', ...(blk.headers || []), ...(blk.rows || []).flat()].join(' ');
      } else if (blk.type === 'checklist') {
        haystack = [blk.title || '', ...(blk.items || []).map((i) => i.text || '')].join(' ');
      } else if (blk.type === 'diagram' || blk.type === 'image') {
        haystack = blk.caption || '';
      }
      if (haystack.toLowerCase().includes(q)) {
        matchedIds.push(blk.id);
      }
    }
    return matchedIds;
  }, [activeNote, findQuery, findOpen]);

  const scrollToFindMatch = useCallback(
    (nextIdx) => {
      if (findMatches.length === 0) return;
      const wrapped = ((nextIdx % findMatches.length) + findMatches.length) % findMatches.length;
      setFindMatchIdx(wrapped);
      const targetId = findMatches[wrapped];
      const node = sheetRef.current?.querySelector(`[data-block-id="${targetId}"]`);
      node?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },
    [findMatches]
  );

  const noteStyle = useMemo(
    () => ({ ...DEFAULT_NOTE_STYLE, ...(activeNote?.style || {}) }),
    [activeNote?.style]
  );
  const fontMeta = useMemo(
    () => HANDWRITING_FONTS.find((f) => f.id === noteStyle.fontId) || HANDWRITING_FONTS[0],
    [noteStyle.fontId]
  );
  const inkMeta = useMemo(
    () => INK_COLORS.find((c) => c.id === noteStyle.inkId) || INK_COLORS[0],
    [noteStyle.inkId]
  );

  const effectiveTextBlock = useMemo(() => {
    const textBlocks = (activeNote?.blocks || []).filter((b) => b.type === 'text');
    return textBlocks.find((b) => b.id === focusedBlockId) || textBlocks[0] || null;
  }, [activeNote?.blocks, focusedBlockId]);

  const dockActions = useMemo(() => {
    if (!effectiveTextBlock) return null;
    const targetId = effectiveTextBlock.id;
    const invoke = (fnName, ...args) =>
      blockActionsRef.current.get(targetId)?.[fnName]?.(...args);
    return {
      toggleBold: () => invoke('toggleBold'),
      toggleItalic: () => invoke('toggleItalic'),
      toggleStrike: () => invoke('toggleStrike'),
      toggleUnderline: () => invoke('toggleUnderline'),
      toggleWavyUnderline: () => invoke('toggleWavyUnderline'),
      applyInkColor: (hex) => invoke('applyInkColor', hex),
      insertSymbol: (sym) => invoke('insertSymbol', sym),
      insertBulletList: () => invoke('insertBulletList'),
      insertNumberedList: () => invoke('insertNumberedList'),
      applyHighlight: (rgba) => invoke('applyHighlight', rgba),
      clearHighlight: () => invoke('clearHighlight'),
      applyCustomSize: (px) => invoke('applyCustomSize', px),
      setBlockFont: (fontId) => invoke('setBlockFont', fontId),
      splitAndInsertDiagram: () => invoke('splitAndInsertDiagram'),
      splitAndInsertImage: () => invoke('splitAndInsertImage'),
      insertTableAfter: () => invoke('insertTableAfter'),
      convertToTable: () => invoke('convertToTable'),
      insertChecklistAfter: () => invoke('insertChecklistAfter'),
      insertCodeAfter: () => invoke('insertCodeAfter'),
      insertStickyAfter: () => invoke('insertStickyAfter'),
      cleanPasted: () => invoke('cleanPasted'),
      deleteBlock: () => invoke('deleteBlock'),
    };
  }, [effectiveTextBlock]);

  const updateActiveNote = useCallback(
    (updater, options = {}) => {
      if (!activeNoteId) return;
      const prevNote = notesRef.current.find((n) => n.id === activeNoteId);
      if (!prevNote) return;

      const updatedRaw =
        typeof updater === 'function' ? updater(prevNote) : { ...prevNote, ...updater };
      if (!updatedRaw || updatedRaw === prevNote) return;

      const historyMode = options.historyMode || 'checkpoint';
      if (historyMode !== 'none') {
        const now = Date.now();
        const coalescingKey = options.coalescingKey || null;
        const lastMeta = lastPushMetaRef.current;
        const canCoalesce =
          historyMode === 'typing' &&
          lastMeta.mode === 'typing' &&
          lastMeta.noteId === activeNoteId &&
          lastMeta.coalescingKey === coalescingKey &&
          now - lastMeta.time < 550 &&
          undoStackRef.current.length > 0;

        if (!canCoalesce) {
          undoStackRef.current.push(makeNoteSnapshot(prevNote));
          if (undoStackRef.current.length > MAX_UNDO_STEPS) {
            undoStackRef.current.shift();
          }
          let totalChars = undoStackRef.current.reduce(
            (sum, snap) => sum + estimateSnapshotChars(snap),
            0
          );
          while (undoStackRef.current.length > 1 && totalChars > MAX_UNDO_TOTAL_CHARS) {
            const removed = undoStackRef.current.shift();
            totalChars -= estimateSnapshotChars(removed);
          }
          redoStackRef.current = [];
        }
        lastPushMetaRef.current = {
          time: now,
          noteId: activeNoteId,
          coalescingKey,
          mode: historyMode,
        };
        syncHistoryUi();
      }

      const nextNote = { ...updatedRaw, updatedAt: Date.now() };
      dirtyNoteIdsRef.current.add(activeNoteId);
      dirtyFolderNoteIdsRef.current.add(activeNoteId);
      const nextNotes = notesRef.current.map((n) => (n.id === activeNoteId ? nextNote : n));
      notesRef.current = nextNotes;
      setNotes(nextNotes);
    },
    [activeNoteId, syncHistoryUi]
  );

  const applyNoteSnapshot = useCallback(
    (snapshot) => {
      const currentNote = notesRef.current.find((n) => n.id === activeNoteId);
      if (!currentNote || !snapshot) return;

      const curBlockMap = new Map((currentNote.blocks || []).map((b) => [b.id, b]));
      const restoredBlocks = (snapshot.blocks || []).map((b) => {
        if (b.type !== 'text') return { ...b };
        const existing = curBlockMap.get(b.id);
        const textChanged =
          !existing || existing.html !== b.html || existing.content !== b.content;
        if (textChanged) {
          syncSeqRef.current += 1;
          return { ...b, syncToken: syncSeqRef.current };
        }
        return { ...b };
      });

      const nextNote = {
        ...currentNote,
        title: snapshot.title,
        style: { ...DEFAULT_NOTE_STYLE, ...(snapshot.style || {}) },
        blocks: restoredBlocks,
        updatedAt: Date.now(),
      };
      dirtyNoteIdsRef.current.add(activeNoteId);
      dirtyFolderNoteIdsRef.current.add(activeNoteId);
      const nextNotes = notesRef.current.map((n) => (n.id === activeNoteId ? nextNote : n));
      notesRef.current = nextNotes;
      setNotes(nextNotes);
      lastPushMetaRef.current = { time: 0, noteId: null, coalescingKey: null, mode: null };
    },
    [activeNoteId]
  );

  const handleUndo = useCallback(() => {
    if (!activeNoteId) return;
    if (focusedBlockIdRef.current) {
      blockActionsRef.current.get(focusedBlockIdRef.current)?.flushPending?.();
    }
    if (undoStackRef.current.length === 0) return;
    const currentNote = notesRef.current.find((n) => n.id === activeNoteId);
    if (!currentNote) return;

    const targetSnap = undoStackRef.current.pop();
    redoStackRef.current.push(makeNoteSnapshot(currentNote));
    if (redoStackRef.current.length > MAX_UNDO_STEPS) {
      redoStackRef.current.shift();
    }
    applyNoteSnapshot(targetSnap);
    syncHistoryUi();
  }, [activeNoteId, applyNoteSnapshot, syncHistoryUi]);

  const handleRedo = useCallback(() => {
    if (!activeNoteId || redoStackRef.current.length === 0) return;
    const currentNote = notesRef.current.find((n) => n.id === activeNoteId);
    if (!currentNote) return;

    const nextSnap = redoStackRef.current.pop();
    undoStackRef.current.push(makeNoteSnapshot(currentNote));
    if (undoStackRef.current.length > MAX_UNDO_STEPS) {
      undoStackRef.current.shift();
    }
    applyNoteSnapshot(nextSnap);
    syncHistoryUi();
  }, [activeNoteId, applyNoteSnapshot, syncHistoryUi]);

  // Subject CRUD
  const handleSelectSubject = (subjId) => {
    setActiveSubjectId(subjId);
    const firstNote = notes
      .filter((n) => n.subjectId === subjId)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
    setActiveNoteId(firstNote?.id || null);
  };

  const handleCreateSubject = ({ name, color, icon }) => {
    const newSub = {
      id: makeId('subj'),
      name,
      color,
      icon,
      createdAt: Date.now(),
    };
    const firstNote = {
      id: makeId('note'),
      subjectId: newSub.id,
      title: `${name} — Chapter 1 Notes`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      style: { ...DEFAULT_NOTE_STYLE },
      blocks: [
        {
          id: makeId('blk'),
          type: 'text',
          content: '',
        },
      ],
    };
    subjectsDirtyRef.current = true;
    folderDirtyRef.current = true;
    dirtyNoteIdsRef.current.add(firstNote.id);
    dirtyFolderNoteIdsRef.current.add(firstNote.id);
    subjectsRef.current = [...subjectsRef.current, newSub];
    notesRef.current = [firstNote, ...notesRef.current];
    setSubjects((prev) => [...prev, newSub]);
    setNotes((prev) => [firstNote, ...prev]);
    setActiveSubjectId(newSub.id);
    setActiveNoteId(firstNote.id);
  };

  const handleDeleteSubject = (subjId) => {
    const subj = subjects.find((s) => s.id === subjId);
    if (
      !window.confirm(
        `Delete subject "${subj?.name}" and all its notes? This cannot be undone.`
      )
    ) {
      return;
    }
    const remainingSubs = subjects.filter((s) => s.id !== subjId);
    const remainingNotes = notes.filter((n) => n.subjectId !== subjId);
    fullSaveRef.current = true;
    folderDirtyRef.current = true;
    subjectsRef.current = remainingSubs;
    notesRef.current = remainingNotes;
    setSubjects(remainingSubs);
    setNotes(remainingNotes);
    void garbageCollectMediaIds(collectAllMediaIds(remainingNotes));
    if (activeSubjectId === subjId) {
      const nextSub = remainingSubs[0];
      setActiveSubjectId(nextSub?.id || null);
      const nextNote = remainingNotes.find((n) => n.subjectId === nextSub?.id);
      setActiveNoteId(nextNote?.id || null);
    }
  };

  // Note CRUD
  const handleCreateNote = () => {
    if (!activeSubjectId) return;
    flushAllTextBlocks();
    const newNote = {
      id: makeId('note'),
      subjectId: activeSubjectId,
      title: 'Untitled Study Note',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      style: { ...noteStyle },
      blocks: [
        {
          id: makeId('blk'),
          type: 'text',
          content: '',
        },
      ],
    };
    dirtyNoteIdsRef.current.add(newNote.id);
    dirtyFolderNoteIdsRef.current.add(newNote.id);
    folderDirtyRef.current = true;
    notesRef.current = [newNote, ...notesRef.current];
    setNotes((prev) => [newNote, ...prev]);
    setActiveNoteId(newNote.id);
  };

  const handleDeleteNote = (noteId) => {
    const target = notes.find((n) => n.id === noteId);
    if (!window.confirm(`Delete note "${target?.title || 'Untitled'}"?`)) return;
    const remaining = notes.filter((n) => n.id !== noteId);
    dirtyNoteIdsRef.current.delete(noteId);
    folderDirtyRef.current = true;
    void deleteSingleNote(noteId);
    notesRef.current = remaining;
    setNotes(remaining);
    void garbageCollectMediaIds(collectAllMediaIds(remaining));
    if (activeNoteId === noteId) {
      const next = remaining.find((n) => n.subjectId === activeSubjectId);
      setActiveNoteId(next?.id || null);
    }
  };

  const handleTogglePinNote = (noteId) => {
    const nextNotes = notesRef.current.map((n) =>
      n.id === noteId ? { ...n, pinned: !n.pinned } : n
    );
    dirtyNoteIdsRef.current.add(noteId);
    dirtyFolderNoteIdsRef.current.add(noteId);
    folderDirtyRef.current = true;
    notesRef.current = nextNotes;
    setNotes(nextNotes);
  };

  const handleDuplicateNote = (noteId) => {
    const src = notesRef.current.find((n) => n.id === noteId);
    if (!src) return;
    flushAllTextBlocks();
    const clonedBlocks = (src.blocks || []).map((b) => {
      syncSeqRef.current += 1;
      const base = { ...b, id: makeId(b.type || 'blk') };
      if (b.type === 'text') base.syncToken = syncSeqRef.current;
      if (b.type === 'table') base.rows = (b.rows || []).map((r) => [...r]);
      if (b.type === 'checklist') {
        base.items = (b.items || []).map((it) => ({ ...it, id: makeId('chk') }));
      }
      return base;
    });
    const dup = {
      ...src,
      id: makeId('note'),
      title: `${src.title || 'Untitled Note'} (Copy)`,
      pinned: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      blocks: clonedBlocks,
    };
    dirtyNoteIdsRef.current.add(dup.id);
    dirtyFolderNoteIdsRef.current.add(dup.id);
    folderDirtyRef.current = true;
    notesRef.current = [dup, ...notesRef.current];
    setNotes(notesRef.current);
    setActiveSubjectId(dup.subjectId);
    setActiveNoteId(dup.id);
    showToast(`Duplicated "${src.title || 'Note'}"`);
  };

  // Block operations (memoized for React.memo block isolation)
  const handleUpdateBlock = useCallback(
    (updatedBlock, meta = {}) => {
      const mode =
        meta.historyMode ||
        (updatedBlock.type === 'text' || updatedBlock.type === 'sticky' || updatedBlock.type === 'table'
          ? 'typing'
          : 'checkpoint');
      updateActiveNote(
        (note) => ({
          ...note,
          blocks: (note.blocks || []).map((b) =>
            b.id === updatedBlock.id ? updatedBlock : b
          ),
        }),
        { historyMode: mode, coalescingKey: updatedBlock.id }
      );
    },
    [updateActiveNote]
  );

  const handleDeleteBlock = useCallback(
    (blockId) => {
      let deletedMedia = false;
      updateActiveNote((note) => {
        const target = (note.blocks || []).find((b) => b.id === blockId);
        deletedMedia = Boolean(
          target && (target.type === 'image' || (target.type === 'diagram' && target.backgroundImage))
        );
        const filtered = (note.blocks || []).filter((b) => b.id !== blockId);
        if (filtered.length === 0) {
          syncSeqRef.current += 1;
          filtered.push({
            id: makeId('blk'),
            type: 'text',
            content: '',
            html: '',
            syncToken: syncSeqRef.current,
          });
        }
        return { ...note, blocks: filtered };
      });
      if (deletedMedia) {
        const cur = notesRef.current.find((n) => n.id === activeNoteId) || null;
        releaseInactiveMediaUrls(cur);
        if (mediaGcTimerRef.current) clearTimeout(mediaGcTimerRef.current);
        mediaGcTimerRef.current = setTimeout(() => {
          void garbageCollectMediaIds(collectAllMediaIds(notesRef.current));
        }, 1200);
      }
    },
    [updateActiveNote, activeNoteId]
  );

  const handleMoveBlock = useCallback(
    (blockId, direction) => {
      updateActiveNote((note) => {
        const arr = [...(note.blocks || [])];
        const index = arr.findIndex((b) => b.id === blockId);
        if (index === -1) return note;
        const targetIdx = index + direction;
        if (targetIdx < 0 || targetIdx >= arr.length) return note;
        const [item] = arr.splice(index, 1);
        arr.splice(targetIdx, 0, item);
        return { ...note, blocks: arr };
      });
    },
    [updateActiveNote]
  );

  const getInsertIndexFromClientY = useCallback((clientY, blocks) => {
    const blocksEl = sheetRef.current?.querySelector('.sheet-blocks');
    if (!blocksEl || !Number.isFinite(clientY)) return blocks.length;
    const nodes = Array.from(blocksEl.querySelectorAll('[data-block-id]'));
    for (let i = 0; i < nodes.length; i++) {
      const rect = nodes[i].getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) {
        const id = nodes[i].getAttribute('data-block-id');
        const idx = blocks.findIndex((b) => b.id === id);
        return idx !== -1 ? idx : i;
      }
    }
    return blocks.length;
  }, []);

  const insertImageAtTargetInfo = useCallback(
    (refOrDataUrl, targetInfo = {}) => {
      updateActiveNote((note) => {
        const curBlocks = [...(note.blocks || [])];
        if (targetInfo.emptyImageBlockId) {
          const targetIdx = curBlocks.findIndex(
            (b) => b.id === targetInfo.emptyImageBlockId && b.type === 'image' && !b.src
          );
          if (targetIdx !== -1) {
            curBlocks[targetIdx] = { ...curBlocks[targetIdx], src: refOrDataUrl };
            return { ...note, blocks: curBlocks };
          }
        }

        const imgBlock = {
          id: makeId('img'),
          type: 'image',
          src: refOrDataUrl,
          size: 'md',
          align: 'left',
          wrap: 'none',
          caption: '',
        };

        let insertIdx =
          typeof targetInfo.insertIndex === 'number'
            ? Math.max(0, Math.min(curBlocks.length, targetInfo.insertIndex))
            : curBlocks.length;

        const inserts = [imgBlock];
        if (insertIdx === curBlocks.length) {
          const last = curBlocks[curBlocks.length - 1];
          if (!last || last.type !== 'text' || (last.content || '').trim() !== '') {
            inserts.push({ id: makeId('blk'), type: 'text', content: '', html: '' });
          }
        }
        curBlocks.splice(insertIdx, 0, ...inserts);
        return { ...note, blocks: curBlocks };
      });
    },
    [updateActiveNote]
  );

  const insertBlockAtTextCursor = useCallback(
    (blockId, splitData, insertedBlock) => {
      updateActiveNote((note) => {
        const idx = (note.blocks || []).findIndex((b) => b.id === blockId);
        if (idx === -1) return note;
        const target = note.blocks[idx];
        const nextBlocks = [...note.blocks];
        const pos = splitData?.position || (splitData?.afterText?.trim() ? 'split' : 'after');

        if (pos === 'split' && splitData) {
          syncSeqRef.current += 1;
          const t1 = syncSeqRef.current;
          syncSeqRef.current += 1;
          const t2 = syncSeqRef.current;
          const afterBlock = {
            id: makeId('blk'),
            type: 'text',
            fontId: target.fontId || null,
            fontSize: target.fontSize || null,
            content: splitData.afterText,
            html: splitData.afterHtml,
            syncToken: t1,
          };
          nextBlocks.splice(
            idx,
            1,
            {
              ...target,
              content: splitData.beforeText,
              html: splitData.beforeHtml,
              syncToken: t2,
            },
            insertedBlock,
            afterBlock
          );
        } else if (pos === 'before') {
          nextBlocks.splice(idx, 0, insertedBlock);
        } else if (pos === 'empty') {
          const inserts = [insertedBlock];
          if (idx === nextBlocks.length - 1) {
            inserts.push({ id: makeId('blk'), type: 'text', content: '', html: '' });
          }
          nextBlocks.splice(idx, 1, ...inserts);
        } else {
          const inserts = [insertedBlock];
          if (idx === nextBlocks.length - 1) {
            inserts.push({ id: makeId('blk'), type: 'text', content: '', html: '' });
          }
          nextBlocks.splice(idx + 1, 0, ...inserts);
        }

        return { ...note, blocks: nextBlocks };
      });
    },
    [updateActiveNote]
  );

  const handleInsertDiagramAtCursor = useCallback(
    (blockId, splitData) => {
      insertBlockAtTextCursor(blockId, splitData, {
        id: makeId('diag'),
        type: 'diagram',
        height: 270,
        caption: '',
        sketchy: true,
        elements: [],
      });
    },
    [insertBlockAtTextCursor]
  );

  const handleInsertImageAtCursor = useCallback(
    (blockId, splitData, initialSrc = null) => {
      insertBlockAtTextCursor(blockId, splitData, {
        id: makeId('img'),
        type: 'image',
        src: initialSrc,
        size: 'md',
        align: 'left',
        wrap: 'none',
        caption: '',
      });
    },
    [insertBlockAtTextCursor]
  );

  const handleInsertStickyAfter = useCallback(
    (blockId) => {
      updateActiveNote((note) => {
        const idx = (note.blocks || []).findIndex((b) => b.id === blockId);
        const sticky = {
          id: makeId('sticky'),
          type: 'sticky',
          color: 'yellow',
          label: 'Key Point',
          content: '',
        };
        const next = [...(note.blocks || [])];
        next.splice(idx + 1, 0, sticky);
        return { ...note, blocks: next };
      });
    },
    [updateActiveNote]
  );

  const handleInsertTableAfter = useCallback(
    (blockId, tableConfig = null) => {
      updateActiveNote((note) => {
        const idx = (note.blocks || []).findIndex((b) => b.id === blockId);
        const tbl = {
          id: makeId('tbl'),
          type: 'table',
          title: tableConfig?.title || 'Advantages vs Disadvantages',
          headers: tableConfig?.headers || ['Advantages', 'Disadvantages'],
          rows: tableConfig?.rows || [
            ['', ''],
            ['', ''],
          ],
        };
        const next = [...(note.blocks || [])];
        next.splice(idx + 1, 0, tbl);
        return { ...note, blocks: next };
      });
    },
    [updateActiveNote]
  );

  const handleInsertChecklistAfter = useCallback(
    (blockId) => {
      updateActiveNote((note) => {
        const idx = (note.blocks || []).findIndex((b) => b.id === blockId);
        const chk = {
          id: makeId('chkblk'),
          type: 'checklist',
          title: 'Study Checklist',
          items: [
            { id: makeId('chk'), text: '', done: false },
            { id: makeId('chk'), text: '', done: false },
          ],
        };
        const next = [...(note.blocks || [])];
        next.splice(idx + 1, 0, chk);
        return { ...note, blocks: next };
      });
    },
    [updateActiveNote]
  );

  const handleInsertCodeAfter = useCallback(
    (blockId) => {
      updateActiveNote((note) => {
        const idx = (note.blocks || []).findIndex((b) => b.id === blockId);
        const codeBlk = {
          id: makeId('code'),
          type: 'code',
          language: 'JavaScript',
          title: '',
          content: '',
        };
        const next = [...(note.blocks || [])];
        next.splice(idx + 1, 0, codeBlk);
        return { ...note, blocks: next };
      });
    },
    [updateActiveNote]
  );

  const handleInsertClipboardContent = useCallback(
    (blockId, splitData, segments) => {
      if (!Array.isArray(segments) || segments.length === 0) return;
      updateActiveNote((note) => {
        const cur = note.blocks || [];
        const idx = cur.findIndex((b) => b.id === blockId);
        if (idx === -1) return note;

        const insertedBlocks = segments
          .map((seg) => {
            if (seg.kind === 'table' && seg.table) {
              return { ...seg.table, id: makeId('tbl') };
            }
            if (seg.kind === 'text' && seg.text) {
              syncSeqRef.current += 1;
              return {
                id: makeId('blk'),
                type: 'text',
                content: seg.text,
                html: plainTextToSafeHtml(seg.text),
                syncToken: syncSeqRef.current,
              };
            }
            return null;
          })
          .filter(Boolean);

        if (insertedBlocks.length === 0) return note;

        const nextBlocks = [...cur];
        const target = nextBlocks[idx];
        const pos = splitData?.position || 'after';

        if (pos === 'split' && splitData) {
          syncSeqRef.current += 1;
          const t1 = syncSeqRef.current;
          syncSeqRef.current += 1;
          const t2 = syncSeqRef.current;
          nextBlocks.splice(
            idx,
            1,
            {
              ...target,
              content: splitData.beforeText,
              html: splitData.beforeHtml,
              syncToken: t1,
            },
            ...insertedBlocks,
            {
              id: makeId('blk'),
              type: 'text',
              fontId: target.fontId || null,
              fontSize: target.fontSize || null,
              content: splitData.afterText,
              html: splitData.afterHtml,
              syncToken: t2,
            }
          );
        } else if (pos === 'replace-tail' && splitData) {
          syncSeqRef.current += 1;
          const t1 = syncSeqRef.current;
          const tail =
            idx === nextBlocks.length - 1
              ? [{ id: makeId('blk'), type: 'text', content: '', html: '' }]
              : [];
          nextBlocks.splice(
            idx,
            1,
            {
              ...target,
              content: splitData.beforeText,
              html: splitData.beforeHtml,
              syncToken: t1,
            },
            ...insertedBlocks,
            ...tail
          );
        } else if (pos === 'replace-head' && splitData) {
          syncSeqRef.current += 1;
          const t2 = syncSeqRef.current;
          nextBlocks.splice(
            idx,
            1,
            ...insertedBlocks,
            {
              ...target,
              content: splitData.afterText,
              html: splitData.afterHtml,
              syncToken: t2,
            }
          );
        } else if (pos === 'before') {
          nextBlocks.splice(idx, 0, ...insertedBlocks);
        } else if (pos === 'empty') {
          const tail =
            idx === nextBlocks.length - 1
              ? [{ id: makeId('blk'), type: 'text', content: '', html: '' }]
              : [];
          nextBlocks.splice(idx, 1, ...insertedBlocks, ...tail);
        } else {
          const tail =
            idx === nextBlocks.length - 1
              ? [{ id: makeId('blk'), type: 'text', content: '', html: '' }]
              : [];
          nextBlocks.splice(idx + 1, 0, ...insertedBlocks, ...tail);
        }
        return { ...note, blocks: nextBlocks };
      });
      showToast('Converted into editable table!');
    },
    [updateActiveNote]
  );

  const handleAppendBlock = (type, tableConfig = null) => {
    if (!activeNote) return;
    updateActiveNote((note) => {
      let block;
      if (type === 'diagram') {
        block = {
          id: makeId('diag'),
          type: 'diagram',
          height: 270,
          caption: '',
          sketchy: true,
          elements: [],
        };
      } else if (type === 'image') {
        block = {
          id: makeId('img'),
          type: 'image',
          src: null,
          size: 'md',
          align: 'center',
          caption: '',
        };
      } else if (type === 'sticky') {
        block = {
          id: makeId('sticky'),
          type: 'sticky',
          color: 'yellow',
          label: 'Key Point',
          content: '',
        };
      } else if (type === 'table') {
        block = {
          id: makeId('tbl'),
          type: 'table',
          title: tableConfig?.title || 'Advantages vs Disadvantages',
          headers: tableConfig?.headers || ['Advantages', 'Disadvantages'],
          rows: tableConfig?.rows || [
            ['', ''],
            ['', ''],
          ],
        };
      } else if (type === 'checklist') {
        block = {
          id: makeId('chkblk'),
          type: 'checklist',
          title: 'Study Checklist',
          items: [
            { id: makeId('chk'), text: '', done: false },
            { id: makeId('chk'), text: '', done: false },
          ],
        };
      } else if (type === 'code') {
        block = {
          id: makeId('code'),
          type: 'code',
          language: 'JavaScript',
          title: '',
          content: '',
        };
      } else {
        block = {
          id: makeId('blk'),
          type: 'text',
          content: '',
          html: '',
        };
      }
      return { ...note, blocks: [...(note.blocks || []), block] };
    });
  };

  const handleInsertPastedBlocks = (newBlocks, replaceAll) => {
    updateActiveNote((note) => {
      const existing = note.blocks || [];
      const cleanedExisting = existing.filter(
        (b) => b.type !== 'text' || (b.content || '').trim() !== ''
      );
      return {
        ...note,
        blocks: replaceAll ? newBlocks : [...cleanedExisting, ...newBlocks],
      };
    });
  };

  // Folder Sync & Backup handlers
  const showToast = (msg) => {
    setSyncMessage(msg);
    setAppToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setSyncMessage('');
      setAppToast('');
    }, 4000);
  };

  const applyLoadedWorkspace = async (nextSubjects, nextNotes) => {
    const stamped = stampLoadedNotes(nextNotes);
    fullSaveRef.current = false;
    subjectsDirtyRef.current = false;
    dirtyNoteIdsRef.current.clear();

    subjectsRef.current = nextSubjects;
    notesRef.current = stamped;
    setSubjects(nextSubjects);
    setNotes(stamped);

    const keepSub = nextSubjects.find((s) => s.id === activeSubjectId) || nextSubjects[0] || null;
    const keepNote =
      stamped.find((n) => n.id === activeNoteId && n.subjectId === keepSub?.id) ||
      stamped.find((n) => n.subjectId === keepSub?.id) ||
      stamped[0] ||
      null;
    setActiveSubjectId(keepSub?.id || null);
    setActiveNoteId(keepNote?.id || null);

    const backend = await saveWorkspace(nextSubjects, stamped);
    setStorageBackend(backend);
    await garbageCollectMediaIds(collectAllMediaIds(stamped));
    return stamped;
  };

  const handleLinkFolder = async () => {
    try {
      flushAllTextBlocks();
      await flushIndexedDbSaves();
      const handle = await pickLocalFolder();
      folderHandleRef.current = handle;
      folderNeedsPermissionRef.current = false;
      setFolderHandle(handle);
      setFolderNeedsPermission(false);

      const hasBackup = await folderHasExistingBackup(handle);
      if (hasBackup) {
        const raw = await importFromLocalFolder(handle);
        const data = await offloadBackupNotesMedia(raw);
        if (data.subjects.length > 0 || data.notes.length > 0) {
          const untouchedStarter = isUntouchedStarterWorkspace(
            subjectsRef.current,
            notesRef.current
          );
          const nextWorkspace = untouchedStarter
            ? { subjects: data.subjects, notes: data.notes }
            : mergeWorkspaces(
                subjectsRef.current,
                notesRef.current,
                data.subjects,
                data.notes
              );

          const stampedNotes = await applyLoadedWorkspace(
            nextWorkspace.subjects,
            nextWorkspace.notes
          );

          if (untouchedStarter) {
            const syncAt = raw.exportedAt || Date.now();
            folderDirtyRef.current = false;
            setLastFolderSync(syncAt);
            await setMetaValue('lastFolderExportAt', syncAt);
            showToast(
              `Opened "${handle.name}" and loaded ${stampedNotes.length} notes across ${nextWorkspace.subjects.length} subjects!`
            );
          } else {
            const res = await syncAllToLocalFolder(
              handle,
              nextWorkspace.subjects,
              stampedNotes
            );
            folderDirtyRef.current = false;
            setLastFolderSync(res.at);
            await setMetaValue('lastFolderExportAt', res.at);
            showToast(
              `Linked "${handle.name}" and merged ${stampedNotes.length} notes from folder & app!`
            );
          }
          return;
        }
      }

      const res = await syncAllToLocalFolder(handle, subjectsRef.current, notesRef.current);
      folderDirtyRef.current = false;
      setLastFolderSync(res.at);
      await setMetaValue('lastFolderExportAt', res.at);
      showToast(
        `Linked "${handle.name}" and saved ${res.syncedNotes} notes across ${res.syncedSubjects} subjects!`
      );
    } catch (err) {
      if (err?.name !== 'AbortError') {
        showToast(err.message || 'Could not link local folder.');
      }
    }
  };

  const handleSyncFolderNow = async () => {
    const handle = folderHandleRef.current;
    if (!handle) return;
    try {
      flushAllTextBlocks();
      await flushIndexedDbSaves();
      const wasReconnecting = folderNeedsPermissionRef.current;
      const ok = await verifyFolderPermission(handle, true);
      if (!ok) {
        showToast('Permission was not granted for the selected folder.');
        return;
      }
      folderNeedsPermissionRef.current = false;
      setFolderNeedsPermission(false);

      let targetSubjects = subjectsRef.current;
      let targetNotes = notesRef.current;
      let mergedWithDisk = false;

      if (await folderHasExistingBackup(handle)) {
        const raw = await importFromLocalFolder(handle);
        const lastKnownExport = Number(await getMetaValue('lastFolderExportAt')) || 0;
        const diskIsNewer = Boolean(raw.exportedAt && raw.exportedAt > lastKnownExport + 500);
        if (
          (wasReconnecting || diskIsNewer) &&
          (raw.subjects.length > 0 || raw.notes.length > 0)
        ) {
          const data = await offloadBackupNotesMedia(raw);
          const untouchedStarter = isUntouchedStarterWorkspace(targetSubjects, targetNotes);
          const merged = untouchedStarter
            ? { subjects: data.subjects, notes: data.notes }
            : mergeWorkspaces(targetSubjects, targetNotes, data.subjects, data.notes);
          targetSubjects = merged.subjects;
          targetNotes = await applyLoadedWorkspace(merged.subjects, merged.notes);
          mergedWithDisk = true;
        }
      }

      const res = await syncAllToLocalFolder(handle, targetSubjects, targetNotes);
      folderDirtyRef.current = false;
      setLastFolderSync(res.at);
      await setMetaValue('lastFolderExportAt', res.at);
      showToast(
        mergedWithDisk
          ? `Smart-synced "${handle.name}" — fetched newer updates & saved ${res.syncedNotes} notes!`
          : `Synced ${res.syncedNotes} notes to "${handle.name}"!`
      );
    } catch (err) {
      showToast(err.message || 'Folder sync failed.');
    }
  };

  const handleImportFromFolder = async () => {
    const handle = folderHandleRef.current;
    if (!handle) return;
    try {
      const raw = await importFromLocalFolder(handle);
      const data = await offloadBackupNotesMedia(raw);
      const stampedNotes = await applyLoadedWorkspace(data.subjects, data.notes);
      folderDirtyRef.current = false;
      folderNeedsPermissionRef.current = false;
      setFolderNeedsPermission(false);
      const syncAt = raw.exportedAt || Date.now();
      setLastFolderSync(syncAt);
      await setMetaValue('lastFolderExportAt', syncAt);
      showToast(`Loaded ${stampedNotes.length} notes from "${handle.name}"!`);
    } catch (err) {
      showToast(err.message || 'Could not load backup from folder.');
    }
  };

  const handleDisconnectFolder = async () => {
    await clearSavedFolderHandle();
    folderHandleRef.current = null;
    folderNeedsPermissionRef.current = false;
    folderDirtyRef.current = false;
    setFolderHandle(null);
    setFolderNeedsPermission(false);
    setLastFolderSync(null);
    await setMetaValue('lastFolderExportAt', null);
    showToast('Disconnected PC folder sync (notes remain saved in IndexedDB).');
  };

  const handleImportJsonFile = (file) => {
    if (file.size > 25 * 1024 * 1024) {
      showToast('Backup file is too large (max 25 MB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      void (async () => {
        try {
          const parsed = JSON.parse(reader.result);
          const sanitized = sanitizeWorkspaceBackup(parsed);
          const clean = await offloadBackupNotesMedia(sanitized);
          const stamped = await applyLoadedWorkspace(clean.subjects, clean.notes);
          folderDirtyRef.current = true;
          showToast(`Restored ${stamped.length} notes from backup file!`);
        } catch (err) {
          showToast(err?.message || 'Could not parse JSON backup file.');
        }
      })();
    };
    reader.readAsText(file);
  };

  const handleInstallPwa = async () => {
    if (!installPromptEvent) return;
    installPromptEvent.prompt();
    const result = await installPromptEvent.userChoice;
    if (result?.outcome === 'accepted') {
      setInstallPromptEvent(null);
    }
  };

  const handlePrintPdf = async (mode = 'paginated') => {
    document.getElementById('zywrite-print-page-style')?.remove();
    document.body.classList.remove('print-single-page', 'print-book-spread');

    // Warm up active note's IndexedDB image ObjectURLs before printing
    const mediaRefs = (activeNote?.blocks || [])
      .map((b) => (b.type === 'image' ? b.src : b.type === 'diagram' ? b.backgroundImage : null))
      .filter((s) => isMediaRef(s));
    if (mediaRefs.length > 0) {
      await Promise.all(mediaRefs.map((ref) => resolveMediaDisplayUrl(ref).catch(() => null)));
    }
    if (document.fonts?.ready) {
      await document.fonts.ready.catch(() => {});
    }

    const styleEl = document.createElement('style');
    styleEl.id = 'zywrite-print-page-style';

    let widthPx = 882;
    let heightPx = 1164;

    if (mode === 'book') {
      const spreads = buildBookSpreads(activeNote, sheetRef.current, noteStyle);
      setBookSpreads(spreads);
      document.body.classList.add('print-book-spread');
      styleEl.textContent = `@page { size: A4 landscape; margin: 8mm; }`;
    } else if (mode === 'single') {
      setBookSpreads(null);
      const sheetEl = sheetRef.current;
      widthPx = Math.max(850, sheetEl?.scrollWidth || 850) + 32;
      heightPx = Math.max(600, sheetEl?.scrollHeight || 1100) + 64;
      document.body.classList.add('print-single-page');
      styleEl.textContent = `@page { size: ${widthPx}px ${heightPx}px; margin: 12px; }`;
    } else {
      setBookSpreads(null);
      styleEl.textContent = `@page { size: A4 portrait; margin: 10mm; }`;
    }

    document.head.appendChild(styleEl);

    let printFallbackTimer = null;
    const cleanup = () => {
      if (printFallbackTimer) clearTimeout(printFallbackTimer);
      document.body.classList.remove('print-single-page', 'print-book-spread');
      document.getElementById('zywrite-print-page-style')?.remove();
      setBookSpreads(null);
      window.removeEventListener('afterprint', cleanup);
    };

    const waitRenderFrame = () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      });
    await waitRenderFrame();

    if (typeof window !== 'undefined' && typeof window.zywritePlatform?.exportPdf === 'function') {
      try {
        const res = await window.zywritePlatform.exportPdf({
          mode,
          widthPx,
          heightPx,
          fileName: activeNote?.title || 'zywrite-notes',
        });
        if (res?.saved) {
          showToast(`Saved PDF: ${res.fileName}`);
        }
      } catch (err) {
        showToast(err?.message || 'Could not export PDF.');
      } finally {
        cleanup();
      }
      return;
    }

    const androidPdf =
      typeof window !== 'undefined' ? window.Capacitor?.Plugins?.AndroidPdf : null;
    if (androidPdf && typeof androidPdf.printPage === 'function') {
      try {
        await androidPdf.printPage({
          jobName: activeNote?.title || 'Zywrite Notes',
          landscape: mode === 'book',
        });
      } catch (err) {
        showToast(err?.message || 'Could not export PDF on Android.');
      } finally {
        cleanup();
      }
      return;
    }

    window.addEventListener('afterprint', cleanup);
    printFallbackTimer = setTimeout(cleanup, 60000);
    try {
      window.print();
    } catch (err) {
      cleanup();
      showToast(err?.message || 'Printing is not supported in this browser/WebView.');
    }
  };
  appActionRefs.current.handlePrintPdf = handlePrintPdf;

  appActionRefs.current.handleGlobalKeyDown = (e) => {
    if (e.key === 'Escape') {
      if (shortcutsModalOpen) setShortcutsModalOpen(false);
      else if (pasteModalOpen) setPasteModalOpen(false);
      else if (storageModalOpen) setStorageModalOpen(false);
      else if (sidebarOpen) setSidebarOpen(false);
      return;
    }

    const mod = e.ctrlKey || e.metaKey;
    if (mod && (e.key === '/' || e.code === 'Slash')) {
      e.preventDefault();
      setShortcutsModalOpen((v) => !v);
      return;
    }

    const target = e.target;
    const inModal = Boolean(target?.closest?.('.modal-card'));
    const inSidebar = Boolean(target?.closest?.('.sidebar'));
    const modalsClosed = !pasteModalOpen && !storageModalOpen && !shortcutsModalOpen;

    if (mod && activeView === 'editor' && modalsClosed && !inModal && !inSidebar) {
      const code = e.code;
      const keyLower = e.key.toLowerCase();
      if (code === 'KeyF' || keyLower === 'f') {
        e.preventDefault();
        setFindOpen(true);
        setTimeout(() => findInputRef.current?.focus(), 20);
        return;
      }
      if (code === 'KeyS' || keyLower === 's') {
        e.preventDefault();
        void flushAllSaves({ forceFolder: true }).then((syncRes) => {
          showToast(
            syncRes
              ? `Saved offline & synced to "${folderHandleRef.current?.name || 'folder'}"!`
              : 'Saved offline to local storage!'
          );
        });
        return;
      }
      if (code === 'KeyP' || keyLower === 'p') {
        e.preventDefault();
        void handlePrintPdf('paginated');
        return;
      }
      if ((code === 'KeyZ' || keyLower === 'z') && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (
        code === 'KeyY' ||
        keyLower === 'y' ||
        ((code === 'KeyZ' || keyLower === 'z') && e.shiftKey)
      ) {
        e.preventDefault();
        handleRedo();
        return;
      }
    }

    const isEditing =
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable);

    if (!isEditing && e.key === '?') {
      e.preventDefault();
      setShortcutsModalOpen((v) => !v);
      return;
    }

    // Use e.code so Option+Letter shortcuts work reliably on macOS too
    if (e.altKey && !mod) {
      const code = e.code;
      const k = e.key.toLowerCase();
      if (code === 'KeyS' || k === 's') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
      } else if (code === 'KeyN' || k === 'n') {
        e.preventDefault();
        setActiveView('editor');
        handleCreateNote();
      } else if ((code === 'KeyD' || k === 'd') && activeView === 'editor') {
        e.preventDefault();
        handleAppendBlock('diagram');
      } else if ((code === 'KeyI' || k === 'i') && activeView === 'editor') {
        e.preventDefault();
        handleAppendBlock('image');
      } else if ((code === 'KeyT' || k === 't') && activeView === 'editor') {
        e.preventDefault();
        handleAppendBlock('table');
      }
    }
  };

  appActionRefs.current.handleGlobalPaste = (e) => {
    if (e.defaultPrevented || activeView !== 'editor' || !activeNote) return;
    if (pasteModalOpen || storageModalOpen || shortcutsModalOpen) return;
    const target = e.target;
    if (target?.closest?.('.sidebar') || target?.closest?.('.modal-card')) return;

    const imageFile = extractClipboardImageFile(e.clipboardData);
    if (!imageFile) return;

    e.preventDefault();
    const curBlocks = activeNote.blocks || [];
    const clickInfo = lastClickInfoRef.current;

    let targetInfo = { insertIndex: curBlocks.length };
    if (clickInfo.noteId === activeNote.id && clickInfo.blockId) {
      const clickedBlock = curBlocks.find((b) => b.id === clickInfo.blockId);
      if (clickedBlock?.type === 'image' && !clickedBlock.src) {
        targetInfo = { emptyImageBlockId: clickedBlock.id };
      } else if (Number.isFinite(clickInfo.clientY)) {
        targetInfo = { insertIndex: getInsertIndexFromClientY(clickInfo.clientY, curBlocks) };
      }
    } else if (
      clickInfo.noteId === activeNote.id &&
      Number.isFinite(clickInfo.clientY)
    ) {
      targetInfo = { insertIndex: getInsertIndexFromClientY(clickInfo.clientY, curBlocks) };
    } else if (focusedBlockIdRef.current) {
      const idx = curBlocks.findIndex((b) => b.id === focusedBlockIdRef.current);
      if (idx !== -1) {
        targetInfo = { insertIndex: idx + 1 };
      }
    }

    void processAndStoreImageFile(imageFile)
      .then((refOrDataUrl) => insertImageAtTargetInfo(refOrDataUrl, targetInfo))
      .catch((err) => showToast(err?.message || 'Could not paste image.'));
  };

  if (!loaded) {
    return (
      <div className="loading-screen">
        <div className="loading-card">Opening your offline notebook...</div>
      </div>
    );
  }

  return (
    <>
    <div className="app-shell">
      <Sidebar
        subjects={subjects}
        notes={notes}
        activeSubjectId={activeSubjectId}
        activeNoteId={activeNoteId}
        onSelectSubject={(id) => {
          flushAllTextBlocks();
          handleSelectSubject(id);
          setActiveView('editor');
        }}
        onSelectNote={(id, subjId) => {
          flushAllTextBlocks();
          if (subjId && subjId !== activeSubjectId) {
            setActiveSubjectId(subjId);
          }
          setActiveNoteId(id);
          setActiveView('editor');
          if (typeof window !== 'undefined' && window.innerWidth <= 900) {
            setSidebarOpen(false);
          }
        }}
        onCreateSubject={(sub) => {
          handleCreateSubject(sub);
          setActiveView('editor');
        }}
        onDeleteSubject={handleDeleteSubject}
        onCreateNote={() => {
          handleCreateNote();
          setActiveView('editor');
          setSidebarOpen(false);
        }}
        onDuplicateNote={handleDuplicateNote}
        onTogglePinNote={handleTogglePinNote}
        onDeleteNote={handleDeleteNote}
        onOpenStorageModal={() => {
          setStorageModalOpen(true);
          setSidebarOpen(false);
        }}
        onOpenAbout={() => {
          setActiveView((v) => (v === 'about' ? 'editor' : 'about'));
          setSidebarOpen(false);
        }}
        onOpenInstallGuide={() => {
          setActiveView((v) => (v === 'install' ? 'editor' : 'install'));
          setSidebarOpen(false);
        }}
        activeView={activeView}
        folderName={folderHandle?.name || null}
        storageBackend={storageBackend}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop no-print"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="main-column">
        {updateInfo && !updateBannerDismissed && (
          <div className="update-banner no-print" role="status" aria-live="polite">
            <div className="update-banner-text">
              {updateInfo.kind === 'desktop' ? (
                <>
                  <Download size={16} />
                  <span>
                    <strong>New Zywrite update available (v{updateInfo.latestVersion})</strong> — you
                    are on v{updateInfo.currentVersion}. Download and run the installer to upgrade
                    without losing notes.
                  </span>
                </>
              ) : (
                <>
                  <RefreshCw size={16} />
                  <span>
                    <strong>New Zywrite web update is ready!</strong> Refresh now to load the latest
                    version (your notes stay safe).
                  </span>
                </>
              )}
            </div>
            <div className="update-banner-actions">
              {updateInfo.kind === 'desktop' ? (
                <>
                  <a
                    className="update-banner-btn primary"
                    href={updateInfo.releaseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Download size={14} />
                    <span>Download v{updateInfo.latestVersion}</span>
                  </a>
                  <button
                    type="button"
                    className="update-banner-btn"
                    onClick={() => setActiveView('install')}
                  >
                    How to Update
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="update-banner-btn primary"
                  onClick={() => window.location.reload()}
                >
                  <RefreshCw size={14} />
                  <span>Refresh Now</span>
                </button>
              )}
              <button
                type="button"
                className="update-banner-close"
                aria-label="Dismiss update notification"
                title="Dismiss"
                onClick={() => setUpdateBannerDismissed(true)}
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}
        {activeView === 'about' ? (
          <Suspense fallback={<div className="loading-screen"><div className="loading-card">Loading page...</div></div>}>
            <AboutPage
              onBack={() => setActiveView('editor')}
              onOpenSidebar={() => setSidebarOpen(true)}
            />
          </Suspense>
        ) : activeView === 'install' ? (
          <Suspense fallback={<div className="loading-screen"><div className="loading-card">Loading guide...</div></div>}>
            <InstallGuidePage
              onBack={() => setActiveView('editor')}
              onOpenSidebar={() => setSidebarOpen(true)}
              installPromptEvent={installPromptEvent}
              onInstallPwa={() => {
                void handleInstallPwa();
              }}
              onOpenStorageModal={() => setStorageModalOpen(true)}
              updateInfo={updateInfo}
              checkingUpdates={checkingUpdates}
              updateCheckStatus={updateCheckStatus}
              onCheckForUpdates={() => {
                void handleCheckForUpdates(true);
              }}
            />
          </Suspense>
        ) : (
          <>
            <Toolbar
              noteStyle={noteStyle}
              onUpdateStyle={(patch) =>
                updateActiveNote((n) => ({
                  ...n,
                  style: { ...DEFAULT_NOTE_STYLE, ...(n.style || {}), ...patch },
                }))
              }
              onOpenPasteWizard={() => setPasteModalOpen(true)}
              onAddTextBlock={() => handleAppendBlock('text')}
              onAddDiagramBlock={() => handleAppendBlock('diagram')}
              onAddImageBlock={() => handleAppendBlock('image')}
              onAddTableBlock={(cfg) => handleAppendBlock('table', cfg)}
              onAddChecklistBlock={() => handleAppendBlock('checklist')}
              onAddCodeBlock={() => handleAppendBlock('code')}
              onAddStickyBlock={() => handleAppendBlock('sticky')}
              onPrintPdf={(mode) => {
                void handlePrintPdf(mode);
              }}
              onExportMarkdown={() =>
                downloadSingleNoteMarkdown(activeNote, activeSubject?.name)
              }
              quizMode={quizMode}
              onToggleQuizMode={() => setQuizMode((q) => !q)}
              findOpen={findOpen}
              onToggleFind={() => {
                setFindOpen((o) => {
                  const next = !o;
                  if (next) setTimeout(() => findInputRef.current?.focus(), 20);
                  return next;
                });
              }}
              onOpenStorageModal={() => setStorageModalOpen(true)}
              onOpenShortcuts={() => setShortcutsModalOpen(true)}
              onOpenInstallGuide={() => setActiveView('install')}
              onOpenAbout={() => setActiveView('about')}
              sidebarOpen={sidebarOpen}
              onToggleSidebar={() => setSidebarOpen((v) => !v)}
              folderName={folderHandle?.name || null}
              installPromptEvent={installPromptEvent}
              onInstallPwa={() => {
                void handleInstallPwa();
              }}
              canUndo={historyState.canUndo}
              canRedo={historyState.canRedo}
              onUndo={handleUndo}
              onRedo={handleRedo}
            />

            <main className="workspace-scroll has-format-dock">
              {findOpen && activeNote && (
                <div className="in-note-find-bar no-print">
                  <Search size={14} className="accent-icon" />
                  <input
                    ref={findInputRef}
                    type="text"
                    className="find-bar-input"
                    placeholder="Find in this note..."
                    value={findQuery}
                    onChange={(e) => {
                      setFindQuery(e.target.value);
                      setFindMatchIdx(0);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        scrollToFindMatch(e.shiftKey ? findMatchIdx - 1 : findMatchIdx + 1);
                      } else if (e.key === 'Escape') {
                        setFindOpen(false);
                      }
                    }}
                  />
                  <span className="find-count-pill">
                    {findQuery.trim()
                      ? findMatches.length > 0
                        ? `${(findMatchIdx % findMatches.length) + 1}/${findMatches.length}`
                        : '0/0'
                      : ''}
                  </span>
                  <button
                    type="button"
                    className="blk-icon-btn"
                    disabled={findMatches.length === 0}
                    onClick={() => scrollToFindMatch(findMatchIdx - 1)}
                    title="Previous match"
                  >
                    <ChevronUp size={14} />
                  </button>
                  <button
                    type="button"
                    className="blk-icon-btn"
                    disabled={findMatches.length === 0}
                    onClick={() => scrollToFindMatch(findMatchIdx + 1)}
                    title="Next match"
                  >
                    <ChevronDown size={14} />
                  </button>
                  <button
                    type="button"
                    className="blk-icon-btn"
                    onClick={() => {
                      setFindOpen(false);
                      setFindQuery('');
                    }}
                    title="Close find bar"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
              {activeNote && (
                <FormatDock
                  activeBlock={effectiveTextBlock}
                  noteFontSize={noteStyle.fontSize}
                  actions={dockActions}
                />
              )}
          {!activeNote ? (
            <div className="empty-workspace-card">
              <h2>
                {activeSubject?.icon} {activeSubject?.name || 'Subject'} has no notes yet
              </h2>
              <p>
                Create a handwritten note sheet for this subject — paste your text and add
                diagrams anywhere!
              </p>
              <button type="button" className="btn-primary" onClick={handleCreateNote}>
                <Plus size={16} />
                <span>Create First Note in {activeSubject?.name}</span>
              </button>
            </div>
          ) : (
            <article
              ref={sheetRef}
              className={`notebook-sheet paper-${noteStyle.paperId}`}
              onMouseDown={(e) => {
                const blockEl = e.target?.closest?.('[data-block-id]');
                lastClickInfoRef.current = {
                  noteId: activeNoteId,
                  blockId: blockEl ? blockEl.getAttribute('data-block-id') : null,
                  clientY: e.clientY,
                  time: Date.now(),
                };
              }}
              onDragOver={(e) => {
                const types = Array.from(e.dataTransfer?.types || []);
                if (types.includes('Files') || types.includes('text/zywrite-block-id')) {
                  e.preventDefault();
                }
              }}
              onDrop={(e) => {
                const movedBlockId = e.dataTransfer?.getData('text/zywrite-block-id');
                if (movedBlockId) {
                  e.preventDefault();
                  const dropY = e.clientY;
                  updateActiveNote((note) => {
                    const arr = [...(note.blocks || [])];
                    const fromIdx = arr.findIndex((b) => b.id === movedBlockId);
                    if (fromIdx === -1) return note;
                    let targetIdx = getInsertIndexFromClientY(dropY, arr);
                    const [item] = arr.splice(fromIdx, 1);
                    if (targetIdx > fromIdx) targetIdx -= 1;
                    arr.splice(Math.max(0, Math.min(arr.length, targetIdx)), 0, item);
                    return { ...note, blocks: arr };
                  });
                  return;
                }
                const droppedFile = e.dataTransfer?.files?.[0];
                if (droppedFile && droppedFile.type?.startsWith('image/')) {
                  e.preventDefault();
                  const insertIndex = getInsertIndexFromClientY(
                    e.clientY,
                    activeNote?.blocks || []
                  );
                  void processAndStoreImageFile(droppedFile)
                    .then((refOrDataUrl) =>
                      insertImageAtTargetInfo(refOrDataUrl, { insertIndex })
                    )
                    .catch((err) => showToast(err?.message || 'Could not add image.'));
                }
              }}
            >
              <PaperSvgBackdrop paperId={noteStyle.paperId} />
              {/* Subject, Tags, Pin & Date Header on Paper */}
              <div className="sheet-meta-bar">
                <div className="sheet-meta-left">
                  <div className="sheet-subject-pill" style={{ borderColor: activeSubject?.color }}>
                    <span>{activeSubject?.icon}</span>
                    <span>{activeSubject?.name}</span>
                    <select
                      className="move-subject-select no-print"
                      title="Move note to another subject"
                      value={activeNote.subjectId}
                      onChange={(e) => {
                        const nextSubj = e.target.value;
                        updateActiveNote({ subjectId: nextSubj });
                        setActiveSubjectId(nextSubj);
                      }}
                    >
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          Move to: {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    className={`note-pin-pill no-print ${activeNote.pinned ? 'active' : ''}`}
                    title={activeNote.pinned ? 'Pinned to top' : 'Pin note'}
                    onClick={() => handleTogglePinNote(activeNote.id)}
                  >
                    <Pin size={12} />
                    <span>{activeNote.pinned ? 'Pinned' : 'Pin'}</span>
                  </button>
                </div>

                <div
                  className="sheet-date-stamp"
                  style={{ fontFamily: fontMeta.family, color: inkMeta.hex }}
                >
                  Date: {new Date(activeNote.updatedAt || Date.now()).toLocaleDateString()}
                </div>
              </div>

              <div className="sheet-tags-row no-print">
                <Tag size={12} className="tag-row-icon" />
                {(activeNote.tags || []).map((tag) => (
                  <span key={tag} className="note-tag-chip">
                    #{tag}
                    <button
                      type="button"
                      className="tag-chip-x"
                      aria-label={`Remove tag ${tag}`}
                      onClick={() =>
                        updateActiveNote({
                          tags: (activeNote.tags || []).filter((t) => t !== tag),
                        })
                      }
                    >
                      ×
                    </button>
                  </span>
                ))}
                {(activeNote.tags || []).length < 8 && (
                  <input
                    type="text"
                    className="note-tag-input"
                    placeholder="+ Add tag (e.g. Exam, Formula)..."
                    maxLength={28}
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const clean = tagDraft.trim().replace(/^#+/, '');
                        if (!clean) return;
                        const existing = activeNote.tags || [];
                        if (!existing.includes(clean)) {
                          updateActiveNote({ tags: [...existing, clean] });
                        }
                        setTagDraft('');
                      }
                    }}
                  />
                )}
              </div>

              {/* Handwritten Note Title */}
              <input
                type="text"
                className="sheet-title-input"
                style={{ fontFamily: fontMeta.family, color: inkMeta.hex }}
                placeholder="Write Note Title..."
                value={activeNote.title || ''}
                onChange={(e) =>
                  updateActiveNote(
                    { title: e.target.value },
                    { historyMode: 'typing', coalescingKey: 'title' }
                  )
                }
              />

              {/* Blocks (Text, Diagrams, Sticky Notes) */}
              <div className="sheet-blocks">
                {(activeNote.blocks || []).map((block, index, arr) => {
                  const isFirst = index === 0;
                  const isLast = index === arr.length - 1;

                  if (block.type === 'diagram') {
                    return (
                      <DiagramBlock
                        key={block.id}
                        block={block}
                        fontFamily={fontMeta.family}
                        onFocusBlock={handleFocusBlock}
                        onChange={handleUpdateBlock}
                        onDelete={handleDeleteBlock}
                        onMoveUp={handleMoveBlock}
                        onMoveDown={handleMoveBlock}
                        isFirst={isFirst}
                        isLast={isLast}
                      />
                    );
                  }

                  if (block.type === 'sticky') {
                    return (
                      <StickyBlock
                        key={block.id}
                        block={block}
                        fontFamily={fontMeta.family}
                        humanize={noteStyle.humanize}
                        onFocusBlock={handleFocusBlock}
                        onChange={handleUpdateBlock}
                        onDelete={handleDeleteBlock}
                        onMoveUp={handleMoveBlock}
                        onMoveDown={handleMoveBlock}
                        isFirst={isFirst}
                        isLast={isLast}
                      />
                    );
                  }

                  if (block.type === 'image') {
                    return (
                      <ImageBlock
                        key={block.id}
                        block={block}
                        fontFamily={fontMeta.family}
                        inkHex={inkMeta.hex}
                        humanize={noteStyle.humanize}
                        onFocusBlock={handleFocusBlock}
                        onChange={handleUpdateBlock}
                        onDelete={handleDeleteBlock}
                        onMoveUp={handleMoveBlock}
                        onMoveDown={handleMoveBlock}
                        isFirst={isFirst}
                        isLast={isLast}
                      />
                    );
                  }

                  if (block.type === 'table') {
                    return (
                      <TableBlock
                        key={block.id}
                        block={block}
                        fontFamily={fontMeta.family}
                        inkHex={inkMeta.hex}
                        fontSize={noteStyle.fontSize}
                        humanize={noteStyle.humanize}
                        quizMode={quizMode}
                        onFocusBlock={handleFocusBlock}
                        onChange={handleUpdateBlock}
                        onDelete={handleDeleteBlock}
                        onMoveUp={handleMoveBlock}
                        onMoveDown={handleMoveBlock}
                        isFirst={isFirst}
                        isLast={isLast}
                      />
                    );
                  }

                  if (block.type === 'checklist') {
                    return (
                      <ChecklistBlock
                        key={block.id}
                        block={block}
                        fontFamily={fontMeta.family}
                        inkHex={inkMeta.hex}
                        fontSize={noteStyle.fontSize}
                        humanize={noteStyle.humanize}
                        onFocusBlock={handleFocusBlock}
                        onChange={handleUpdateBlock}
                        onDelete={handleDeleteBlock}
                        onMoveUp={handleMoveBlock}
                        onMoveDown={handleMoveBlock}
                        isFirst={isFirst}
                        isLast={isLast}
                      />
                    );
                  }

                  if (block.type === 'code') {
                    return (
                      <CodeBlock
                        key={block.id}
                        block={block}
                        onFocusBlock={handleFocusBlock}
                        onChange={handleUpdateBlock}
                        onDelete={handleDeleteBlock}
                        onMoveUp={handleMoveBlock}
                        onMoveDown={handleMoveBlock}
                        isFirst={isFirst}
                        isLast={isLast}
                      />
                    );
                  }

                  return (
                    <TextBlock
                      key={block.id}
                      block={block}
                      fontMeta={fontMeta}
                      inkHex={inkMeta.hex}
                      fontSize={noteStyle.fontSize}
                      paperId={noteStyle.paperId}
                      humanize={noteStyle.humanize}
                      quizMode={quizMode}
                      isFocused={effectiveTextBlock?.id === block.id}
                      onFocusBlock={handleFocusBlock}
                      registerActions={registerBlockActions}
                      onChange={handleUpdateBlock}
                      onInsertDiagramAtCursor={handleInsertDiagramAtCursor}
                      onInsertImageAtCursor={handleInsertImageAtCursor}
                      onInsertStickyAfter={handleInsertStickyAfter}
                      onInsertTableAfter={handleInsertTableAfter}
                      onInsertChecklistAfter={handleInsertChecklistAfter}
                      onInsertCodeAfter={handleInsertCodeAfter}
                      onInsertClipboardContent={handleInsertClipboardContent}
                      onDelete={handleDeleteBlock}
                      onMoveUp={handleMoveBlock}
                      onMoveDown={handleMoveBlock}
                      isFirst={isFirst}
                      isLast={isLast}
                      canDelete={true}
                    />
                  );
                })}
              </div>

              {/* Bottom Quick Add Bar */}
              <div className="sheet-bottom-actions no-print">
                <button
                  type="button"
                  className="bottom-add-btn"
                  onClick={() => handleAppendBlock('text')}
                >
                  <Type size={15} />
                  <span>Add Text Paragraph</span>
                </button>
                <button
                  type="button"
                  className="bottom-add-btn primary"
                  onClick={() => handleAppendBlock('diagram')}
                >
                  <PenTool size={15} />
                  <span>Add Hand-Drawn Diagram</span>
                </button>
                <button
                  type="button"
                  className="bottom-add-btn"
                  onClick={() => handleAppendBlock('image')}
                >
                  <ImagePlus size={15} />
                  <span>Add Image</span>
                </button>
                <button
                  type="button"
                  className="bottom-add-btn"
                  onClick={() => handleAppendBlock('table')}
                >
                  <Table2 size={15} />
                  <span>Add Comparison Table</span>
                </button>
                <button
                  type="button"
                  className="bottom-add-btn"
                  onClick={() => handleAppendBlock('checklist')}
                >
                  <CheckSquare size={15} />
                  <span>Add Checklist</span>
                </button>
                <button
                  type="button"
                  className="bottom-add-btn"
                  onClick={() => handleAppendBlock('code')}
                >
                  <Code2 size={15} />
                  <span>Add Code Box</span>
                </button>
                <button
                  type="button"
                  className="bottom-add-btn"
                  onClick={() => handleAppendBlock('sticky')}
                >
                  <StickyNote size={15} />
                  <span>Add Sticky Note</span>
                </button>
              </div>
              <div className="sheet-footer-stats no-print">
                <span>{activeNoteStats.words} words</span>
                <span>·</span>
                <span>~{activeNoteStats.readMins} min read</span>
                <span>·</span>
                <span>{activeNoteStats.blocks} blocks</span>
              </div>
            </article>
          )}
            </main>
          </>
        )}
      </div>

      <PasteWizardModal
        isOpen={pasteModalOpen}
        onClose={() => setPasteModalOpen(false)}
        onInsertBlocks={handleInsertPastedBlocks}
      />

      <StorageModal
        isOpen={storageModalOpen}
        onClose={() => setStorageModalOpen(false)}
        folderName={folderHandle?.name || null}
        folderNeedsPermission={folderNeedsPermission}
        lastFolderSync={lastFolderSync}
        syncMessage={syncMessage}
        onLinkFolder={() => {
          void handleLinkFolder();
        }}
        onSyncFolderNow={() => {
          void handleSyncFolderNow();
        }}
        onImportFromFolder={() => {
          void handleImportFromFolder();
        }}
        onDisconnectFolder={() => {
          void handleDisconnectFolder();
        }}
        onExportJson={() => {
          void downloadBackupFile(subjects, notes);
        }}
        onImportJsonFile={handleImportJsonFile}
        installPromptEvent={installPromptEvent}
        onInstallPwa={() => {
          void handleInstallPwa();
        }}
        onOpenInstallGuide={() => {
          setStorageModalOpen(false);
          setActiveView('install');
        }}
      />

      <ShortcutsModal
        isOpen={shortcutsModalOpen}
        onClose={() => setShortcutsModalOpen(false)}
      />
    </div>
    {appToast && (
      <div className="floating-toast no-print" role="status" aria-live="polite">
        {appToast}
      </div>
    )}
    {bookSpreads && (
      <BookPrintView
        spreads={bookSpreads}
        note={activeNote}
        subject={activeSubject}
        noteStyle={noteStyle}
      />
    )}
    </>
  );
}
