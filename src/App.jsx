import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { PenTool, ImagePlus, Type, StickyNote, Table2, Plus, Download, RefreshCw, X } from 'lucide-react';
import Sidebar from './components/Sidebar';
import Toolbar from './components/Toolbar';
import FormatDock from './components/FormatDock';
import TextBlock from './components/TextBlock';
import DiagramBlock from './components/DiagramBlock';
import ImageBlock from './components/ImageBlock';
import StickyBlock from './components/StickyBlock';
import TableBlock from './components/TableBlock';
import PaperSvgBackdrop from './components/PaperSvgBackdrop';
import BookPrintView, { buildBookSpreads } from './components/BookPrintView';
import PasteWizardModal from './components/PasteWizardModal';
import StorageModal from './components/StorageModal';
import ShortcutsModal from './components/ShortcutsModal';
import InstallGuidePage from './components/InstallGuidePage';
import AboutPage from './components/AboutPage';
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
} from './utils/storage';
import {
  extractClipboardImageFile,
  processAndStoreImageFile,
  releaseInactiveMediaUrls,
  isMediaRef,
  resolveMediaDisplayUrl,
} from './utils/mediaStore';
import { createId } from './utils/id';

const MAX_UNDO_STEPS = 40;

function makeId(prefix) {
  return createId(prefix);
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
  const dirtyNoteIdsRef = useRef(new Set());
  const subjectsDirtyRef = useRef(false);
  const fullSaveRef = useRef(false);
  const blockActionsRef = useRef({});
  const sheetRef = useRef(null);
  const [focusedBlockId, setFocusedBlockId] = useState(null);
  const focusedBlockIdRef = useRef(null);
  focusedBlockIdRef.current = focusedBlockId;

  const notesRef = useRef([]);
  notesRef.current = notes;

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

  const registerBlockActions = useCallback((blockId, actionsObj) => {
    if (actionsObj) {
      blockActionsRef.current[blockId] = actionsObj;
    } else {
      delete blockActionsRef.current[blockId];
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
      const ws = await loadWorkspace();
      if (cancelled) return;

      let initSubjects = ws.subjects;
      let initNotes = ws.notes;

      if (!initSubjects || initSubjects.length === 0) {
        initSubjects = STARTER_SUBJECTS;
        initNotes = STARTER_NOTES;
        await saveWorkspace(initSubjects, initNotes);
      }

      let backendName = ws.backend;
      const handle = await getSavedFolderHandle();
      let folderPermOk = false;
      if (handle && !cancelled) {
        folderPermOk = await verifyFolderPermission(handle, false);
        if (folderPermOk && isUntouchedStarterWorkspace(initSubjects, initNotes)) {
          try {
            if (await folderHasExistingBackup(handle)) {
              const raw = await importFromLocalFolder(handle);
              const clean = await offloadBackupNotesMedia(raw);
              if (clean.subjects.length > 0 || clean.notes.length > 0) {
                initSubjects = clean.subjects;
                initNotes = clean.notes;
                backendName = await saveWorkspace(initSubjects, initNotes);
                setLastFolderSync(Date.now());
              }
            }
          } catch {
            // Keep existing workspace if startup folder read fails
          }
        }
      }

      if (cancelled) return;

      const savedSubId = await getMetaValue('activeSubjectId');
      const savedNoteId = await getMetaValue('activeNoteId');

      const validSub =
        initSubjects.find((s) => s.id === savedSubId) || initSubjects[0];
      const validNote =
        initNotes.find((n) => n.id === savedNoteId && n.subjectId === validSub?.id) ||
        initNotes.find((n) => n.subjectId === validSub?.id) ||
        null;

      notesRef.current = initNotes;
      setSubjects(initSubjects);
      setNotes(initNotes);
      setActiveSubjectId(validSub?.id || null);
      setActiveNoteId(validNote?.id || null);
      setStorageBackend(backendName);

      if (handle) {
        setFolderHandle(handle);
        setFolderNeedsPermission(!folderPermOk);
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
              : `You are on the latest version (v${res?.currentVersion || '1.0.0'}).`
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
    if (!loaded) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

    const hasPending =
      fullSaveRef.current ||
      subjectsDirtyRef.current ||
      dirtyNoteIdsRef.current.size > 0;

    if (hasPending) {
      saveTimerRef.current = setTimeout(() => {
        void (async () => {
          if (fullSaveRef.current) {
            fullSaveRef.current = false;
            subjectsDirtyRef.current = false;
            dirtyNoteIdsRef.current.clear();
            const backend = await saveWorkspace(subjects, notes);
            setStorageBackend(backend);
            return;
          }

          let backend = storageBackend;
          if (subjectsDirtyRef.current) {
            subjectsDirtyRef.current = false;
            backend = await saveSubjectsList(subjects);
          }

          const dirtyIds = Array.from(dirtyNoteIdsRef.current);
          dirtyNoteIdsRef.current.clear();
          for (const id of dirtyIds) {
            const target = notes.find((n) => n.id === id);
            if (target) {
              backend = await saveSingleNote(target);
            }
          }
          setStorageBackend(backend);
        })();
      }, 750);
    }

    if (folderHandle && !folderNeedsPermission && hasPending) {
      if (folderSyncTimerRef.current) clearTimeout(folderSyncTimerRef.current);
      folderSyncTimerRef.current = setTimeout(() => {
        void (async () => {
          try {
            const res = await syncAllToLocalFolder(folderHandle, subjects, notes);
            setLastFolderSync(res.at);
          } catch {
            setFolderNeedsPermission(true);
          }
        })();
      }, 4000);
    }

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (folderSyncTimerRef.current) clearTimeout(folderSyncTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjects, notes, loaded, folderHandle, folderNeedsPermission]);

  const activeSubject = subjects.find((s) => s.id === activeSubjectId) || subjects[0];
  const activeNote = notes.find((n) => n.id === activeNoteId) || null;

  const noteStyle = { ...DEFAULT_NOTE_STYLE, ...(activeNote?.style || {}) };
  const fontMeta =
    HANDWRITING_FONTS.find((f) => f.id === noteStyle.fontId) || HANDWRITING_FONTS[0];
  const inkMeta =
    INK_COLORS.find((c) => c.id === noteStyle.inkId) || INK_COLORS[0];

  const textBlocks = (activeNote?.blocks || []).filter((b) => b.type === 'text');
  const effectiveTextBlock =
    textBlocks.find((b) => b.id === focusedBlockId) || textBlocks[0] || null;

  const dockActions = useMemo(() => {
    if (!effectiveTextBlock) return null;
    const targetId = effectiveTextBlock.id;
    const invoke = (fnName, ...args) =>
      blockActionsRef.current[targetId]?.[fnName]?.(...args);
    return {
      toggleBold: () => invoke('toggleBold'),
      toggleUnderline: () => invoke('toggleUnderline'),
      toggleWavyUnderline: () => invoke('toggleWavyUnderline'),
      applyHighlight: (rgba) => invoke('applyHighlight', rgba),
      clearHighlight: () => invoke('clearHighlight'),
      applyCustomSize: (px) => invoke('applyCustomSize', px),
      setBlockFont: (fontId) => invoke('setBlockFont', fontId),
      splitAndInsertDiagram: () => invoke('splitAndInsertDiagram'),
      splitAndInsertImage: () => invoke('splitAndInsertImage'),
      insertTableAfter: () => invoke('insertTableAfter'),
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
      blockActionsRef.current[focusedBlockIdRef.current]?.flushPending?.();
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
    dirtyNoteIdsRef.current.add(firstNote.id);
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
    setNotes((prev) => [newNote, ...prev]);
    setActiveNoteId(newNote.id);
  };

  const handleDeleteNote = (noteId) => {
    const target = notes.find((n) => n.id === noteId);
    if (!window.confirm(`Delete note "${target?.title || 'Untitled'}"?`)) return;
    const remaining = notes.filter((n) => n.id !== noteId);
    void deleteSingleNote(noteId);
    notesRef.current = remaining;
    setNotes(remaining);
    void garbageCollectMediaIds(collectAllMediaIds(remaining));
    if (activeNoteId === noteId) {
      const next = remaining.find((n) => n.subjectId === activeSubjectId);
      setActiveNoteId(next?.id || null);
    }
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
      updateActiveNote((note) => {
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
    },
    [updateActiveNote]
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
    (blockId) => {
      updateActiveNote((note) => {
        const idx = (note.blocks || []).findIndex((b) => b.id === blockId);
        const tbl = {
          id: makeId('tbl'),
          type: 'table',
          title: 'Advantages vs Disadvantages',
          headers: ['Advantages', 'Disadvantages'],
          rows: [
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

  const handleAppendBlock = (type) => {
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
          label: 'Important Note',
          content: '',
        };
      } else if (type === 'table') {
        block = {
          id: makeId('tbl'),
          type: 'table',
          title: 'Advantages vs Disadvantages',
          headers: ['Advantages', 'Disadvantages'],
          rows: [
            ['', ''],
            ['', ''],
          ],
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

  const handleLinkFolder = async () => {
    try {
      const handle = await pickLocalFolder();
      setFolderHandle(handle);
      setFolderNeedsPermission(false);

      const hasBackup = await folderHasExistingBackup(handle);
      if (hasBackup) {
        const raw = await importFromLocalFolder(handle);
        const data = await offloadBackupNotesMedia(raw);
        if (data.subjects.length > 0 || data.notes.length > 0) {
          const untouchedStarter = isUntouchedStarterWorkspace(subjects, notes);
          const nextWorkspace = untouchedStarter
            ? { subjects: data.subjects, notes: data.notes }
            : mergeWorkspaces(subjects, notes, data.subjects, data.notes);

          notesRef.current = nextWorkspace.notes;
          setSubjects(nextWorkspace.subjects);
          setNotes(nextWorkspace.notes);

          const targetSub = nextWorkspace.subjects[0]?.id || null;
          const targetNote =
            nextWorkspace.notes.find((n) => n.subjectId === targetSub)?.id ||
            nextWorkspace.notes[0]?.id ||
            null;
          setActiveSubjectId(targetSub);
          setActiveNoteId(targetNote);

          const backend = await saveWorkspace(nextWorkspace.subjects, nextWorkspace.notes);
          setStorageBackend(backend);
          await garbageCollectMediaIds(collectAllMediaIds(nextWorkspace.notes));

          if (untouchedStarter) {
            setLastFolderSync(Date.now());
            showToast(
              `Opened "${handle.name}" and loaded ${nextWorkspace.notes.length} notes across ${nextWorkspace.subjects.length} subjects!`
            );
          } else {
            const res = await syncAllToLocalFolder(
              handle,
              nextWorkspace.subjects,
              nextWorkspace.notes
            );
            setLastFolderSync(res.at);
            showToast(
              `Linked "${handle.name}" and merged ${nextWorkspace.notes.length} notes from folder & app!`
            );
          }
          return;
        }
      }

      const res = await syncAllToLocalFolder(handle, subjects, notes);
      setLastFolderSync(res.at);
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
    if (!folderHandle) return;
    try {
      const ok = await verifyFolderPermission(folderHandle, true);
      if (!ok) {
        showToast('Permission was not granted for the selected folder.');
        return;
      }
      setFolderNeedsPermission(false);
      const res = await syncAllToLocalFolder(folderHandle, subjects, notes);
      setLastFolderSync(res.at);
      showToast(`Synced ${res.syncedNotes} notes to "${folderHandle.name}"!`);
    } catch (err) {
      showToast(err.message || 'Folder sync failed.');
    }
  };

  const handleImportFromFolder = async () => {
    if (!folderHandle) return;
    try {
      const raw = await importFromLocalFolder(folderHandle);
      const data = await offloadBackupNotesMedia(raw);
      fullSaveRef.current = true;
      notesRef.current = data.notes;
      setSubjects(data.subjects);
      setNotes(data.notes);
      setActiveSubjectId(data.subjects[0]?.id || null);
      setActiveNoteId(data.notes[0]?.id || null);
      await garbageCollectMediaIds(collectAllMediaIds(data.notes));
      setFolderNeedsPermission(false);
      showToast(`Loaded ${data.notes.length} notes from "${folderHandle.name}"!`);
    } catch (err) {
      showToast(err.message || 'Could not load backup from folder.');
    }
  };

  const handleDisconnectFolder = async () => {
    await clearSavedFolderHandle();
    setFolderHandle(null);
    setFolderNeedsPermission(false);
    setLastFolderSync(null);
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
          fullSaveRef.current = true;
          notesRef.current = clean.notes;
          setSubjects(clean.subjects);
          setNotes(clean.notes);
          setActiveSubjectId(clean.subjects[0]?.id || null);
          setActiveNoteId(clean.notes[0]?.id || null);
          await garbageCollectMediaIds(collectAllMediaIds(clean.notes));
          showToast(`Restored ${clean.notes.length} notes from backup file!`);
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

    const cleanup = () => {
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
          handleSelectSubject(id);
          setActiveView('editor');
        }}
        onSelectNote={(id) => {
          setActiveNoteId(id);
          setActiveView('editor');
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
          <AboutPage
            onBack={() => setActiveView('editor')}
            onOpenSidebar={() => setSidebarOpen(true)}
          />
        ) : activeView === 'install' ? (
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
              onAddTableBlock={() => handleAppendBlock('table')}
              onAddStickyBlock={() => handleAppendBlock('sticky')}
              onPrintPdf={(mode) => {
                void handlePrintPdf(mode);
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
              {/* Subject & Date Header on Paper */}
              <div className="sheet-meta-bar">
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

                <div
                  className="sheet-date-stamp"
                  style={{ fontFamily: fontMeta.family, color: inkMeta.hex }}
                >
                  Date: {new Date(activeNote.updatedAt || Date.now()).toLocaleDateString()}
                </div>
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
                  const textCount = arr.filter((b) => b.type === 'text').length;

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
                      isFocused={effectiveTextBlock?.id === block.id}
                      onFocusBlock={handleFocusBlock}
                      registerActions={registerBlockActions}
                      onChange={handleUpdateBlock}
                      onInsertDiagramAtCursor={handleInsertDiagramAtCursor}
                      onInsertImageAtCursor={handleInsertImageAtCursor}
                      onInsertStickyAfter={handleInsertStickyAfter}
                      onInsertTableAfter={handleInsertTableAfter}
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
                  onClick={() => handleAppendBlock('sticky')}
                >
                  <StickyNote size={15} />
                  <span>Add Sticky Note</span>
                </button>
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
