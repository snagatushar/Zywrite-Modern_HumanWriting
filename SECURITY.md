# Security Policy

## Privacy & Security Architecture

Zywrite is an open-source, **offline-first, zero-backend** application across Web (PWA), Desktop (Electron), and Android (Capacitor):

### Web / Browser (Vercel + PWA)
- No user accounts, telemetry, analytics, or external API calls.
- All 12 handwriting fonts are bundled locally (`@fontsource/*`) — zero external font CDN requests.
- Notes, subjects, diagrams, and images stay locally in browser **IndexedDB** or your user-authorized local PC folder (via File System Access API).
- Strict `Content-Security-Policy` (`default-src 'self'`, `script-src 'self'`, `connect-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy: no-referrer` headers are configured in [vercel.json](vercel.json).
- Rich-text HTML/SVG input, imported `.json` backups (25 MB limit + resource budgets), and pasted/uploaded images are validated and sanitized against XSS, prototype pollution, and `CWE-400`/`CWE-407` issues.
- IDs are generated via Web Crypto (`crypto.getRandomValues`), never `Math.random()`.

### Desktop App (Electron)
- Runs with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, and strict `connect-src 'self'` CSP on the custom `app://bundle` protocol.
- IPC handlers verify trusted sender frame origins before executing any filesystem, PDF export, or update-check action.
- Local folder reads and writes enforce path-normalization and symlink checks (`fs.realpathSync` + `lstatSync`) scoped exclusively inside the user-selected folder.
- External links opened via `shell.openExternal` are restricted to `https://` URLs on allowlisted project hosts (`github.com` / `linkedin.com`).
- Desktop update checks run exclusively from the Electron main process with an 8-second timeout, 256 KB payload cap, and verified repository release URLs.

### Android App (Capacitor)
- Built with `android:allowBackup="false"`, `android:usesCleartextTraffic="false"`, and `allowMixedContent: false`.
- Native PDF printing (`AndroidPdfPlugin.java`) uses Capacitor's `@CapacitorPlugin` bridge without `addJavascriptInterface`.

## Reporting a Vulnerability

If you discover a security issue, please report it privately via **GitHub Security Advisories** on [snagatushar/Zywrite-Modern_HumanWriting](https://github.com/snagatushar/Zywrite-Modern_HumanWriting/security/advisories) rather than opening a public issue with exploit details.
