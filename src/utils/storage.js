import { sanitizeRichHtml } from './sanitizeHtml';
import { openDB, STORES, garbageCollectMediaIds } from './mediaDb';
import {
  isMediaRef,
  offloadDataUrlToMedia,
  resolveMediaToDataUrl,
  collectAllMediaIds,
} from './mediaStore';

export { garbageCollectMediaIds, collectAllMediaIds };

async function getAllFromStore(storeName) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function replaceStoreItems(storeName, items) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.clear();
    for (const item of items) {
      store.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getMetaValue(key) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORES.META, 'readonly');
      const req = tx.objectStore(STORES.META).get(key);
      req.onsuccess = () => resolve(req.result ? req.result.value : null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function setMetaValue(key, value) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORES.META, 'readwrite');
      tx.objectStore(STORES.META).put({ key, value });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    return null;
  }
}

async function offloadInlineMediaInNotes(notes) {
  let changed = false;
  const migratedNotes = [];
  for (const note of notes) {
    let noteChanged = false;
    const nextBlocks = [];
    for (const blk of note.blocks || []) {
      if (blk.type === 'image' && typeof blk.src === 'string' && blk.src.startsWith('data:image/') && blk.src.length > 4096) {
        const ref = await offloadDataUrlToMedia(blk.src);
        if (ref && ref !== blk.src) {
          noteChanged = true;
          nextBlocks.push({ ...blk, src: ref });
          continue;
        }
      } else if (
        blk.type === 'diagram' &&
        typeof blk.backgroundImage === 'string' &&
        blk.backgroundImage.startsWith('data:image/') &&
        blk.backgroundImage.length > 4096
      ) {
        const ref = await offloadDataUrlToMedia(blk.backgroundImage);
        if (ref && ref !== blk.backgroundImage) {
          noteChanged = true;
          nextBlocks.push({ ...blk, backgroundImage: ref });
          continue;
        }
      }
      nextBlocks.push(blk);
    }
    if (noteChanged) {
      changed = true;
      migratedNotes.push({ ...note, blocks: nextBlocks });
    } else {
      migratedNotes.push(note);
    }
  }
  return { notes: migratedNotes, changed };
}

export async function loadWorkspace() {
  try {
    const [subjects, rawNotes] = await Promise.all([
      getAllFromStore(STORES.SUBJECTS),
      getAllFromStore(STORES.NOTES),
    ]);
    const clean = sanitizeWorkspaceBackup({ subjects, notes: rawNotes });
    const { notes: lightNotes, changed } = await offloadInlineMediaInNotes(clean.notes);
    if (changed) {
      for (const n of lightNotes) {
        await saveSingleNote(n);
      }
    }
    // Clean up orphaned media blobs left from deleted notes/sessions
    await garbageCollectMediaIds(collectAllMediaIds(lightNotes));
    return { subjects: clean.subjects, notes: lightNotes, backend: 'indexeddb' };
  } catch {
    return { subjects: [], notes: [], backend: 'memory' };
  }
}

export async function saveWorkspace(subjects, notes) {
  try {
    await Promise.all([
      replaceStoreItems(STORES.SUBJECTS, subjects),
      replaceStoreItems(STORES.NOTES, notes),
    ]);
    return 'indexeddb';
  } catch {
    return 'memory';
  }
}

export async function saveSingleNote(note) {
  if (!note || !note.id) return 'memory';
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORES.NOTES, 'readwrite');
      tx.objectStore(STORES.NOTES).put(note);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return 'indexeddb';
  } catch {
    return 'memory';
  }
}

