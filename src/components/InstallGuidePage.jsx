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
  FolderOpen,
  FolderSync,
  ShieldCheck,
  FileText,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { detectClientOs, OS_SHORTCUT_TABS } from './ShortcutsModal';

const APP_VERSION = '1.0.0';
const REPO_URL = 'https://github.com/snagatushar/Zywrite-Modern_HumanWriting.git';
const RELEASES_LATEST_URL =
  'https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases/latest';
const RELEASE_DL_BASE =
  `https://github.com/snagatushar/Zywrite-Modern_HumanWriting/releases/download/v${APP_VERSION}`;

const RELEASE_DOWNLOADS = [
  {
    id: 'win-setup',
    label: 'Windows Installer (.exe)',
    sub: 'Windows 10 / 11 (x64)',
    href: `${RELEASE_DL_BASE}/Zywrite.Setup.${APP_VERSION}.exe`,
    icon: Monitor,
  },
  {
    id: 'win-port',
    label: 'Windows Portable (.exe)',
    sub: 'Run without installing',
    href: `${RELEASE_DL_BASE}/Zywrite.${APP_VERSION}.exe`,
    icon: Monitor,
  },
  {
    id: 'mac-arm',
    label: 'macOS Apple Silicon (.dmg)',
    sub: 'M1 / M2 / M3 / M4 Macs',
    href: `${RELEASE_DL_BASE}/Zywrite-${APP_VERSION}-arm64.dmg`,
    icon: Monitor,
  },
  {
    id: 'mac-intel',
    label: 'macOS Intel (.dmg)',
    sub: 'Intel x64 Macs',
    href: `${RELEASE_DL_BASE}/Zywrite-${APP_VERSION}.dmg`,
    icon: Monitor,
  },
  {
    id: 'linux-deb',
    label: 'Linux Debian / Ubuntu (.deb)',
    sub: 'APT / Ubuntu / Pop!_OS / Mint',
    href: `${RELEASE_DL_BASE}/zywrite_${APP_VERSION}_amd64.deb`,
    icon: Monitor,
  },
  {
    id: 'linux-appimage',
    label: 'Linux AppImage',
    sub: 'Universal (Fedora / Arch / Any)',
    href: `${RELEASE_DL_BASE}/Zywrite-${APP_VERSION}.AppImage`,
    icon: Monitor,
  },
  {
    id: 'android-apk',
    label: 'Android App (.apk)',
    sub: 'Android 7.0+ phones & tablets',
    href: `${RELEASE_DL_BASE}/Zywrite-Android.apk`,
    icon: Smartphone,
  },
];

