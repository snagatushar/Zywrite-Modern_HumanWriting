import React, { useState } from 'react';
import {
  ArrowLeft,
  PanelLeft,
  Download,
  Monitor,
  Smartphone,
  Terminal,
  Copy,
  Check,
  Laptop,
  HardDrive,
} from 'lucide-react';
import { detectClientOs, OS_SHORTCUT_TABS } from './ShortcutsModal';

const REPO_URL = 'https://github.com/snagatushar/Zywrite-Modern_HumanWriting.git';
const RELEASES_URL = 'https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases';

const INSTALL_GUIDES = {
  windows: {
    label: 'Windows (10 / 11)',
    browserSteps: [
      'Open Zywrite in Chrome or Microsoft Edge.',
      'Click the Install button in the top toolbar (or the ⊕ icon in the address bar).',
      'Or download Zywrite Setup 1.0.0.exe (or portable Zywrite 1.0.0.exe) from GitHub Releases.',
    ],
    commands: [
      {
        title: 'Build & Package Windows Installer (.exe) via PowerShell',
        code: `git clone ${REPO_URL}\ncd Zywrite-Modern_HumanWriting\nnpm install\nnpm run dist:win`,
      },
      {
        title: 'Run Desktop App Directly or Launch Built Installer',
        code: `npm run electron\n# Or run generated installer:\n.\\release\\"Zywrite Setup 1.0.0.exe"`,
      },
    ],
  },
  mac: {
    label: 'macOS (Apple Silicon & Intel)',
    browserSteps: [
      'In Chrome/Edge: click Install in the toolbar. In Safari: File → Add to Dock…',
      'Or download Zywrite .dmg from GitHub Releases and drag Zywrite to Applications.',
      'If macOS blocks an unsigned open-source build on first launch, run the xattr command below or allow it under System Settings → Privacy & Security → Open Anyway.',
    ],
    commands: [
      {
        title: 'Build & Package macOS (.dmg) via Terminal (zsh)',
        code: `git clone ${REPO_URL}\ncd Zywrite-Modern_HumanWriting\nnpm install\nnpm run dist:mac`,
      },
      {
        title: 'Allow Opening Unsigned App in Applications (if prompted)',
        code: `xattr -cr /Applications/Zywrite.app\nopen /Applications/Zywrite.app`,
      },
    ],
  },
  linux: {
    label: 'Linux (Ubuntu / Debian / Fedora / Arch)',
    browserSteps: [
      'In Chrome/Edge/Brave: click Install in the toolbar (or Menu → Save and Share → Install).',
      'Or download .AppImage or .deb directly from GitHub Releases.',
    ],
    commands: [
      {
        title: 'Build Linux Packages (.AppImage & .deb)',
        code: `git clone ${REPO_URL}\ncd Zywrite-Modern_HumanWriting\nnpm install\nnpm run dist:linux`,
      },
      {
        title: 'Install .deb (Debian/Ubuntu) or Run .AppImage (Any Distro)',
        code: `# Debian / Ubuntu:\nsudo apt install ./release/*.deb\n\n# Universal AppImage:\nchmod +x release/*.AppImage && ./release/*.AppImage`,
      },
    ],
  },
  android: {
    label: 'Android / iOS Mobile',
    browserSteps: [
      'Android Chrome: tap ⋮ menu → Install app / Add to Home screen, or install Zywrite-Android.apk from Releases.',
      'iPhone / iPad Safari: tap Share button → Add to Home Screen for full offline app mode.',
    ],
    commands: [
      {
        title: 'Build Android APK (Requires JDK 21 + Android SDK)',
        code: `git clone ${REPO_URL}\ncd Zywrite-Modern_HumanWriting\nnpm install\nnpm run build:android\ncd android && ./gradlew assembleDebug`,
      },
      {
        title: 'Install Built APK via ADB USB Debugging',
        code: `adb install android/app/build/outputs/apk/debug/app-debug.apk`,
      },
    ],
  },
};