export async function deleteSingleNote(noteId) {
  if (!noteId) return;
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORES.NOTES, 'readwrite');
      tx.objectStore(STORES.NOTES).delete(noteId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function saveSubjectsList(subjects) {
  try {
    await replaceStoreItems(STORES.SUBJECTS, subjects);
    return 'indexeddb';
  } catch {
    return 'memory';
  }
}

// ==========================================
// Native PC Folder Sync (Electron Desktop + File System Access API)
// ==========================================

export function isElectronFsAvailable() {
  return typeof window !== 'undefined' && Boolean(window.zywriteDesktopFs);
}

export function isFileSystemSupported() {
  return (
    isElectronFsAvailable() ||
    (typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function')
  );
}

export async function pickLocalFolder() {
  if (isElectronFsAvailable()) {
    const picked = await window.zywriteDesktopFs.pickFolder();
    if (!picked) {
      throw new DOMException('Folder selection cancelled', 'AbortError');
    }
    await setMetaValue('pcFolderHandle', picked);
    return picked;
  }
  if (!isFileSystemSupported()) {
    throw new Error(
      'Native folder access requires the Zywrite Desktop App or Chrome, Edge, or Brave on desktop. Your notes are still saved offline in IndexedDB.'
    );
  }
  const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
  await setMetaValue('pcFolderHandle', handle);
  return handle;
}

export async function getSavedFolderHandle() {
  if (isElectronFsAvailable()) {
    const desktopFolder = await window.zywriteDesktopFs.getSavedFolder();
    if (desktopFolder) return desktopFolder;
  }
  return await getMetaValue('pcFolderHandle');
}

export async function clearSavedFolderHandle() {
  if (isElectronFsAvailable()) {
    await window.zywriteDesktopFs.clearFolder();
  }
  await setMetaValue('pcFolderHandle', null);
}

export async function verifyFolderPermission(handle, requestIfNeeded = false) {
  if (!handle) return false;
  if (handle.isElectronFolder && isElectronFsAvailable()) {
    return true;
  }
  if (typeof handle.queryPermission !== 'function') {
    return false;
  }
  try {
    const opts = { mode: 'readwrite' };
    if ((await handle.queryPermission(opts)) === 'granted') {
      return true;
    }
    if (requestIfNeeded && (await handle.requestPermission(opts)) === 'granted') {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

const FORBIDDEN_FILENAME_CHARS = new Set(['<', '>', ':', '"', '/', '\\', '|', '?', '*']);

function sanitizeFileName(name) {
  const raw = String(name || 'Untitled').slice(0, 200);
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    const code = raw.charCodeAt(i);
    if (code < 32 || FORBIDDEN_FILENAME_CHARS.has(ch)) {
      out += '_';
    } else if (ch === '\t' || ch === '\r' || ch === '\n') {
      out += ' ';
    } else {
      out += ch;
    }
  }
  while (out.startsWith('.')) {
    out = out.slice(1);
  }
  return out.trim().slice(0, 60) || 'Untitled';
}

function noteToReadableMarkdown(note, subjectName) {
  const lines = [
    `# ${note.title || 'Untitled Note'}`,
    `Subject: ${subjectName || 'General'}`,
    `Updated: ${new Date(note.updatedAt).toLocaleString()}`,
    '',
    '---',
    '',
  ];

  for (const block of note.blocks || []) {
    if (block.type === 'text') {
      lines.push(block.content || '');
      lines.push('');
    } else if (block.type === 'sticky') {
      lines.push(`> **${block.label || 'Key Note'}:** ${block.content || ''}`);
      lines.push('');
    } else if (block.type === 'diagram') {
      lines.push(`![Diagram: ${block.caption || 'Hand-drawn sketch'}](diagram-${block.id})`);
      if (block.caption) {
        lines.push(`*Diagram: ${block.caption}*`);
      }
      lines.push('');
    } else if (block.type === 'image') {
      lines.push(`![Image: ${block.caption || 'Attached image'}](image-${block.id})`);
      if (block.caption) {
        lines.push(`*Image: ${block.caption}*`);
      }
      lines.push('');
    } else if (block.type === 'table') {
      if (block.title) lines.push(`### ${block.title}`);
      const headers = block.headers || ['Column 1', 'Column 2'];
      lines.push(`| ${headers.join(' | ')} |`);
      lines.push(`| ${headers.map(() => '---').join(' | ')} |`);
      for (const row of block.rows || []) {
        lines.push(`| ${headers.map((_, i) => (row[i] || '').replace(/\n/g, ' ')).join(' | ')} |`);
      }
      lines.push('');
    } else if (block.type === 'checklist') {
      if (block.title) lines.push(`### ${block.title}`);
      for (const item of block.items || []) {
        lines.push(`- [${item.done ? 'x' : ' '}] ${item.text || ''}`);
      }
      lines.push('');
    } else if (block.type === 'code') {
      if (block.title) lines.push(`**${block.title}**`);
      lines.push(`\`\`\`${(block.language || '').toLowerCase()}`);
      lines.push(block.content || '');
      lines.push('```');
      lines.push('');
    }
  }
  return lines.join('\n');
}

async function writeFileToDir(dirHandle, fileName, contents) {
  const fileHandle = await dirHandle.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(contents);
  await writable.close();
}

async function hydrateNotesForExport(notes, onlyIds = null) {
  const mediaCache = new Map();
  const resolveOnce = async (ref) => {
    if (mediaCache.has(ref)) return mediaCache.get(ref);
    const dataUrl = await resolveMediaToDataUrl(ref);
    mediaCache.set(ref, dataUrl);
    return dataUrl;
  };
  const out = [];
  for (const note of notes || []) {
    if (onlyIds && !onlyIds.has(note.id)) {
      out.push(note);
      continue;
    }
    const nextBlocks = [];
    for (const blk of note.blocks || []) {
      if (blk.type === 'image' && isMediaRef(blk.src)) {
        nextBlocks.push({ ...blk, src: await resolveOnce(blk.src) });
      } else if (blk.type === 'diagram' && isMediaRef(blk.backgroundImage)) {
        nextBlocks.push({ ...blk, backgroundImage: await resolveOnce(blk.backgroundImage) });
      } else {
        nextBlocks.push(blk);
      }
    }
    out.push({ ...note, blocks: nextBlocks });
  }
  mediaCache.clear();
  return out;
}

export async function syncAllToLocalFolder(dirHandle, subjects, notes, options = {}) {
  const permitted = await verifyFolderPermission(dirHandle, false);
  if (!permitted) {
    throw new Error('Folder permission not granted');
  }

  const changedIds =
    options.changedNoteIds && options.changedNoteIds.size > 0 ? options.changedNoteIds : null;
  const writeMaster = options.writeMaster !== false;

  const exportNotes = await hydrateNotesForExport(notes);
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const masterJson = writeMaster
    ? JSON.stringify({
        version: 1,
        exportedAt: new Date().toISOString(),
        subjects,
        notes: exportNotes,
      })
    : null;

  if (dirHandle?.isElectronFolder && isElectronFsAvailable()) {
    const filesToWrite = [];
    if (masterJson) {
      filesToWrite.push({ subdir: null, fileName: 'zywrite-backup.json', content: masterJson });
    }
    for (const subject of subjects) {
      const folderName = sanitizeFileName(`${subject.icon || ''} ${subject.name}`);
      const subjectNotes = exportNotes.filter(
        (n) => n.subjectId === subject.id && (!changedIds || changedIds.has(n.id))
      );
      for (const note of subjectNotes) {
        const base = `${sanitizeFileName(note.title)}_${note.id.slice(0, 6)}`;
        filesToWrite.push(
          { subdir: folderName, fileName: `${base}.json`, content: JSON.stringify(note) },
          {
            subdir: folderName,
            fileName: `${base}.md`,
            content: noteToReadableMarkdown(note, subjectMap.get(note.subjectId)?.name),
          }
        );
      }
    }
    if (filesToWrite.length > 0) {
      await window.zywriteDesktopFs.writeFolderFiles(filesToWrite);
    }
    return { syncedNotes: notes.length, syncedSubjects: subjects.length, at: Date.now() };
  }

  if (masterJson) {
    await writeFileToDir(dirHandle, 'zywrite-backup.json', masterJson);
  }

  // Organize into Subject folders with both JSON (editable) and Markdown (human readable)
  for (const subject of subjects) {
    const folderName = sanitizeFileName(`${subject.icon || ''} ${subject.name}`);
    const subjectNotes = exportNotes.filter(
      (n) => n.subjectId === subject.id && (!changedIds || changedIds.has(n.id))
    );
    if (subjectNotes.length === 0) continue;
    const subjectDir = await dirHandle.getDirectoryHandle(folderName, { create: true });

    for (const note of subjectNotes) {
      const base = `${sanitizeFileName(note.title)}_${note.id.slice(0, 6)}`;
      await writeFileToDir(subjectDir, `${base}.json`, JSON.stringify(note));
      await writeFileToDir(
        subjectDir,
        `${base}.md`,
        noteToReadableMarkdown(note, subjectMap.get(note.subjectId)?.name)
      );
    }
  }

  return { syncedNotes: notes.length, syncedSubjects: subjects.length, at: Date.now() };
}

const ALLOWED_IMAGE_PREFIXES = new Set([
  'data:image/png',
  'data:image/jpeg',
  'data:image/jpg',
  'data:image/webp',
  'data:image/gif',
]);
const SAFE_HEX_RE = /^#[0-9a-fA-F]{3,8}$/;
const MAX_IMAGE_DATA_URL_LEN = 7 * 1024 * 1024; // ~5MB binary

function isBase64String(str) {
  if (!str) return false;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    const valid =
      (c >= 65 && c <= 90) || // A-Z
      (c >= 97 && c <= 122) || // a-z
      (c >= 48 && c <= 57) || // 0-9
      c === 43 || // +
      c === 47 || // /
      c === 61; // =
    if (!valid) return false;
  }
  return true;
}

const MAX_BACKUP_NOTES = 2000;
const MAX_BACKUP_BLOCKS_TOTAL = 10000;
const MAX_BACKUP_ELEMENTS_TOTAL = 40000;
const MAX_BACKUP_POINTS_TOTAL = 500000;
const MAX_BACKUP_CHARS_TOTAL = 20000000;

const FORBIDDEN_IDS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'toString',
  'valueOf',
  'hasOwnProperty',
]);

function safeId(val, fallbackPrefix, budget = null) {
  const s = safeStr(val, 64, `${fallbackPrefix}-${Date.now()}`, budget).trim();
  if (!s || FORBIDDEN_IDS.has(s)) {
    return `${fallbackPrefix}-${Date.now()}`;
  }
  return s;
}

function safeStr(val, maxLen = 500, fallback = '', budget = null) {
  if (typeof val !== 'string') return fallback;
  let limit = maxLen;
  if (budget) {
    const remaining = MAX_BACKUP_CHARS_TOTAL - budget.chars;
    if (remaining <= 0) return '';
    limit = Math.min(limit, remaining);
  }
  const sliced = val.slice(0, limit);
  if (budget) budget.chars += sliced.length;
  return sliced;
}

function safeNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeDiagramElement(el, budget = null) {
  if (!el || typeof el !== 'object' || Array.isArray(el)) return null;
  if (budget) {
    if (budget.elements >= MAX_BACKUP_ELEMENTS_TOTAL) return null;
    budget.elements += 1;
  }
  const allowedTools = new Set([
    'pen',
    'highlighter',
    'eraser',
    'line',
    'arrow',
    'rect',
    'circle',
    'diamond',
    'text',
  ]);
  if (!allowedTools.has(el.tool)) return null;

  const clean = {
    id: safeId(el.id, 'el', budget),
    tool: el.tool,
    color: SAFE_HEX_RE.test(el.color) ? el.color : '#1d4ed8',
    width: safeNum(el.width, 0.5, 20, 2.5),
  };

  if (Array.isArray(el.points)) {
    const maxPts = budget
      ? Math.min(2000, Math.max(0, MAX_BACKUP_POINTS_TOTAL - budget.points))
      : 2000;
    const pts = el.points
      .slice(0, maxPts)
      .filter((p) => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)))
      .map((p) => ({ x: Number(p.x), y: Number(p.y) }));
    if (budget) budget.points += pts.length;
    clean.points = pts;
  }
  if (el.start && Number.isFinite(Number(el.start.x)) && Number.isFinite(Number(el.start.y))) {
    clean.start = { x: Number(el.start.x), y: Number(el.start.y) };
  }
  if (el.end && Number.isFinite(Number(el.end.x)) && Number.isFinite(Number(el.end.y))) {
    clean.end = { x: Number(el.end.x), y: Number(el.end.y) };
  }
  if (typeof el.text === 'string') {
    clean.text = safeStr(el.text, 500, '', budget);
  }
  return clean;
}