const INSTALL_GUIDES = {
  windows: {
    label: 'Windows (10 / 11)',
    steps: [
      'Browser App (Fastest): Open Zywrite in Chrome or Microsoft Edge and click Install in the top toolbar (or the ⊕ icon in the address bar).',
      `Desktop Installer: Download Zywrite Setup ${APP_VERSION}.exe above, run the installer, and launch Zywrite from your Start Menu or Desktop.`,
      `Portable Option: Download Zywrite ${APP_VERSION}.exe to run directly from any folder or USB drive with zero installation.`,
    ],
    commands: [
      {
        title: 'Build from Source on Windows (PowerShell)',
        code: `git clone ${REPO_URL}\ncd Zywrite-Modern_HumanWriting\nnpm install\nnpm run dist:win`,
      },
      {
        title: 'Run Desktop App or Generated Installer',
        code: `npm run electron\n# Or launch built installer:\n.\\release\\"Zywrite Setup ${APP_VERSION}.exe"`,
      },
    ],
  },
  mac: {
    label: 'macOS (Apple Silicon & Intel)',
    steps: [
      'Desktop App: Download the .dmg for Apple Silicon (M1–M4) or Intel above, open it, and drag Zywrite into your Applications folder.',
      'First-Time Open (Unsigned App Notice): Because Zywrite is community open-source without a paid Apple Developer certificate, right-click Zywrite in Applications → Open (or run the terminal command below once).',
      'Browser Web App: In Safari, choose File → Add to Dock…; in Chrome or Edge, click Install in the address bar.',
    ],
    commands: [
      {
        title: 'Allow Unsigned Open-Source App in Applications (If Prompted)',
        code: `xattr -cr /Applications/Zywrite.app\nopen /Applications/Zywrite.app`,
      },
      {
        title: 'Build from Source on macOS (Terminal)',
        code: `git clone ${REPO_URL}\ncd Zywrite-Modern_HumanWriting\nnpm install\nnpm run dist:mac`,
      },
    ],
  },
  linux: {
    label: 'Linux (Ubuntu / Debian / Fedora / Arch)',
    steps: [
      `Ubuntu / Debian: Download zywrite_${APP_VERSION}_amd64.deb and install it with your package manager or the apt command below.`,
      `Any Linux Distro: Download Zywrite-${APP_VERSION}.AppImage, make it executable (chmod +x), and double-click or run it directly.`,
      'Browser Web App: Open Zywrite in Chrome, Edge, or Brave and click Install in the toolbar or address bar.',
    ],
    commands: [
      {
        title: 'Install .deb or Run .AppImage',
        code: `# Debian / Ubuntu:\nsudo apt install ./zywrite_${APP_VERSION}_amd64.deb\n\n# Universal AppImage (any distro):\nchmod +x Zywrite-${APP_VERSION}.AppImage && ./Zywrite-${APP_VERSION}.AppImage`,
      },
      {
        title: 'Build from Source on Linux',
        code: `git clone ${REPO_URL}\ncd Zywrite-Modern_HumanWriting\nnpm install\nnpm run dist:linux`,
      },
    ],
  },
  android: {
    label: 'Android & iOS Mobile',
    steps: [
      'Android APK: Download Zywrite-Android.apk above, open it on your phone, and allow "Install unknown apps" if prompted.',
      'Android Browser (PWA): Open Zywrite in Chrome, tap ⋮ → Install app (or Add to Home screen) for instant offline access.',
      'iPhone / iPad: Open Zywrite in Safari, tap the Share button, and choose Add to Home Screen.',
    ],
    commands: [
      {
        title: 'Install APK via USB Debugging (ADB)',
        code: `adb install Zywrite-Android.apk`,
      },
      {
        title: 'Build Android APK from Source (Requires JDK 21 & Android SDK)',
        code: `git clone ${REPO_URL}\ncd Zywrite-Modern_HumanWriting\nnpm install\nnpm run build:android\ncd android && ./gradlew assembleDebug`,
      },
    ],
  },
};

