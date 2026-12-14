# Customization & Self-Hosting Guide

Zywrite is open source (MIT License) so anyone can fork, customize, theme, or self-host their own digital notebook build.

---

## 1. Adding a New Handwriting Font (100% Offline)

Zywrite bundles fonts locally via `@fontsource` so notes render reliably offline and in PDFs.

1. Install a `@fontsource` font package:
   ```bash
   npm install @fontsource/caveat-brush
   ```
2. Import the weights you want in `src/main.jsx` (alongside the existing `@fontsource/*` imports).
3. Register the font entry inside `HANDWRITING_FONTS` in `src/constants/styles.js`:
   ```js
   {
     id: 'caveat-brush',
     name: 'Caveat Brush (Bold Marker)',
     family: "'Caveat Brush', cursive",
     sizeScale: 1.05,
     lineHeight: 32,
     sample: 'Bold study headings...',
     tag: 'Brush Marker',
   }
   ```
4. If the font should be selectable inside rich-text spans, verify `SAFE_FONT_RE` in `src/utils/sanitizeHtml.js` allows its family name (`[a-zA-Z0-9 -]`).

---

## 2. Customizing Pen Inks, Highlighters & Paper Styles

All writing styles are centralized in `src/constants/styles.js` and rendered by `src/components/PaperSvgBackdrop.jsx` + `src/index.css`:

- **Pen Inks:** Edit `INK_COLORS` in `src/constants/styles.js`.
- **Highlighter Colors:** Edit `HIGHLIGHT_COLORS` in `src/constants/styles.js`.
- **Paper Backgrounds:** Add or customize SVG pattern definitions in `src/components/PaperSvgBackdrop.jsx` and `PAPER_STYLES` in `src/constants/styles.js` so your custom lines/grids also appear in PDF exports.
- **Starter Notebook:** Customize default starter subjects and example note in `src/constants/starterData.js`.

---

## 3. Customizing the About & Creator Section

- Update creator details and links inside `src/components/AboutPage.jsx`.
- Replace `public/S.NagaTushar.png` (or `public/creator.svg`) with your own portrait asset.

---

## 4. Self-Hosting & Building Your Own Installers

- **Vercel / Static Hosting:** Run `npm run build` and deploy `dist/`. Keep security headers from `vercel.json` enabled.
- **GitHub Actions Releases:** Fork the repo, update repository links in `src/components/InstallGuidePage.jsx` and `electron/main.cjs`, then push a tag (`git tag v1.0.0 && git push origin v1.0.0`) to trigger `.github/workflows/release-apps.yml` for Windows, macOS, Linux, and Android builds.