function sanitizeImageDataUrl(val, budget = null) {
  if (isMediaRef(val)) return val;
  if (typeof val !== 'string' || val.length > MAX_IMAGE_DATA_URL_LEN) {
    return null;
  }
  if (budget && budget.chars + val.length > MAX_BACKUP_CHARS_TOTAL) {
    return null;
  }
  const markerIdx = val.indexOf(';base64,');
  if (markerIdx === -1) return null;
  const prefix = val.slice(0, markerIdx).toLowerCase();
  if (!ALLOWED_IMAGE_PREFIXES.has(prefix)) return null;
  const payload = val.slice(markerIdx + 8);
  if (!isBase64String(payload)) return null;
  if (budget) budget.chars += val.length;
  return val;
}

function sanitizeBlock(blk, budget = null) {
  if (!blk || typeof blk !== 'object' || Array.isArray(blk)) return null;
  if (budget) {
    if (budget.blocks >= MAX_BACKUP_BLOCKS_TOTAL) return null;
    budget.blocks += 1;
  }
  const id = safeId(blk.id, 'blk', budget);

  if (blk.type === 'text') {
    return {
      id,
      type: 'text',
      fontId: typeof blk.fontId === 'string' ? blk.fontId.slice(0, 40) : null,
      fontSize:
        blk.fontSize !== undefined && blk.fontSize !== null
          ? safeNum(blk.fontSize, 12, 56, null)
          : null,
      content: safeStr(blk.content, 200000, '', budget),
      html:
        typeof blk.html === 'string'
          ? sanitizeRichHtml(safeStr(blk.html, 400000, '', budget))
          : null,
    };
  }

  if (blk.type === 'table') {
    const headers = Array.isArray(blk.headers)
      ? blk.headers.slice(0, 8).map((h) => safeStr(h, 80, 'Column', budget))
      : ['Advantages', 'Disadvantages'];
    const safeColCount = Math.min(8, Math.max(2, headers.length));
    const rows = [];
    if (Array.isArray(blk.rows)) {
      const cappedRows = blk.rows.slice(0, 100);
      for (const r of cappedRows) {
        const rowArr = Array.isArray(r) ? r : [];
        const cleanRow = [];
        for (let c = 0; c < safeColCount; c++) {
          cleanRow.push(safeStr(rowArr[c], 4000, '', budget));
        }
        rows.push(cleanRow);
      }
    } else {
      rows.push(Array.from({ length: safeColCount }, () => ''));
    }
    return {
      id,
      type: 'table',
      title: safeStr(blk.title, 160, 'Advantages vs Disadvantages', budget),
      headers,
      rows,
      hideHeader: Boolean(blk.hideHeader),
      align: blk.align === 'center' ? 'center' : 'left',
    };
  }

  if (blk.type === 'checklist') {
    const items = Array.isArray(blk.items)
      ? blk.items.slice(0, 200).map((it, idx) => ({
          id: safeId(it?.id, `${id}-i${idx}`, budget),
          text: safeStr(it?.text, 500, '', budget),
          done: Boolean(it?.done),
        }))
      : [{ id: `${id}-item-0`, text: '', done: false }];
    return {
      id,
      type: 'checklist',
      title: safeStr(blk.title, 160, 'Study Checklist', budget),
      items,
    };
  }

  if (blk.type === 'code') {
    return {
      id,
      type: 'code',
      title: safeStr(blk.title, 120, '', budget),
      language: safeStr(blk.language, 40, 'JavaScript', budget),
      content: safeStr(blk.content, 100000, '', budget),
    };
  }

  if (blk.type === 'sticky') {
    const allowedColors = new Set(['yellow', 'pink', 'green', 'blue']);
    return {
      id,
      type: 'sticky',
      color: allowedColors.has(blk.color) ? blk.color : 'yellow',
      label: safeStr(blk.label, 160, '', budget),
      content: safeStr(blk.content, 20000, '', budget),
    };
  }

  if (blk.type === 'diagram') {
    const backgroundImage = sanitizeImageDataUrl(blk.backgroundImage, budget);

    const elements = Array.isArray(blk.elements)
      ? blk.elements
          .slice(0, 2000)
          .map((el) => sanitizeDiagramElement(el, budget))
          .filter(Boolean)
      : [];

    return {
      id,
      type: 'diagram',
      height: safeNum(blk.height, 180, 700, 270),
      caption: safeStr(blk.caption, 300, '', budget),
      sketchy: blk.sketchy !== false,
      backgroundImage,
      elements,
    };
  }

  if (blk.type === 'image') {
    const allowedSizes = new Set(['sm', 'md', 'lg', 'full']);
    const allowedAligns = new Set(['left', 'center', 'right']);
    const allowedWraps = new Set(['none', 'left', 'right']);
    return {
      id,
      type: 'image',
      src: sanitizeImageDataUrl(blk.src, budget),
      size: allowedSizes.has(blk.size) ? blk.size : 'md',
      align: allowedAligns.has(blk.align) ? blk.align : 'center',
      wrap: allowedWraps.has(blk.wrap) ? blk.wrap : 'none',
      caption: safeStr(blk.caption, 300, '', budget),
    };
  }

  return null;
}

