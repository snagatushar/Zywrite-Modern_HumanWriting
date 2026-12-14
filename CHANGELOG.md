# Changelog

All notable changes to **Zywrite** are documented in this file.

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
