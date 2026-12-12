# Zywrite — Modern Human Notes Maker

> **Write Naturally. Learn Beautifully.**

Zywrite is an open-source, offline-first digital notebook designed for students, developers, researchers, and lifelong learners. Turn pasted text into authentic handwritten study notes with inline hand-drawn diagrams, subject-wise organization, and 100% offline local PC storage — deployable on Vercel with zero backend.

## Creator
- **Name:** S. Naga Tushar
- **GitHub:** [snagatushar/Zywrite-Modern_HumanWriting](https://github.com/snagatushar/Zywrite-Modern_HumanWriting)
- **LinkedIn:** [linkedin.com/in/nagatushar](https://www.linkedin.com/in/nagatushar)

> To display your personal photo on the **About Zywrite** page, place your portrait image at `public/creator.jpg` (it falls back cleanly to `public/creator.svg` if not present).

## Key Features
- **Subject-wise notebook organization**
- **12 bundled handwriting-style fonts** (loaded locally via `@fontsource` — works 100% offline)
- **Paste-friendly humanizer & inline drawing/diagram support**
- **Customizable paper backgrounds** (Ruled, Graph/Grid, Dotted, Blank Ivory)
- **Automatic local saving** (IndexedDB + optional native PC Folder Sync via File System Access API)
- **Offline access (PWA)**, PDF print export, and portable `.json` backups

## Technology
- React.js & JavaScript
- IndexedDB & File System Access API
- HTML5 Canvas
- Progressive Web App (PWA) via Vite

## Local Development
```bash
npm install
npm run dev
```

## Production Build & Vercel Deployment
```bash
npm run build
```
Deploy directly to Vercel (Framework Preset: **Vite**, Output Directory: `dist`). Security headers (`CSP`, `X-Frame-Options`, `nosniff`) are preconfigured in `vercel.json`.

## Downloadable Apps & Install Commands (All Operating Systems)
Zywrite runs on the web (Vercel + installable PWA) and as standalone offline apps via **Electron** (desktop) and **Capacitor** (Android). Automated multi-OS releases are configured in `.github/workflows/release-apps.yml` (`git tag v1.0.0 && git push origin v1.0.0`).

### Windows (PowerShell)
```powershell
git clone https://github.com/snagatushar/Zywrite-Modern_HumanWriting.git
cd Zywrite-Modern_HumanWriting
npm install
npm run dist:win
# Install or run portable app:
.\release\"Zywrite Setup 1.0.0.exe"
```

### macOS (Terminal — zsh/bash)
```bash
git clone https://github.com/snagatushar/Zywrite-Modern_HumanWriting.git
cd Zywrite-Modern_HumanWriting
npm install
npm run dist:mac
# If macOS flags an unsigned open-source app after dragging to /Applications:
xattr -cr /Applications/Zywrite.app
```

### Linux (Ubuntu / Debian / Fedora / Arch)
```bash
git clone https://github.com/snagatushar/Zywrite-Modern_HumanWriting.git
cd Zywrite-Modern_HumanWriting
npm install
npm run dist:linux
# Debian / Ubuntu:
sudo apt install ./release/*.deb
# Universal AppImage:
chmod +x release/*.AppImage && ./release/*.AppImage
```

### Android (.apk)
```bash
git clone https://github.com/snagatushar/Zywrite-Modern_HumanWriting.git
cd Zywrite-Modern_HumanWriting
npm install
npm run build:android
cd android && ./gradlew assembleDebug
adb install app/build/outputs/apk/debug/app-debug.apk
```

Run desktop preview directly on any OS:
```bash
npm run electron
```

## Keyboard Shortcuts (Windows, macOS & Linux)
| Action | Windows / Linux | macOS |
|---|---|---|
| Bold / Underline | `Ctrl + B` / `Ctrl + U` | `⌘ + B` / `⌘ + U` |
| Red Wavy Important Underline | `Ctrl + Shift + U` | `⌘ + ⇧ + U` |
| Highlight Text (Yellow) | `Ctrl + Shift + H` | `⌘ + ⇧ + H` |
| Paste Text or Image Anywhere | `Ctrl + V` | `⌘ + V` |
| Undo / Redo | `Ctrl + Z` / `Ctrl + Y` | `⌘ + Z` / `⌘ + ⇧ + Z` |
| Add Diagram / Image / Table | `Alt + D` / `Alt + I` / `Alt + T` | `⌥ + D` / `⌥ + I` / `⌥ + T` |
| New Note / Toggle Sidebar | `Alt + N` / `Alt + S` | `⌥ + N` / `⌥ + S` |
| Print / Export PDF | `Ctrl + P` | `⌘ + P` |
| Shortcuts Help | `Ctrl + /` or `?` | `⌘ + /` or `?` |

## License
MIT — see [LICENSE](LICENSE).
