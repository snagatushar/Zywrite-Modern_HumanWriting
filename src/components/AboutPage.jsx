import React, { useState } from 'react';
import {
  ArrowLeft,
  PanelLeft,
  BookOpen,
  PenTool,
  ShieldCheck,
  Code2,
  Heart,
  Github,
  Linkedin,
  HardDrive,
  WifiOff,
  FileDown,
  Sparkles,
  Layers,
  Keyboard,
  Table2,
  CheckSquare,
  Search,
  EyeOff,
  Sigma,
  Smartphone,
} from 'lucide-react';
import {
  detectClientOs,
  getShortcutGroupsForOs,
  OS_SHORTCUT_TABS,
} from './ShortcutsModal';

const KEY_FEATURES = [
  { icon: BookOpen, text: 'Subject-wise notes, pinning, tags & global cross-subject search' },
  { icon: Sparkles, text: 'Smart paste cleaner, slash commands (/), & HTML/Markdown table paste' },
  { icon: PenTool, text: '12 bundled offline handwriting fonts, 7 inks & inline word coloring' },
  { icon: Table2, text: 'Grid Table Builder (up to 8 cols), templates & Markdown table copy' },
  { icon: CheckSquare, text: 'Interactive Study Checklists, Syntax Code Boxes & Callout Stickies' },
  { icon: Layers, text: 'Inline hand-drawn Canvas diagrams & direct image attachment storage' },
  { icon: Sigma, text: 'Quick Math & Science symbol picker (θ, α, π, ∑, ∫, √, →...)' },
  { icon: EyeOff, text: 'Revision Quiz Mode (blur highlights & table answers to test recall)' },
  { icon: BookOpen, text: '4 SVG paper styles (Ruled, Grid, Dotted, Blank) preserved in PDFs' },
  { icon: HardDrive, text: '350ms IndexedDB vault + Smart PC Folder Sync (Browser & Desktop)' },
  { icon: FileDown, text: '3 PDF export modes (Page by Page, Book Spread, Full 1-Page) & .md export' },
  { icon: Smartphone, text: 'Responsive mobile UI + standalone Desktop & Android (.apk) apps' },
];

const TECH_STACK = [
  'React 18',
  'JavaScript',
  'IndexedDB',
  'File System Access API',
  'HTML5 Canvas & SVG',
  'Progressive Web App (PWA)',
  'Electron Desktop',
  'Capacitor Android',
  'Vite',
];

export default function AboutPage({ onBack, onOpenSidebar }) {
  const [imgSrc, setImgSrc] = useState('./S.NagaTushar.png');
  const [osTab, setOsTab] = useState(detectClientOs);

  const shortcutGroups = getShortcutGroupsForOs(osTab);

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

        {/* Hero */}
        <section className="about-hero">
          <div className="about-badge">Open Source · Offline-First · Zero Backend</div>
          <h1>About Zywrite</h1>
          <p className="about-tagline">Write Naturally. Learn Beautifully.</p>
          <p className="about-lead">
            <strong>Zywrite</strong> is an open-source, offline-first digital notebook designed for
            students, developers, researchers, and lifelong learners. Our goal is to make
            note-taking simple, creative, and organized.
          </p>
        </section>

        {/* Creator Section */}
        <section className="about-creator-card">
          <div className="creator-photo-wrap">
            <img
              src={imgSrc}
              alt="S. Naga Tushar — Creator of Zywrite"
              className="creator-photo"
              onError={() => {
                if (imgSrc !== './creator.svg') {
                  setImgSrc('./creator.svg');
                }
              }}
            />
          </div>
          <div className="creator-info">
            <div className="creator-role">Created &amp; Maintained By</div>
            <h2>S. Naga Tushar</h2>
            <p className="creator-bio">
              Built so every student can turn messy study text into clean, personal handwritten
              notes with diagrams — stored safely on their own PC without paywalls, accounts, or
              cloud lock-in.
            </p>
            <div className="creator-links">
              <a
                href="https://github.com/snagatushar/Zywrite-Modern_HumanWriting"
                target="_blank"
                rel="noopener noreferrer"
                className="social-btn github"
              >
                <Github size={16} />
                <span>GitHub Repository</span>
              </a>
              <a
                href="https://www.linkedin.com/in/nagatushar"
                target="_blank"
                rel="noopener noreferrer"
                className="social-btn linkedin"
              >
                <Linkedin size={16} />
                <span>LinkedIn Profile</span>
              </a>
            </div>
          </div>
        </section>

        {/* Why & Privacy Grid */}
        <div className="about-two-col">
          <section className="about-card">
            <h3>Why this project?</h3>
            <p>
              Traditional note-taking applications can feel restrictive. We want to create a
              flexible digital workspace where users can organize notes by subject, write in
              different handwriting styles, sketch diagrams inline, and customize their own digital
              notebooks.
            </p>
          </section>

          <section className="about-card">
            <div className="card-title-icon">
              <ShieldCheck size={19} className="ok-icon" />
              <h3>Privacy First</h3>
            </div>
            <p>
              Your notes are stored locally on your device using IndexedDB and optional local PC
              folder sync. Zywrite does not require a cloud database, telemetry, or user account.
            </p>
          </section>
        </div>

        {/* Key Features */}
        <section className="about-card">
          <h3>Key Features</h3>
          <div className="features-grid">
            {KEY_FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.text} className="feature-pill-item">
                  <Icon size={16} className="accent-icon" />
                  <span>{item.text}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Open Source & Technology */}
        <div className="about-two-col">
          <section className="about-card">
            <div className="card-title-icon">
              <Code2 size={19} className="accent-icon" />
              <h3>Open Source</h3>
            </div>
            <p>
              This project is developed as open-source software under the MIT License. Every student
              and developer is welcome to explore the code, report issues, suggest improvements, and
              contribute.
            </p>
          </section>

          <section className="about-card">
            <h3>Technology</h3>
            <div className="tech-chips">
              {TECH_STACK.map((tech) => (
                <span key={tech} className="tech-chip">
                  {tech}
                </span>
              ))}
            </div>
          </section>
        </div>

        {/* Keyboard Shortcuts Reference (All OS) */}
        <section className="about-card">
          <div className="card-title-icon">
            <Keyboard size={19} className="accent-icon" />
            <h3>Keyboard Shortcuts (All Operating Systems)</h3>
          </div>
          <div className="os-tabs-row" role="tablist" aria-label="Shortcut OS">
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
          <div className="shortcuts-grid">
            {shortcutGroups.map((group) => (
              <div key={group.title} className="shortcut-group-card">
                <h4>{group.title}</h4>
                <div className="shortcut-list">
                  {group.items.map((item) => (
                    <div key={item.action} className="shortcut-row">
                      <span className="shortcut-desc">{item.action}</span>
                      <span className="shortcut-keys">
                        {item.keys.map((k, idx) => (
                          <React.Fragment key={k}>
                            <kbd className="kbd-key">{k}</kbd>
                            {idx < item.keys.length - 1 && <span className="kbd-plus">+</span>}
                          </React.Fragment>
                        ))}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Built for Learning */}
        <section className="about-footer-banner">
          <Heart size={18} className="heart-icon" />
          <div>
            <strong>Built for Learning</strong> — Created with the belief that everyone deserves a
            simple, flexible, and personal space to organize their knowledge.
          </div>
        </section>
      </div>
    </div>
  );
}