export default function InstallGuidePage({
  onBack,
  onOpenSidebar,
  installPromptEvent,
  onInstallPwa,
}) {
  const [osTab, setOsTab] = useState(detectClientOs);
  const [copiedId, setCopiedId] = useState(null);
  const isDesktopApp =
    typeof window !== 'undefined' && Boolean(window.zywritePlatform?.isDesktop);

  const installGuide = INSTALL_GUIDES[osTab] || INSTALL_GUIDES.windows;

  const handleCopyCommand = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
  };

  return (
    <div className="about-page-wrap">
      <div className="about-container">
        <div className="about-top-nav">
          <button type="button" className="about-back-btn" onClick={onOpenSidebar}>
            <PanelLeft size={16} />
            <span>Subjects</span>
          </button>
          <button type="button" className="about-back-btn" onClick={onBack}>
            <ArrowLeft size={16} />
            <span>Back to Notebook</span>
          </button>
        </div>

        <section className="about-hero">
          <div className="about-badge">Windows · macOS · Linux · Android · Web PWA</div>
          <h1>Install Guide &amp; App Downloads</h1>
          <p className="about-lead">
            Run <strong>Zywrite</strong> right in your browser or install it permanently on your
            PC, Mac, Linux machine, or phone for fast offline access with local storage.
          </p>
          {installPromptEvent && (
            <div style={{ marginTop: 14 }}>
              <button type="button" className="btn-primary" onClick={onInstallPwa}>
                <Laptop size={16} />
                <span>Install Zywrite on This Device Now</span>
              </button>
            </div>
          )}
        </section>

        {!isDesktopApp && (
          <section className="about-card download-apps-card">
            <div className="card-title-icon">
              <Download size={19} className="accent-icon" />
              <h3>Download Standalone App Installers</h3>
            </div>
            <p>
              Prefer a native installer without opening a browser tab? Download the package for
              your operating system from{' '}
              <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer">
                GitHub Releases
              </a>
              . <em>(If Releases is currently empty, push the first <code>v1.0.0</code> release
              tag so GitHub Actions publishes the Windows, macOS, Linux, and Android files, or
              install directly via the 1-Click Browser button / terminal commands below.)</em>
            </p>
            <div className="download-os-grid">
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="download-os-btn"
              >
                <Monitor size={16} />
                <span>Windows (.exe)</span>
              </a>
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="download-os-btn"
              >
                <Monitor size={16} />
                <span>macOS (.dmg)</span>
              </a>
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="download-os-btn"
              >
                <Monitor size={16} />
                <span>Linux (.AppImage / .deb)</span>
              </a>
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="download-os-btn"
              >
                <Smartphone size={16} />
                <span>Android (.apk)</span>
              </a>
            </div>
          </section>
        )}

        <section className="about-card">
          <div className="card-title-icon">
            <Terminal size={19} className="accent-icon" />
            <h3>Step-by-Step Setup &amp; Terminal Commands</h3>
          </div>

          <div className="os-tabs-row install-os-tabs" role="tablist" aria-label="Select OS">
            {OS_SHORTCUT_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={osTab === tab.id}
                className={`os-tab-btn ${osTab === tab.id ? 'active' : ''}`}
                onClick={() => setOsTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="install-guide-box">
            <div className="install-steps-card">
              <div className="install-subhead">
                <Laptop size={15} className="accent-icon" />
                <span>Quick Install — {installGuide.label}</span>
              </div>
              <ol className="install-steps-list">
                {installGuide.browserSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>

            <div className="install-commands-col">
              {installGuide.commands.map((cmd, idx) => {
                const cmdKey = `${osTab}-${idx}`;
                const isCopied = copiedId === cmdKey;
                return (
                  <div key={cmdKey} className="cmd-block">
                    <div className="cmd-head">
                      <span className="cmd-title">
                        <Terminal size={13} />
                        <span>{cmd.title}</span>
                      </span>
                      <button
                        type="button"
                        className="cmd-copy-btn"
                        onClick={() => handleCopyCommand(cmdKey, cmd.code)}
                      >
                        {isCopied ? <Check size={13} /> : <Copy size={13} />}
                        <span>{isCopied ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <pre className="cmd-pre">
                      <code>{cmd.code}</code>
                    </pre>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="about-footer-banner">
          <HardDrive size={18} className="accent-icon" />
          <div>
            <strong>100% Local Offline Storage:</strong> Whether you use the website PWA or the
            installed desktop/mobile app, all notes, images, and diagrams remain stored privately on
            your own device.
          </div>
        </section>
      </div>
    </div>
  );
}
