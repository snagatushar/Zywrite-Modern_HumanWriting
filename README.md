# Zywrite — Modern Human Notes Maker

> **Write Naturally. Learn Beautifully.**

Zywrite is an open-source, offline-first digital notebook designed for students, developers, researchers, and lifelong learners. Turn typed or pasted text into authentic handwritten study notes with inline hand-drawn diagrams, comparison tables, images, sticky notes, subject-wise organization, and 100% offline local PC storage — with zero backend or user accounts required.

---

## Table of Contents
- [Key Features](#key-features)
- [Download & Install (All Platforms)](#download--install-all-platforms)
  - [1. Direct Downloads (v1.1.0)](#1-direct-downloads-v110)
  - [2. Step-by-Step Install Instructions by OS](#2-step-by-step-install-instructions-by-os)
  - [3. Browser Web App (PWA) — Zero-Installer Option](#3-browser-web-app-pwa--zero-installer-option)
- [Local PC Folder Sync — Setup & How It Works](#local-pc-folder-sync--setup--how-it-works)
- [How Updates Work](#how-updates-work)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Security & Privacy Architecture](#security--privacy-architecture)
- [Building From Source (Developers)](#building-from-source-developers)
- [Project Structure](#project-structure)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [Creator](#creator)
- [License](#license)

---

## Key Features

### Handwritten Writing Experience
- **12 Bundled Handwriting Fonts (100% Offline via `@fontsource`):**
  - *Caveat*, *Kalam*, *Patrick Hand*, *Indie Flower*, *Architects Daughter*, *Shadows Into Light*, *Gloria Hallelujah*, *Reenie Beanie*, *Nothing You Could Do*, *Covered By Your Grace*, *Dancing Script*, and *Homemade Apple*
- **7 Pen & Pencil Inks:** Royal Blue Pen, Dark Navy Ink, Black Gel Pen, HB Pencil, Teal Ink, Red Pen, and Violet Pen
- **Floating Format Dock:** Bold, italic, strikethrough, underline, **Important** red wavy underline, 5 highlighters, inline pen ink colors, bullet/numbered lists, Math & Science symbol picker, custom font sizing, and paste text cleaner
- **Slash Commands (`/`), Quiz Mode & In-Note Find:** Type `/` to insert blocks quickly, toggle **Quiz Mode** to blur answers/callouts for self-testing, and press `Ctrl+F` / `⌘+F` to search inside a note
- **Natural Handwriting Effect:** Optional subtle pen-line humanization (`humanize`) and smart formatting via Paste Wizard

### Structured & Visual Note Blocks
- **Inline Hand-Drawn Diagrams:** HTML5 Canvas sketchpad with freehand pen, eraser, lines, arrows, shapes, color palette, templates, and optional background image tracing
- **Direct Image Support:** Paste screenshots or images anywhere in a note (`Ctrl+V` / `⌘+V`) or add image blocks directly (stored efficiently in IndexedDB binary storage to keep memory low)
- **Smart Tables & Visual Grid Picker:** Insert custom tables up to 8 columns via the `6×6` grid picker or paste Markdown/HTML/Excel/Sheets tables directly into notes
- **Checklists, Code Snippets & Callout Sticky Notes:** Interactive to-do checklists with progress, syntax-labeled code boxes, and callout presets (Tip, Warning, Formula, Definition, Exam Important)
- **Subject Sidebar & Tags:** Collapsible left sidebar with color-coded subjects, **All-Subjects / Current-Subject** search, `#tag` filtering, note pinning, duplication, and live word/read-time stats

### Paper Styles & PDF Export
- **4 Paper Backgrounds:** *Ruled Notebook* (with red margin), *Graph / Grid*, *Dotted Journal*, and *Warm Ivory Blank*
- **3 PDF Export Modes** (powered by Chromium `printToPDF` on Desktop, native Android `PrintManager` on Android, and CSS `@media print` in browsers):
  1. **Paginated PDF** — standard multi-page print layout with notebook lines preserved
  2. **Single-Page Full Sheet** — export a long note on one continuous page without mid-diagram breaks
  3. **Side-by-Side Book Spread** — two-page open notebook layout for landscape reading and printing

---

## Download & Install (All Platforms)

### 1. Direct Downloads (v1.1.0)
Download standalone offline builds from **[GitHub Releases](https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases/latest)**:

| Platform | Package | Notes |
|---|---|---|
| **Windows (10 / 11 x64)** | [Zywrite Setup 1.1.0.exe](https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases/download/v1.1.0/Zywrite.Setup.1.1.0.exe) | Full desktop installer (Start Menu + Desktop shortcut) |
| **Windows Portable (x64)** | [Zywrite 1.1.0.exe](https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases/download/v1.1.0/Zywrite.1.1.0.exe) | Run directly from any folder or USB drive without installing |
| **macOS Apple Silicon (M1–M4)** | [Zywrite-1.1.0-arm64.dmg](https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases/download/v1.1.0/Zywrite-1.1.0-arm64.dmg) | Native Apple Silicon `.dmg` |
| **macOS Intel (x64)** | [Zywrite-1.1.0.dmg](https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases/download/v1.1.0/Zywrite-1.1.0.dmg) | Intel Mac `.dmg` |
| **Linux (Ubuntu / Debian)** | [zywrite_1.1.0_amd64.deb](https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases/download/v1.1.0/zywrite_1.1.0_amd64.deb) | Install via `apt` / Software Center |
| **Linux (Universal)** | [Zywrite-1.1.0.AppImage](https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases/download/v1.1.0/Zywrite-1.1.0.AppImage) | Works on Fedora, Arch, Mint, Pop!_OS, etc. |
| **Android (7.0+)** | [Zywrite-Android.apk](https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases/download/v1.1.0/Zywrite-Android.apk) | Standalone Android APK |

---

### 2. Step-by-Step Install Instructions by OS

#### Windows (10 / 11)
- **Installer (`.exe`):**
  1. Download `Zywrite Setup 1.1.0.exe` from Releases above (or via PowerShell below).
  2. Double-click the installer (if Windows SmartScreen shows an unknown publisher prompt because this is an unsigned open-source app, click **More info → Run anyway**).
  3. Launch **Zywrite** from your Start Menu or Desktop shortcut.
- **Portable (`.exe`):** Download `Zywrite 1.1.0.exe` and double-click it directly — no installation required.
- **PowerShell Install / Build Commands:**
  ```powershell
  # Option A: Download & run Windows installer directly
  Invoke-WebRequest -Uri "https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases/download/v1.1.0/Zywrite.Setup.1.1.0.exe" -OutFile "Zywrite-Setup-1.1.0.exe"
  .\Zywrite-Setup-1.1.0.exe

  # Option B: Clone & build installer from source
  git clone https://github.com/snagatushar/Zywrite-Modern_HumanWriting.git
  cd Zywrite-Modern_HumanWriting
  npm install
  npm run dist:win
  .\release\"Zywrite Setup 1.1.0.exe"
  ```

#### macOS (Apple Silicon & Intel)
1. Download `Zywrite-1.1.0-arm64.dmg` (M1–M4) or `Zywrite-1.1.0.dmg` (Intel).
2. Open the `.dmg` and drag **Zywrite** into your **Applications** folder.
3. **First-time launch (unsigned open-source app):** Right-click **Zywrite** in Applications → **Open**, or run once in Terminal:
   ```bash
   # Option A: Download, mount DMG (Apple Silicon example), and allow unsigned app
   curl -L -o Zywrite.dmg "https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases/download/v1.1.0/Zywrite-1.1.0-arm64.dmg"
   # (For Intel Mac, use Zywrite-1.1.0.dmg instead)
   open Zywrite.dmg
   # After dragging Zywrite.app into /Applications:
   xattr -cr /Applications/Zywrite.app
   open /Applications/Zywrite.app

   # Option B: Clone & build .dmg from source
   git clone https://github.com/snagatushar/Zywrite-Modern_HumanWriting.git
   cd Zywrite-Modern_HumanWriting
   npm install
   npm run dist:mac
   ```

#### Linux (Ubuntu / Debian / Fedora / Arch)
- **Debian / Ubuntu / Mint (`.deb`):**
  ```bash
  curl -L -o zywrite_1.1.0_amd64.deb "https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases/download/v1.1.0/zywrite_1.1.0_amd64.deb"
  sudo apt install ./zywrite_1.1.0_amd64.deb
  ```
- **Universal AppImage (Fedora / Arch / Any Distro):**
  ```bash
  curl -L -o Zywrite-1.1.0.AppImage "https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases/download/v1.1.0/Zywrite-1.1.0.AppImage"
  chmod +x Zywrite-1.1.0.AppImage
  ./Zywrite-1.1.0.AppImage
  ```
- **Build from source on Linux:**
  ```bash
  git clone https://github.com/snagatushar/Zywrite-Modern_HumanWriting.git
  cd Zywrite-Modern_HumanWriting
  npm install
  npm run dist:linux
  ```

#### Android (`.apk`)
1. Download `Zywrite-Android.apk` onto your phone and tap it to install (allow **Install unknown apps** if prompted), **or** download and install over USB with ADB:
   ```bash
   curl -L -o Zywrite-Android.apk "https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases/download/v1.1.0/Zywrite-Android.apk"
   adb install Zywrite-Android.apk
   ```

---

### 3. Browser Web App (PWA) — Zero-Installer Option
Zywrite also installs cleanly as an offline Progressive Web App directly from your browser:
- **Windows / Linux / Android (Chrome, Edge, Brave):** Open the live Zywrite site and click **Install** in the top toolbar (or the install icon in the browser address bar; on Android Chrome tap `⋮ → Install app`).
- **macOS Safari:** Choose **File → Add to Dock…**
- **iPhone / iPad Safari:** Tap the **Share** button → **Add to Home Screen**.

---

## Local PC Folder Sync — Setup & How It Works

Want your notes stored as real `.json` and readable `.md` files inside a folder on your hard drive (such as `Documents/ZywriteNotes`), or want to share notes between the browser app and desktop app?

### How to Link or Open a Folder
1. Click **PC Storage** in the top toolbar (or the storage button at the bottom of the left **Subjects** sidebar).
2. Under **2. Sync / Open a Real Folder on Your PC**, click **Choose / Open Local PC Folder**.
3. Choose either:
   - An **empty/new folder** (e.g., `Documents/ZywriteNotes`) — Zywrite writes all your current notes into that folder and keeps syncing changes.
   - An **existing Zywrite folder** (for example, one you previously synced from the browser before installing the desktop app) — Zywrite automatically detects `zywrite-backup.json` (or `inknote-backup.json`) and **loads your saved notes** (replacing untouched starter notes, or merging if you also created notes in the new install) instead of overwriting them.

### Two-Layer Auto-Save & Smart Sync
1. **Instant Vault (`~350ms`):** Every edit saves automatically to local **IndexedDB** (pasted/uploaded images are stored as compact binary Blobs) and flushes immediately on note switch, `Ctrl+S` / `⌘+S`, tab hide, or window close.
2. **Disk Folder Sync (`~1.2s` idle):** Changes sync automatically to your linked PC folder. When switching between Browser and Desktop App, **Smart Sync** compares backup timestamps (`exportedAt` / per-note `updatedAt`), loads or merges newer disk notes first, and updates the editor without overwriting newer edits.

### Files Written Inside Your Folder
```text
YourLinkedFolder/
├── zywrite-backup.json           # Full workspace archive (subjects, notes, diagrams, images)
└── ⚡ Physics/
    ├── Projectile Motion_a1b2c3.json   # Full editable note JSON
    └── Projectile Motion_a1b2c3.md     # Clean Markdown copy readable in any editor
```

You can also click **Export JSON Backup** / **Import JSON Backup** inside **PC Storage** anytime to move notes manually between devices (for example, PC ↔ Android).

---

## How Updates Work

- **Browser / Installed Web App (PWA):** Updates automatically via `VitePWA` (`registerType: 'autoUpdate'`). When a new web version is downloaded in the background, an in-app banner prompts you to click **Refresh Now** while keeping all IndexedDB notes intact.
- **Standalone Desktop App:**
  - Automatically checks GitHub Releases from the Electron main process ~2.5 seconds after launch (staying silent when offline and respecting strict `connect-src 'self'` CSP).
  - You can also check manually anytime under **Install Guide → Check for Updates**.
  - When a newer version is released, a top banner displays a **Download** button. Running the new Windows installer (`.exe`) or `.deb` upgrades your app in place **without uninstalling** and keeps your notes and linked folder settings safe.

---

## Keyboard Shortcuts

| Action | Windows / Linux | macOS |
|---|---|---|
| Bold / Underline | `Ctrl + B` / `Ctrl + U` | `⌘ + B` / `⌘ + U` |
| Red Wavy Important Underline | `Ctrl + Shift + U` | `⌘ + ⇧ + U` |
| Highlight Text (Yellow) | `Ctrl + Shift + H` | `⌘ + ⇧ + H` |
| Paste Text or Image Anywhere | `Ctrl + V` | `⌘ + V` |
| Undo / Redo | `Ctrl + Z` / `Ctrl + Y` | `⌘ + Z` / `⌘ + ⇧ + Z` |
| Add Diagram / Image / Table | `Alt + D` / `Alt + I` / `Alt + T` | `⌥ + D` / `⌥ + I` / `⌥ + T` |
| New Note / Toggle Sidebar | `Alt + N` / `Alt + S` | `⌥ + N` / `⌥ + S` |
| Save & Sync Folder Now | `Ctrl + S` | `⌘ + S` |
| Print / Export PDF | `Ctrl + P` | `⌘ + P` |
| Shortcuts Help | `Ctrl + /` or `?` | `⌘ + /` or `?` |

---

## Security & Privacy Architecture

Zywrite is designed as a transparent, privacy-first open-source application:
- **Zero Telemetry & Zero Cloud Backend:** Notes, images, and diagrams never leave your device unless you manually export them.
- **Strict Content Security Policy (CSP):** Both [vercel.json](vercel.json) and [electron/main.cjs](electron/main.cjs) enforce `default-src 'self'`, `script-src 'self'`, `connect-src 'self'`, and `object-src 'none'`.
- **Hardened Electron Desktop Runtime:** Uses `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, sender-frame validation (`app://bundle`), HTTPS-only external link filtering, and path-traversal protection for local PC folder reads/writes.
- **Safe Client Storage & Sanitization:** Uses Web Crypto (`crypto.getRandomValues`) for IDs, HTML/SVG sanitization for rich text, and bounded JSON backup validation (25 MB limit).

---

## Building From Source (Developers)

**Prerequisites:** Node.js 20+ (22 recommended) and `npm`. For Android builds: JDK 21 and Android SDK.

```bash
git clone https://github.com/snagatushar/Zywrite-Modern_HumanWriting.git
cd Zywrite-Modern_HumanWriting
npm install
```

| Task | Command |
|---|---|
| Run Web Dev Server | `npm run dev` |
| Build Web / Vercel Bundle (`dist/`) | `npm run build` |
| Run Desktop Electron App Locally | `npm run electron` |
| Build Desktop Bundle Only | `npm run build:native` |
| Package Windows Installer + Portable | `npm run dist:win` |
| Package macOS `.dmg` + `.zip` | `npm run dist:mac` |
| Package Linux `.deb` + `.AppImage` | `npm run dist:linux` |
| Sync & Build Android Debug APK | `npm run build:android` then `cd android && ./gradlew assembleDebug` |

Automated multi-OS builds and GitHub Release publishing are configured in [.github/workflows/release-apps.yml](.github/workflows/release-apps.yml) when a `v*` tag is pushed.

---

## Project Structure

```text
├── electron/               # Electron main process, sandboxed preload, local FS, PDF & update IPC
├── public/                 # App icon & creator portrait (S.NagaTushar.png / creator.svg)
├── src/
│   ├── components/         # Editor blocks (Text, Diagram, Image, Table, Sticky), Toolbar, Modals, About & Install Guide
│   ├── constants/          # 12 handwriting fonts, 7 inks, 4 paper styles, starter notebook
│   └── utils/              # IndexedDB workspace, media Blob offloading, local folder sync/merge, HTML sanitization
├── android/                # Capacitor Android project + native AndroidPdfPlugin
├── docs/                   # Architecture & customization developer guides
├── CHANGELOG.md            # Version history & notable updates
├── CODE_OF_CONDUCT.md      # Community standards (Contributor Covenant)
├── CONTRIBUTING.md         # Open-source contribution workflow & build checks
├── SECURITY.md             # Security architecture & vulnerability reporting policy
└── .github/                # Multi-OS release workflows, Issue templates & PR template
```

---

## Documentation

| Document | Description |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | IndexedDB schema, two-layer save/sync flow, block formats, Electron IPC & Android bridges |
| [docs/CUSTOMIZATION.md](docs/CUSTOMIZATION.md) | Adding offline `@fontsource` fonts, pen inks, paper SVGs, and self-hosting builds |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Fork/PR workflow, security guidelines, and verification commands |
| [SECURITY.md](SECURITY.md) | Privacy model, strict CSP, desktop sandbox protections, and vulnerability reporting |
| [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Community guidelines (Contributor Covenant v2.1) |
| [CHANGELOG.md](CHANGELOG.md) | Release notes and feature/security summaries |

---

## Contributing

Contributions, bug reports, accessibility improvements, and feature suggestions from students and developers are warmly welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md) before opening a Pull Request.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Verify locally (`npm run build` and `npm run build:native`)
4. Open a Pull Request into `main` describing what you changed and why

---

## Creator

- **S. Naga Tushar**
- **GitHub:** [snagatushar/Zywrite-Modern_HumanWriting](https://github.com/snagatushar/Zywrite-Modern_HumanWriting)
- **LinkedIn:** [linkedin.com/in/nagatushar](https://www.linkedin.com/in/nagatushar)

> Portrait asset is located at `public/S.NagaTushar.png` (with `public/creator.svg` fallback).

---

## License

This project is open source under the **MIT License** — see [LICENSE](LICENSE).
