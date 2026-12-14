# Architecture Overview

Zywrite is built as a single React codebase compiled with Vite for three targets:

1. **Web / PWA (Vercel):** Static SPA + Service Worker (`vite-plugin-pwa`, `registerType: 'autoUpdate'`)
2. **Desktop App (Electron):** Loaded over custom `app://bundle` protocol with sandboxed preload IPC bridges
3. **Android App (Capacitor):** Loaded inside Capacitor WebView (`com.zywrite.notes`) with native print bridge

---

## 1. Data Model & Offline Storage

All persistent data stays locally on the user's device in **IndexedDB** (`inknote-human-notes-db`, version `2`, defined in `src/utils/mediaDb.js`):

| Object Store | Key | Purpose |
|---|---|---|
| `subjects` | `id` | Subject metadata (`name`, `color`, `icon`, `createdAt`) |
| `notes` | `id` (index: `subjectId`) | Note title, `style`, `blocks[]`, `createdAt`, `updatedAt` |
| `meta` | `key` | Active subject/note IDs, saved PC folder handle, `lastFolderExportAt` |
| `media` | `id` | Binary image `Blob`s referenced as `media:med-...` inside blocks |

### Media Offloading & Memory Efficiency
- Pasted/uploaded images are compressed cleanly via HTML5 Canvas (`src/utils/mediaStore.js`) and stored as binary `Blob`s in the `media` store rather than large inline base64 strings inside React state.
- `useMediaUrl` resolves active block images on demand into cached `blob:` ObjectURLs and `releaseInactiveMediaUrls` frees inactive note ObjectURLs when switching notes.
- `garbageCollectMediaIds` removes orphaned blobs whenever notes, subjects, or backups change.

---

## 2. Two-Layer Auto-Save & Browser ↔ Desktop Sync

```text
User Edit (TextBlock / Diagram / Image / Table / Sticky)
   ├── 180ms edit debounce (TextBlock) ──▶ App state + notesRef
   │                                           ├── 350ms ──▶ IndexedDB (saveWorkspace / saveSingleNote)
   │                                           └── 1.2s  ──▶ Local PC Folder (zywrite-backup.json + .json + .md)
   └── Immediate flush on: Ctrl/Cmd+S, note switch, visibilitychange(hidden), pagehide, beforeunload
```

### Cross-App Smart Sync
- When linking or reconnecting a folder (`handleLinkFolder` / `handleSyncFolderNow` in `src/App.jsx`), Zywrite checks for `zywrite-backup.json` (or legacy `inknote-backup.json`).
- If the local workspace only has untouched starter notes (`isUntouchedStarterWorkspace`), folder notes load directly.
- If both local storage and disk contain custom notes and disk `exportedAt` is newer than `lastFolderExportAt` (or when reconnecting browser folder permissions), `mergeWorkspaces` keeps the newer `updatedAt` version per note ID, bumps `syncToken` on all loaded text blocks (`stampLoadedNotes` so `TextBlock` re-hydrates its `contentEditable` DOM), saves to IndexedDB, and syncs back to disk.

---

## 3. Block Editor & Rich Text Security

Each note contains an ordered `blocks[]` array:
- `text` — `contentEditable` handwritten paragraph block with selection-preserving formatting (`Bold`, `Underline`, `Important` red wavy underline, 4 highlighters, per-block or inline font size, per-block handwriting font)
- `diagram` — HTML5 Canvas drawing card (pen, highlighter, eraser, line, arrow, rectangle, circle, diamond, text, optional background trace image)
- `image` — bare attachment with S/M/L/Full sizing, alignment, and text wrapping
- `table` — editable rows/columns styled for comparisons (e.g., Advantages vs. Disadvantages)
- `sticky` — colored callout/formula card

All rich HTML passes through `sanitizeRichHtml` (`src/utils/sanitizeHtml.js`) and `buildSafeDomFragment` (`DOMParser` allowlist with depth/node/length limits) before rendering or storing, preventing XSS and `CWE-400` / `CWE-407` resource issues.

---

## 4. Platform Bridges (Desktop & Android)

### Electron (`electron/main.cjs` & `electron/preload.cjs`)
- Renderer runs with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, and strict CSP (`connect-src 'self'`).
- **Local Folder IPC (`window.zywriteDesktopFs`):** Native folder picker + symlink/path-traversal-guarded read/write inside the user-chosen folder, persisted in `userData/zywrite-folder-config.json`.
- **PDF Export IPC (`zywrite:exportPdf`):** Uses `event.sender.printToPDF(...)` + native Save dialog across Paginated A4, Book Spread A4 Landscape, and Continuous Single-Page modes, verifying `%PDF-` magic bytes before saving.
- **Update Check IPC (`zywrite:checkForUpdates`):** Checks GitHub's latest release API from the main process (8s timeout, 256 KB body limit, verified repo URL prefix) so strict renderer CSP remains untouched.

### Android (`android/app/src/main/java/com/zywrite/notes/`)
- `MainActivity.java` registers `AndroidPdfPlugin.java` (`@CapacitorPlugin(name = "AndroidPdf")`), bridging directly to Android's native `PrintManager` + `webView.createPrintDocumentAdapter`.