/**
 * Strictly validates and sanitizes imported workspace backups to prevent
 * prototype pollution, CWE-400 resource exhaustion, or unsafe data URI injection.
 */
export function sanitizeWorkspaceBackup(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid backup structure.');
  }
  if (!Array.isArray(raw.subjects) || !Array.isArray(raw.notes)) {
    throw new Error('Backup must contain subjects and notes arrays.');
  }

  const budget = { blocks: 0, elements: 0, points: 0, chars: 0 };

  const subjects = raw.subjects
    .slice(0, 200)
    .filter((s) => s && typeof s === 'object' && !Array.isArray(s))
    .map((s) => ({
      id: safeId(s.id, 'subj', budget),
      name: safeStr(s.name, 100, 'Untitled Subject', budget),
      color: SAFE_HEX_RE.test(s.color) ? s.color : '#2563eb',
      icon: safeStr(s.icon, 16, '📘', budget),
      createdAt: safeNum(s.createdAt, 0, 9999999999999, Date.now()),
    }));

  const notes = raw.notes
    .slice(0, MAX_BACKUP_NOTES)
    .filter((n) => n && typeof n === 'object' && !Array.isArray(n))
    .map((n) => {
      const styleObj = n.style && typeof n.style === 'object' ? n.style : {};
      const blocks = Array.isArray(n.blocks)
        ? n.blocks
            .slice(0, 500)
            .map((b) => sanitizeBlock(b, budget))
            .filter(Boolean)
        : [];
      return {
        id: safeId(n.id, 'note', budget),
        subjectId: safeId(n.subjectId, subjects[0]?.id || 'subj-default', budget),
        title: safeStr(n.title, 200, 'Untitled Note', budget),
        createdAt: safeNum(n.createdAt, 0, 9999999999999, Date.now()),
        updatedAt: safeNum(n.updatedAt, 0, 9999999999999, Date.now()),
        pinned: Boolean(n.pinned),
        tags: Array.isArray(n.tags)
          ? n.tags
              .slice(0, 8)
              .map((t) => safeStr(t, 32, '', budget).trim())
              .filter(Boolean)
          : [],
        style: {
          fontId: safeStr(styleObj.fontId, 40, 'caveat'),
          inkId: safeStr(styleObj.inkId, 40, 'royal-blue'),
          paperId: safeStr(styleObj.paperId, 40, 'ruled'),
          fontSize: safeNum(styleObj.fontSize, 12, 56, 22),
          humanize: styleObj.humanize !== false,
        },
        blocks: blocks.length > 0 ? blocks : [{ id: `blk-${Date.now()}`, type: 'text', content: '' }],
      };
    });

  const parsedExportedAt =
    typeof raw.exportedAt === 'string' ? Date.parse(raw.exportedAt) : Number.NaN;

  return {
    subjects,
    notes,
    exportedAt: Number.isFinite(parsedExportedAt) ? parsedExportedAt : null,
  };
}

