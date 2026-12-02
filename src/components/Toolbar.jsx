import React, { useState, useRef, useEffect } from 'react';
import {
  PanelLeft,
  ClipboardPaste,
  PenTool,
  Type,
  StickyNote,
  Printer,
  HardDrive,
  Eye,
  Edit3,
  ChevronDown,
  Sparkles,
  Laptop,
  Info,
} from 'lucide-react';
import { HANDWRITING_FONTS, INK_COLORS, PAPER_STYLES } from '../constants/styles';

export default function Toolbar({
  noteStyle,
  onUpdateStyle,
  readOnlyPreview,
  onTogglePreview,
  onOpenPasteWizard,
  onAddTextBlock,
  onAddDiagramBlock,
  onAddStickyBlock,
  onPrintPdf,
  onOpenStorageModal,
  onOpenAbout,
  sidebarOpen,
  onToggleSidebar,
  folderName,
  installPromptEvent,
  onInstallPwa,
}) {
  const [fontMenuOpen, setFontMenuOpen] = useState(false);
  const fontMenuRef = useRef(null);

  const activeFont =
    HANDWRITING_FONTS.find((f) => f.id === noteStyle.fontId) || HANDWRITING_FONTS[0];

  useEffect(() => {
    const handleOutside = (e) => {
      if (fontMenuRef.current && !fontMenuRef.current.contains(e.target)) {
        setFontMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className="top-toolbar no-print">
      <div className="toolbar-row">
        <button
          type="button"
          className={`sidebar-toggle-btn ${sidebarOpen ? 'active' : ''}`}
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Hide subjects & notes sidebar' : 'Open subjects & notes sidebar'}
        >
          <PanelLeft size={16} />
          <span>Subjects</span>
        </button>

        {/* Handwriting Font Picker (12 styles with live preview) */}
        <div className="font-picker-wrap" ref={fontMenuRef}>
          <button
            type="button"
            className="font-picker-trigger"
            onClick={() => setFontMenuOpen((o) => !o)}
            title="Choose handwriting style (12 styles)"
          >
            <span className="fp-label">Handwriting:</span>
            <span className="fp-value" style={{ fontFamily: activeFont.family }}>
              {activeFont.name.split(' (')[0]}
            </span>
            <ChevronDown size={14} />
          </button>

          {fontMenuOpen && (
            <div className="font-picker-dropdown">
              <div className="fp-dropdown-head">Choose Handwriting Style (12 Fonts)</div>
              {HANDWRITING_FONTS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`fp-option ${f.id === activeFont.id ? 'active' : ''}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onUpdateStyle({ fontId: f.id });
                    setFontMenuOpen(false);
                  }}
                >
                  <div className="fp-opt-top">
                    <span className="fp-opt-name">{f.name}</span>
                    <span className="fp-opt-tag">{f.tag}</span>
                  </div>
                  <div className="fp-opt-sample" style={{ fontFamily: f.family }}>
                    {f.sample}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Ink Colors */}
        <div className="ink-swatch-group" title="Pen ink color">
          {INK_COLORS.map((ink) => (
            <button
              key={ink.id}
              type="button"
              className={`ink-swatch ${noteStyle.inkId === ink.id ? 'active' : ''}`}
              style={{ backgroundColor: ink.hex }}
              title={ink.name}
              onClick={() => onUpdateStyle({ inkId: ink.id })}
            />
          ))}
        </div>

        {/* Paper Style */}
        <select
          className="toolbar-select"
          value={noteStyle.paperId}
          onChange={(e) => onUpdateStyle({ paperId: e.target.value })}
          title="Notebook paper style"
        >
          {PAPER_STYLES.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        {/* Font Size */}
        <div className="size-control" title="Handwriting size">
          <span>Size</span>
          <input
            type="range"
            min={17}
            max={30}
            value={noteStyle.fontSize}
            onChange={(e) => onUpdateStyle({ fontSize: Number(e.target.value) })}
          />
        </div>

        {/* Humanize Feel Toggle */}
        <button
          type="button"
          className={`tool-pill ${noteStyle.humanize ? 'active' : ''}`}
          onClick={() => onUpdateStyle({ humanize: !noteStyle.humanize })}
          title="Subtle organic pen tilt & ink variation"
        >
          <Sparkles size={14} />
          <span>Human Feel</span>
        </button>

        <div className="toolbar-spacer" />

        {/* Right Actions */}
        <button
          type="button"
          className={`tool-pill ${readOnlyPreview ? 'active' : ''}`}
          onClick={onTogglePreview}
          title="Toggle between Edit Mode and Highlighted Reader View"
        >
          {readOnlyPreview ? <Edit3 size={14} /> : <Eye size={14} />}
          <span>{readOnlyPreview ? 'Edit Text' : 'Preview Ink'}</span>
        </button>

        <button
          type="button"
          className="tool-pill accent"
          onClick={onOpenPasteWizard}
          title="Paste large text and auto-format into handwritten blocks"
        >
          <ClipboardPaste size={14} />
          <span>Paste Text</span>
        </button>

        <button type="button" className="tool-pill" onClick={onPrintPdf} title="Print or Save as PDF">
          <Printer size={14} />
          <span>PDF</span>
        </button>

        {installPromptEvent && (
          <button
            type="button"
            className="tool-pill ok"
            onClick={onInstallPwa}
            title="Install app to your PC"
          >
            <Laptop size={14} />
            <span>Install</span>
          </button>
        )}

        <button
          type="button"
          className={`tool-pill ${folderName ? 'ok' : ''}`}
          onClick={onOpenStorageModal}
          title="Offline PC storage, folder sync & backup"
        >
          <HardDrive size={14} />
          <span>{folderName ? 'PC Synced' : 'PC Storage'}</span>
        </button>

        <button
          type="button"
          className="tool-pill"
          onClick={onOpenAbout}
          title="About Zywrite & Open Source"
        >
          <Info size={14} />
          <span>About</span>
        </button>
      </div>

      {/* Quick Insert Strip */}
      <div className="insert-strip">
        <span className="insert-label">Insert anywhere:</span>
        <button type="button" className="insert-chip" onClick={onAddTextBlock}>
          <Type size={13} />
          <span>+ Text Block</span>
        </button>
        <button type="button" className="insert-chip primary" onClick={onAddDiagramBlock}>
          <PenTool size={13} />
          <span>+ Sketch / Diagram</span>
        </button>
        <button type="button" className="insert-chip" onClick={onAddStickyBlock}>
          <StickyNote size={13} />
          <span>+ Sticky / Formula Box</span>
        </button>
      </div>
    </header>
  );
}