export default function InstallGuidePage({
  onBack,
  onOpenSidebar,
  installPromptEvent,
  onInstallPwa,
  onOpenStorageModal,
  updateInfo,
  checkingUpdates,
  updateCheckStatus,
  onCheckForUpdates,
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
          <h1>Install Guide &amp; Local Storage Setup</h1>
          <p className="about-lead">
            Use <strong>Zywrite</strong> right in your browser or install it permanently as a
            standalone offline app. All your subjects, handwritten notes, diagrams, and images stay
            stored privately on your own device.
          </p>
          <div className="install-hero-actions">
            {installPromptEvent && (
              <button type="button" className="btn-primary" onClick={onInstallPwa}>
                <Laptop size={16} />
                <span>Install Zywrite on This Device Now</span>
              </button>
            )}
            {onCheckForUpdates && (
              <button
                type="button"
                className="btn-secondary"
                onClick={onCheckForUpdates}
                disabled={checkingUpdates}
              >
                <RefreshCw size={15} className={checkingUpdates ? 'spin-icon' : ''} />
                <span>{checkingUpdates ? 'Checking for Updates...' : 'Check for Updates'}</span>
              </button>
            )}
            {updateInfo?.kind === 'desktop' && (
              <a
                className="btn-primary"
                href={updateInfo.releaseUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Download size={15} />
                <span>Download Update v{updateInfo.latestVersion}</span>
              </a>
            )}
          </div>
          {updateCheckStatus && <p className="update-check-status">{updateCheckStatus}</p>}
        </section>

        {/* Download Installers */}
        {!isDesktopApp && (
          <section className="about-card download-apps-card">
            <div className="card-title-icon">
              <Download size={19} className="accent-icon" />
              <h3>Download Standalone Apps (v{APP_VERSION})</h3>
            </div>
            <p>
              Choose the installer for your operating system below, or view all builds and SHA-256
              checksums on{' '}
              <a href={RELEASES_LATEST_URL} target="_blank" rel="noopener noreferrer">
                GitHub Releases <ExternalLink size={12} style={{ verticalAlign: 'middle' }} />
              </a>
              .
            </p>
            <div className="download-os-grid">
              {RELEASE_DOWNLOADS.map((item) => {
                const Icon = item.icon;
                return (
                  <a
                    key={item.id}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="download-os-card"
                  >
                    <div className="dl-card-top">
                      <Icon size={16} />
                      <span>{item.label}</span>
                    </div>
                    <span className="dl-card-sub">{item.sub}</span>
                  </a>
                );
              })}
            </div>
          </section>
        )}

        {/* Per-OS Setup & Commands */}
        <section className="about-card">
          <div className="card-title-icon">
            <Terminal size={19} className="accent-icon" />
            <h3>Installation Steps &amp; Terminal Commands</h3>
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
                <span>How to Install — {installGuide.label}</span>
              </div>
              <ol className="install-steps-list">
                {installGuide.steps.map((step) => (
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
                        onClick={() => {
                          void handleCopyCommand(cmdKey, cmd.code);
                        }}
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

        {/* Local PC Folder Guide & How It Works */}
        <section className="about-card">
          <div className="card-title-icon">
            <FolderOpen size={19} className="accent-icon" />
            <h3>Local PC Folder Sync — Setup &amp; How It Works</h3>
          </div>
          <p>
            Want your notes saved directly as real files in a folder on your hard drive (such as{' '}
            <code>Documents/ZywriteNotes</code>)? Connect any local folder once — works offline in
            Chrome, Edge, Brave, and the installed Desktop app.
          </p>

          <div className="folder-guide-grid">
            <div className="install-steps-card">
              <div className="install-subhead">
                <FolderSync size={15} className="accent-icon" />
                <span>How to Add Your Local Folder</span>
              </div>
              <ol className="install-steps-list">
                <li>
                  Click <strong>PC Storage</strong> in the top toolbar (or the storage button at the
                  bottom of the left <strong>Subjects</strong> sidebar).
                </li>
                <li>
                  Under <strong>2. Sync / Open a Real Folder on Your PC</strong>, click{' '}
                  <strong>Choose / Open Local PC Folder</strong>.
                </li>
                <li>
                  Pick an existing Zywrite notes folder (e.g. from your browser session to fetch all
                  notes automatically) or create an empty folder like{' '}
                  <code>Documents/ZywriteNotes</code>.
                </li>
                <li>
                  Zywrite immediately writes all your existing subjects and notes into that folder
                  and keeps updating it automatically as you work.
                </li>
              </ol>
              {onOpenStorageModal && (
                <div style={{ marginTop: 12 }}>
                  <button
                    type="button"
                    className="btn-primary small"
                    onClick={onOpenStorageModal}
                  >
                    <FolderOpen size={14} />
                    <span>Open PC Storage &amp; Choose Folder</span>
                  </button>
                </div>
              )}
            </div>

            <div className="folder-how-col">
              <div className="folder-how-item">
                <div className="install-subhead">
                  <HardDrive size={15} className="ok-icon" />
                  <span>Two-Layer Local Auto-Save</span>
                </div>
                <p>
                  While writing, edits save within <code>350ms</code> to your fast local{' '}
                  <strong>IndexedDB</strong> vault (images are automatically compressed and stored as
                  compact Blobs), and flush immediately on note switch, <code>Ctrl/Cmd + S</code>,
                  or close. After <code>1.2s</code> of idle time, your linked PC folder updates
                  automatically.
                </p>
              </div>

              <div className="folder-how-item">
                <div className="install-subhead">
                  <FileText size={15} className="accent-icon" />
                  <span>What Gets Saved Inside Your Folder</span>
                </div>
                <ul className="folder-tree-list">
                  <li>
                    <code>zywrite-backup.json</code> — complete workspace archive for one-click
                    restore on any PC
                  </li>
                  <li>
                    <code>&lt;Subject&gt;/&lt;Note&gt;.json</code> — full editable note data,
                    diagrams, tables &amp; styles
                  </li>
                  <li>
                    <code>&lt;Subject&gt;/&lt;Note&gt;.md</code> — clean Markdown copy readable in
                    any text editor
                  </li>
                </ul>
              </div>

              <div className="folder-how-item">
                <div className="install-subhead">
                  <ShieldCheck size={15} className="ok-icon" />
                  <span>Reconnecting &amp; Switching PCs</span>
                </div>
                <p>
                  After restarting your browser, open <strong>PC Storage</strong> and click{' '}
                  <strong>Grant Access &amp; Sync Now</strong> to re-approve write access for that
                  session. On a new computer, link the folder and click{' '}
                  <strong>Load from Folder</strong> to restore all subjects and notes instantly.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="about-footer-banner">
          <HardDrive size={18} className="accent-icon" />
          <div>
            <strong>100% Private &amp; Offline:</strong> No cloud database, no login, and no
            tracking. Everything stays strictly on your own computer or mobile device.
          </div>
        </section>
      </div>
    </div>
  );
}
