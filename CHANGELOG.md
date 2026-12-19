# Changelog

All notable changes to **Zywrite** are documented in this file.

## [1.1.0] — Tables, Study Blocks, Security & Low-Memory Release

### Added
- **Smart Table Paste & Visual Grid Picker:** Copy-paste HTML, Markdown pipe, and Excel/Sheets tab-separated tables cleanly into notes or directly into `TableBlock` cells; added `6×6` Table Grid Picker, quick presets, Row ↑/↓, `+ Col` (up to 8 columns), Header & Align toggles, and 1-click Markdown copy.
- **Checklists, Code Boxes & Callout Presets:** Added `ChecklistBlock` with progress pill and `CodeBlock` with language selector + Copy, plus Tip / Warning / Formula / Definition / Exam Important callout presets on `StickyBlock` and full Book PDF + Markdown export support.
- **Rich Formatting & Productivity Tools:** Added Italic (`Ctrl/Cmd+I`), Strikethrough, Inline Pen Ink Colors, Bullet/Numbered lists, Math & Science Symbol picker (`∑ π ∞ ≈`), `/` Slash Commands menu, **Quiz Mode** blur revision, **In-Note Find** (`Ctrl/Cmd+F`), and single-note `.md` export.
- **Global Search, Tags, Pinning & Mobile Polish:** Added All-Subjects search toggle, `#tag` filtering, note pinning, note duplication, live word/read-time/block stats, and unclipped mobile popovers (`<= 768px`).

### Security & Memory Optimizations
- **Electron & Path Hardening:** Added Windows case-insensitive path traversal checks, strict `URL.origin` sender/navigation checks, Windows reserved filename guards, CWE-400 write batch limits, symlink protection for folder config, URI decode error handling, and strict CSP/nosniff/referrer response headers.
- **Prototype Pollution & Sanitizer Guards:** Blocked prototype-key IDs in backup sanitation, moved dynamic maps (`blockActionsRef`, `canvasImages`, `inputRefs`) to `Map`, tightened font-family regex quotes, and wrapped `atob()` with bounds & error handling.
- **Low-Memory Engineering:** Implemented incremental PC folder sync (`dirtyFolderNoteIdsRef`) with compact JSON serialization, 25-step / 3.5M-char capped undo history, idle Sidebar filtering bypass (`!isOpen`), `React.memo` isolation, lazy-loaded sub-pages (`AboutPage`, `InstallGuidePage`), zero-allocation word counting, immediate deleted-media GC, CSS `content-visibility: auto`, and Electron V8 heap/cache limits.

## [1.0.0] — Initial Open-Source Release

### Added
- Subject-wise offline notebook organization with collapsible sidebar and instant search.
- Rich handwritten editor with **12 bundled offline `@fontsource` fonts**, **7 ink colors**, custom font sizing, and optional pen humanization.
- Floating formatting dock: bold, underline, red wavy *Important* underline, 4 highlighter colors, inline font override, and paste cleaner.
- Inline **HTML5 Canvas diagrams**, direct **image paste/upload** with IndexedDB binary Blob storage, **comparison tables**, and **sticky notes**.
- **4 SVG paper backgrounds** (*Ruled*, *Graph / Grid*, *Dotted*, *Warm Ivory Blank*) preserved in PDF exports.
- **3 PDF export modes**: Paginated A4, Book Spread (side-by-side 2-page landscape), and Single-Page continuous PDF — powered by Chromium `printToPDF` on Desktop and native `PrintManager` (`AndroidPdfPlugin`) on Android.
- **Local PC Folder Sync** for Chromium browsers (File System Access API) and Electron Desktop App (`window.zywriteDesktopFs`), with `Smart Sync` timestamp-based merging across Browser ↔ Desktop.
- Fast two-layer auto-save (`~350ms` IndexedDB, `~1.2s` PC folder), `Ctrl/Cmd + S` shortcut, and automatic flush on tab hide / window close.
- In-app update notifications for Desktop Releases and Web PWA service-worker updates.
- Dedicated **About** page, **Install Guide** (Windows, macOS, Linux, Android, Web PWA), and **Keyboard Shortcuts** modal.

### Security & Quality
- Strict CSP (`default-src 'self'`, `script-src 'self'`, `connect-src 'self'`) in Vercel and Electron.
- Electron hardened with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, symlink/path-traversal protection, and host-allowlisted external URLs.
- DOMParser-based HTML/SVG sanitization, Web Crypto IDs, bounded JSON backup validation, and `CWE-400`/`CWE-407` resource caps.
- Responsive mobile browser layout across narrow viewports (`100dvh`, single-row scrollable bottom format dock, unclipped mobile dropdowns).
