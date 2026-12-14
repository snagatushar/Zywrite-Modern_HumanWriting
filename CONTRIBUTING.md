# Contributing to Zywrite

Thank you for helping improve **Zywrite — Modern Human Notes Maker**! Contributions from students, developers, designers, and accessibility advocates are always welcome.

## Ways to Contribute
- **Report bugs:** Include your OS, browser or app version (`v1.0.0`), and steps to reproduce.
- **Suggest improvements:** Share UI, handwriting, PDF export, diagram, or mobile usability ideas.
- **Submit code or docs:** Fork the repository, create a focused branch, test your changes, and open a Pull Request.

## Development Setup

```bash
git clone https://github.com/snagatushar/Zywrite-Modern_HumanWriting.git
cd Zywrite-Modern_HumanWriting
npm install
npm run dev
```

To preview the Desktop Electron app locally:

```bash
npm run electron
```

## Code & Security Guidelines
- Keep Zywrite **100% offline-first** — do not add third-party CDNs, analytics, telemetry, or external backend dependencies.
- Respect the strict `Content-Security-Policy` (`connect-src 'self'`, `script-src 'self'`) in [vercel.json](vercel.json) and [electron/main.cjs](electron/main.cjs).
- Never use `Math.random()` for IDs (use [src/utils/id.js](src/utils/id.js)), avoid `dangerouslySetInnerHTML`, and route rich HTML through [src/utils/sanitizeHtml.js](src/utils/sanitizeHtml.js).
- Handle all Promises properly (`await`, `.catch()`, or explicit `void`).

## Verification Before Opening a Pull Request

Run these checks locally before submitting your PR:

```bash
node --check electron/main.cjs
node --check electron/preload.cjs
npm run build
npm run build:native
```

## Pull Request Process
1. Direct pushes to `main` are restricted to repository administrators; please open a **Pull Request** from your fork or feature branch targeting `main`.
2. Describe what changed, why it helps, and attach screenshots for UI updates (desktop and mobile).
3. Ensure automated GitHub checks pass cleanly before merge.

## License
By contributing, you agree that your contributions will be licensed under the **MIT License** ([LICENSE](LICENSE)).