export async function folderHasExistingBackup(dirHandle) {
  if (!dirHandle) return false;
  if (dirHandle.isElectronFolder && isElectronFsAvailable()) {
    try {
      const text = await window.zywriteDesktopFs.readFolderBackup();
      return typeof text === 'string' && text.length > 0;
    } catch {
      return false;
    }
  }
  const permitted = await verifyFolderPermission(dirHandle, false);
  if (!permitted || typeof dirHandle.getFileHandle !== 'function') return false;
  for (const name of ['zywrite-backup.json', 'inknote-backup.json']) {
    try {
      await dirHandle.getFileHandle(name);
      return true;
    } catch {
      // try next candidate
    }
  }
  return false;
}

export function mergeWorkspaces(localSubjects, localNotes, folderSubjects, folderNotes) {
  const subjectMap = new Map();
  for (const s of localSubjects) {
    subjectMap.set(s.id, s);
  }
  for (const s of folderSubjects) {
    subjectMap.set(s.id, s);
  }

  const noteMap = new Map();
  for (const n of localNotes) {
    noteMap.set(n.id, n);
  }
  for (const n of folderNotes) {
    const existing = noteMap.get(n.id);
    if (!existing || (n.updatedAt || 0) > (existing.updatedAt || 0)) {
      noteMap.set(n.id, n);
    }
  }

  return {
    subjects: Array.from(subjectMap.values()),
    notes: Array.from(noteMap.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
  };
}

export async function importFromLocalFolder(dirHandle) {
  const permitted = await verifyFolderPermission(dirHandle, true);
  if (!permitted) {
    throw new Error('Permission denied to read local folder');
  }
  try {
    let text;
    if (dirHandle?.isElectronFolder && isElectronFsAvailable()) {
      text = await window.zywriteDesktopFs.readFolderBackup();
      if (!text) {
        throw new Error('No zywrite-backup.json found in the selected folder.');
      }
    } else {
      let fileHandle;
      try {
        fileHandle = await dirHandle.getFileHandle('zywrite-backup.json');
      } catch {
        fileHandle = await dirHandle.getFileHandle('inknote-backup.json');
      }
      const file = await fileHandle.getFile();
      if (file.size > 25 * 1024 * 1024) {
        throw new Error('Backup file in folder is too large (max 25 MB).');
      }
      text = await file.text();
    }
    const parsed = JSON.parse(text);
    return sanitizeWorkspaceBackup(parsed);
  } catch (err) {
    throw new Error(err?.message || 'No zywrite-backup.json found in the selected folder.');
  }
}

export async function offloadBackupNotesMedia(cleanWorkspace) {
  const { notes } = await offloadInlineMediaInNotes(cleanWorkspace.notes);
  return { ...cleanWorkspace, notes };
}

export async function downloadBackupFile(subjects, notes) {
  const exportNotes = await hydrateNotesForExport(notes);
  const payload = JSON.stringify({
    version: 1,
    exportedAt: new Date().toISOString(),
    subjects,
    notes: exportNotes,
  });
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `zywrite-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadSingleNoteMarkdown(note, subjectName) {
  if (!note) return;
  const md = noteToReadableMarkdown(note, subjectName);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFileName(note.title || 'Zywrite-Note')}.md`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
