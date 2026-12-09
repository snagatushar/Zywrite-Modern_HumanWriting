import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { PenTool, ImagePlus, Type, StickyNote, Table2, Plus } from 'lucide-react';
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
  syncAllToLocalFolder,
  importFromLocalFolder,
  downloadBackupFile,
  sanitizeWorkspaceBackup,
} from './utils/storage';
import { createId } from './utils/id';

function makeId(prefix) {
  return createId(prefix);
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

  // PWA Install prompt
  const [installPromptEvent, setInstallPromptEvent] = useState(null);

  const saveTimerRef = useRef(null);
  const folderSyncTimerRef = useRef(null);
  const dirtyNoteIdsRef = useRef(new Set());
  const subjectsDirtyRef = useRef(false);
  const fullSaveRef = useRef(false);
  const blockActionsRef = useRef({});
  const sheetRef = useRef(null);
  const [focusedBlockId, setFocusedBlockId] = useState(null);

  const registerBlockActions = useCallback((blockId, actionsObj) => {
    if (actionsObj) {
      blockActionsRef.current[blockId] = actionsObj;
    } else {
      delete blockActionsRef.current[blockId];
    }
  }, []);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (shortcutsModalOpen) setShortcutsModalOpen(false);
        else if (pasteModalOpen) setPasteModalOpen(false);
        else if (storageModalOpen) setStorageModalOpen(false);
        else if (sidebarOpen) setSidebarOpen(false);
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key === '/') {
        e.preventDefault();
        setShortcutsModalOpen((v) => !v);
        return;
      }

      const target = e.target;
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

      if (e.altKey && !mod) {
        const k = e.key.toLowerCase();
        if (k === 's') {
          e.preventDefault();
          setSidebarOpen((v) => !v);
        } else if (k === 'n') {
          e.preventDefault();
          setActiveView('editor');
          handleCreateNote();
        } else if (k === 'd' && activeView === 'editor') {
          e.preventDefault();
          handleAppendBlock('diagram');
        } else if (k === 'i' && activeView === 'editor') {
          e.preventDefault();
          handleAppendBlock('image');
        } else if (k === 't' && activeView === 'editor') {
          e.preventDefault();
          handleAppendBlock('table');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Load workspace & saved folder handle on startup
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ws = await loadWorkspace();
      if (cancelled) return;

      let initSubjects = ws.subjects;
      let initNotes = ws.notes;

      if (!initSubjects || initSubjects.length === 0) {
        initSubjects = STARTER_SUBJECTS;
        initNotes = STARTER_NOTES;
        await saveWorkspace(initSubjects, initNotes);
      }

      const savedSubId = await getMetaValue('activeSubjectId');
      const savedNoteId = await getMetaValue('activeNoteId');

      const validSub =
        initSubjects.find((s) => s.id === savedSubId) || initSubjects[0];
      const validNote =
        initNotes.find((n) => n.id === savedNoteId && n.subjectId === validSub?.id) ||
        initNotes.find((n) => n.subjectId === validSub?.id) ||
        null;

      setSubjects(initSubjects);
      setNotes(initNotes);
      setActiveSubjectId(validSub?.id || null);
      setActiveNoteId(validNote?.id || null);
      setStorageBackend(ws.backend);

      const handle = await getSavedFolderHandle();
      if (handle && !cancelled) {
        setFolderHandle(handle);
        const ok = await verifyFolderPermission(handle, false);
        setFolderNeedsPermission(!ok);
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

  // Persist active selection
  useEffect(() => {
    if (!loaded) return;
    if (activeSubjectId) setMetaValue('activeSubjectId', activeSubjectId);
    if (activeNoteId) setMetaValue('activeNoteId', activeNoteId);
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
      saveTimerRef.current = setTimeout(async () => {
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
      }, 750);
    }

    if (folderHandle && !folderNeedsPermission && hasPending) {
      if (folderSyncTimerRef.current) clearTimeout(folderSyncTimerRef.current);
      folderSyncTimerRef.current = setTimeout(async () => {
        try {
          const res = await syncAllToLocalFolder(folderHandle, subjects, notes);
          setLastFolderSync(res.at);
        } catch {
          setFolderNeedsPermission(true);
        }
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
    (updater) => {
      if (!activeNoteId) return;
      dirtyNoteIdsRef.current.add(activeNoteId);
      setNotes((prev) =>
        prev.map((n) => {
          if (n.id !== activeNoteId) return n;
          const updated = typeof updater === 'function' ? updater(n) : { ...n, ...updater };
          return { ...updated, updatedAt: Date.now() };
        })
      );
    },
    [activeNoteId]
  );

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
    setSubjects(remainingSubs);
    setNotes(remainingNotes);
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
    deleteSingleNote(noteId);
    setNotes(remaining);
    if (activeNoteId === noteId) {
      const next = remaining.find((n) => n.subjectId === activeSubjectId);
      setActiveNoteId(next?.id || null);
    }
  };

  // Block operations (memoized for React.memo block isolation)
  const handleUpdateBlock = useCallback(
    (updatedBlock) => {
      updateActiveNote((note) => ({
        ...note,
        blocks: (note.blocks || []).map((b) =>
          b.id === updatedBlock.id ? updatedBlock : b
        ),
      }));
    },
    [updateActiveNote]
  );

  const handleDeleteBlock = useCallback(
    (blockId) => {
      updateActiveNote((note) => {
        const filtered = (note.blocks || []).filter((b) => b.id !== blockId);
        if (filtered.length === 0) {
          filtered.push({
            id: makeId('blk'),
            type: 'text',
            content: '',
            html: '',
            syncToken: Date.now(),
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

  const insertBlockAtTextCursor = useCallback(
    (blockId, splitData, insertedBlock) => {
      updateActiveNote((note) => {
        const idx = (note.blocks || []).findIndex((b) => b.id === blockId);
        if (idx === -1) return note;
        const target = note.blocks[idx];

        const nextBlocks = [...note.blocks];
        if (splitData && splitData.afterText?.trim()) {
          const afterBlock = {
            id: makeId('blk'),
            type: 'text',
            fontId: target.fontId || null,
            fontSize: target.fontSize || null,
            content: splitData.afterText,
            html: splitData.afterHtml,
            syncToken: Date.now(),
          };
          nextBlocks.splice(
            idx,
            1,
            {
              ...target,
              content: splitData.beforeText,
              html: splitData.beforeHtml,
              syncToken: Date.now() + 1,
            },
            insertedBlock,
            afterBlock
          );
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
    setTimeout(() => setSyncMessage(''), 4000);
  };

  const handleLinkFolder = async () => {
    try {
      const handle = await pickLocalFolder();
      setFolderHandle(handle);
      setFolderNeedsPermission(false);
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
      const data = await importFromLocalFolder(folderHandle);
      fullSaveRef.current = true;
      setSubjects(data.subjects);
      setNotes(data.notes);
      setActiveSubjectId(data.subjects[0]?.id || null);
      setActiveNoteId(data.notes[0]?.id || null);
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
      try {
        const parsed = JSON.parse(reader.result);
        const clean = sanitizeWorkspaceBackup(parsed);
        fullSaveRef.current = true;
        setSubjects(clean.subjects);
        setNotes(clean.notes);
        setActiveSubjectId(clean.subjects[0]?.id || null);
        setActiveNoteId(clean.notes[0]?.id || null);
        showToast(`Restored ${clean.notes.length} notes from backup file!`);
      } catch (err) {
        showToast(err?.message || 'Could not parse JSON backup file.');
      }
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

  const handlePrintPdf = (mode = 'paginated') => {
    document.getElementById('zywrite-print-page-style')?.remove();
    document.body.classList.remove('print-single-page', 'print-book-spread');

    const styleEl = document.createElement('style');
    styleEl.id = 'zywrite-print-page-style';

    if (mode === 'book') {
      const spreads = buildBookSpreads(activeNote, sheetRef.current, noteStyle);
      setBookSpreads(spreads);
      document.body.classList.add('print-book-spread');
      styleEl.textContent = `@page { size: A4 landscape; margin: 8mm; }`;
    } else if (mode === 'single') {
      setBookSpreads(null);
      const sheetEl = sheetRef.current;
      const widthPx = Math.max(850, sheetEl?.scrollWidth || 850) + 32;
      const heightPx = Math.max(600, sheetEl?.scrollHeight || 1100) + 64;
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
    window.addEventListener('afterprint', cleanup);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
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
        activeView={activeView}
        folderName={folderHandle?.name || null}
        storageBackend={storageBackend}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {sidebarOpen && (
        <div
          className="sidebar-backdrop no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="main-column">
        {activeView === 'about' ? (
          <AboutPage
            onBack={() => setActiveView('editor')}
            onOpenSidebar={() => setSidebarOpen(true)}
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
              onPrintPdf={handlePrintPdf}
              onOpenStorageModal={() => setStorageModalOpen(true)}
              onOpenShortcuts={() => setShortcutsModalOpen(true)}
              onOpenAbout={() => setActiveView('about')}
              sidebarOpen={sidebarOpen}
              onToggleSidebar={() => setSidebarOpen((v) => !v)}
              folderName={folderHandle?.name || null}
              installPromptEvent={installPromptEvent}
              onInstallPwa={handleInstallPwa}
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
            <article ref={sheetRef} className={`notebook-sheet paper-${noteStyle.paperId}`}>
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
                onChange={(e) => updateActiveNote({ title: e.target.value })}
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
                      onFocusBlock={setFocusedBlockId}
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
        onLinkFolder={handleLinkFolder}
        onSyncFolderNow={handleSyncFolderNow}
        onImportFromFolder={handleImportFromFolder}
        onDisconnectFolder={handleDisconnectFolder}
        onExportJson={() => downloadBackupFile(subjects, notes)}
        onImportJsonFile={handleImportJsonFile}
        installPromptEvent={installPromptEvent}
        onInstallPwa={handleInstallPwa}
      />

      <ShortcutsModal
        isOpen={shortcutsModalOpen}
        onClose={() => setShortcutsModalOpen(false)}
      />
    </div>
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
