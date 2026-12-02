# Security Policy

## Privacy & Architecture
Zywrite is a **100% client-side, zero-backend** application:
- No user accounts, telemetry, analytics, or external API calls.
- All handwriting fonts are bundled locally (`@fontsource/*`) — no external font CDNs are contacted at runtime.
- All notes, subjects, and diagrams stay inside your browser's local **IndexedDB** or your chosen local PC folder (via the browser's File System Access API).
- Imported `.json` backups and uploaded diagram images are validated and sanitized before loading into state.
- Strict Content Security Policy (`CSP`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy: no-referrer` headers are configured in `vercel.json`.

## Reporting a Vulnerability
If you discover a security issue, please open a private security advisory on the repository instead of filing a public issue with exploit details.
