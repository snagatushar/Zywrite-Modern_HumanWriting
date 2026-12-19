import React, { memo, useState, useRef, useEffect } from 'react';
import {
  PanelLeft,
  ClipboardPaste,
  PenTool,
  ImagePlus,
  Type,
  StickyNote,
  Table2,
  Printer,
  HardDrive,
  ChevronDown,
  Sparkles,
  Laptop,
  Info,
  Keyboard,
  Undo2,
  Redo2,
  Download,
  CheckSquare,
  Code2,
  EyeOff,
  Search,
} from 'lucide-react';
import { HANDWRITING_FONTS, INK_COLORS, PAPER_STYLES } from '../constants/styles';

const TABLE_QUICK_PRESETS = [
  { label: 'Advantages vs Disadvantages', headers: ['Advantages', 'Disadvantages'], rows: 2 },
  { label: 'Pros vs Cons', headers: ['Pros', 'Cons'], rows: 2 },
  { label: 'Concept A vs Concept B', headers: ['Concept A', 'Concept B'], rows: 3 },
  { label: 'Term & Explanation', headers: ['Term / Topic', 'Explanation'], rows: 3 },
  { label: 'Study Timetable', headers: ['Time', 'Topic', 'Status'], rows: 3 },
];

const Toolbar = memo(function Toolbar({
  noteStyle,
  onUpdateStyle,
  onOpenPasteWizard,
  onAddTextBlock,
  onAddDiagramBlock,
  onAddImageBlock,
  onAddTableBlock,
  onAddChecklistBlock,
  onAddCodeBlock,
  onAddStickyBlock,
  onPrintPdf,
  onExportMarkdown,
  quizMode,
  onToggleQuizMode,
  findOpen,
  onToggleFind,
  onOpenStorageModal,
  onOpenShortcuts,
  onOpenInstallGuide,
  onOpenAbout,
  sidebarOpen,
  onToggleSidebar,
  folderName,
  installPromptEvent,
  onInstallPwa,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}) {
  const [fontMenuOpen, setFontMenuOpen] = useState(false);
  const [pdfMenuOpen, setPdfMenuOpen] = useState(false);
  const [tableMenuOpen, setTableMenuOpen] = useState(false);
  const [hoverGrid, setHoverGrid] = useState({ r: 2, c: 2 });
  const fontMenuRef = useRef(null);
  const pdfMenuRef = useRef(null);
  const tableMenuRef = useRef(null);

  const activeFont =
    HANDWRITING_FONTS.find((f) => f.id === noteStyle.fontId) || HANDWRITING_FONTS[0];

  useEffect(() => {
    const handleOutside = (e) => {
      if (fontMenuRef.current && !fontMenuRef.current.contains(e.target)) {
        setFontMenuOpen(false);
      }
      if (pdfMenuRef.current && !pdfMenuRef.current.contains(e.target)) {
        setPdfMenuOpen(false);
      }
      if (tableMenuRef.current && !tableMenuRef.current.contains(e.target)) {
        setTableMenuOpen(false);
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

        {/* Custom Font Size */}
        <div className="size-control" title="Custom note text size (12px – 56px)">
          <span>Size</span>
          <button
            type="button"
            className="size-step-btn"
            onClick={() =>
              onUpdateStyle({ fontSize: Math.max(12, noteStyle.fontSize - 2) })
            }
          >
            -
          </button>
          <input
            type="number"
            min={12}
            max={56}
            className="size-num-input"
            value={noteStyle.fontSize}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v) && v >= 12 && v <= 56) {
                onUpdateStyle({ fontSize: Math.round(v) });
              }
            }}
          />
          <input
            type="range"
            min={12}
            max={56}
            value={noteStyle.fontSize}
            onChange={(e) => onUpdateStyle({ fontSize: Number(e.target.value) })}
          />
          <button
            type="button"
            className="size-step-btn"
            onClick={() =>
              onUpdateStyle({ fontSize: Math.min(56, noteStyle.fontSize + 2) })
            }
          >
            +
          </button>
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

        {/* Undo / Redo */}
        <div className="undo-redo-group" role="group" aria-label="Undo and Redo">
          <button
            type="button"
            className="tool-pill"
            disabled={!canUndo}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onUndo}
            title="Undo last edit (Ctrl+Z)"
          >
            <Undo2 size={14} />
          </button>
          <button
            type="button"
            className="tool-pill"
            disabled={!canRedo}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onRedo}
            title="Redo (Ctrl+Y or Ctrl+Shift+Z)"
          >
            <Redo2 size={14} />
          </button>
        </div>

        {/* Right Actions */}
        <button
          type="button"
          className={`tool-pill ${findOpen ? 'active' : ''}`}
          onClick={onToggleFind}
          title="Find in current note (Ctrl+F)"
        >
          <Search size={14} />
          <span>Find</span>
        </button>

        <button
          type="button"
          className={`tool-pill ${quizMode ? 'active' : ''}`}
          onClick={onToggleQuizMode}
          title="Revision / Quiz Mode: blur highlights & table answers to test yourself"
        >
          <EyeOff size={14} />
          <span>{quizMode ? 'Quiz On' : 'Quiz Mode'}</span>
        </button>

        <button
          type="button"
          className="tool-pill accent"
          onClick={onOpenPasteWizard}
          title="Paste large text/tables and auto-format into handwritten blocks"
        >
          <ClipboardPaste size={14} />
          <span>Paste Text</span>
        </button>

        <div className="pdf-menu-wrap" ref={pdfMenuRef}>
          <button
            type="button"
            className="tool-pill"
            onClick={() => setPdfMenuOpen((o) => !o)}
            title="Export PDF or Markdown"
          >
            <Printer size={14} />
            <span>Export</span>
            <ChevronDown size={13} />
          </button>

          {pdfMenuOpen && (
            <div className="pdf-dropdown">
              <div className="fp-dropdown-head">Export Note</div>
              <button
                type="button"
                className="pdf-option"
                onClick={() => {
                  setPdfMenuOpen(false);
                  void onPrintPdf('paginated');
                }}
              >
                <span className="pdf-opt-title">PDF — Page by Page (A4)</span>
                <span className="pdf-opt-sub">
                  Standard A4 pages with clean block breaks
                </span>
              </button>
              <button
                type="button"
                className="pdf-option"
                onClick={() => {
                  setPdfMenuOpen(false);
                  void onPrintPdf('book');
                }}
              >
                <span className="pdf-opt-title">PDF — Book Spread (2 Pages)</span>
                <span className="pdf-opt-sub">
                  Open notebook layout: Left Page | Right Page
                </span>
              </button>
              <button
                type="button"
                className="pdf-option"
                onClick={() => {
                  setPdfMenuOpen(false);
                  void onPrintPdf('single');
                }}
              >
                <span className="pdf-opt-title">PDF — Full in 1 Page</span>
                <span className="pdf-opt-sub">
                  Entire note on one continuous PDF page
                </span>
              </button>
              {onExportMarkdown && (
                <button
                  type="button"
                  className="pdf-option"
                  onClick={() => {
                    setPdfMenuOpen(false);
                    onExportMarkdown();
                  }}
                >
                  <span className="pdf-opt-title">Markdown File (.md)</span>
                  <span className="pdf-opt-sub">
                    Clean plain-text Markdown copy of active note
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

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
          onClick={onOpenShortcuts}
          title="View all keyboard shortcuts (Ctrl+/)"
        >
          <Keyboard size={14} />
          <span>Shortcuts</span>
        </button>

        <button
          type="button"
          className="tool-pill"
          onClick={onOpenInstallGuide}
          title="Install Guide, App Downloads & PC Commands (All OS)"
        >
          <Download size={14} />
          <span>Install Guide</span>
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
          <span>+ Text</span>
        </button>
        <button type="button" className="insert-chip primary" onClick={onAddDiagramBlock}>
          <PenTool size={13} />
          <span>+ Diagram</span>
        </button>
        <button type="button" className="insert-chip" onClick={onAddImageBlock}>
          <ImagePlus size={13} />
          <span>+ Image</span>
        </button>
        <div className="table-insert-wrap" ref={tableMenuRef}>
          <button
            type="button"
            className={`insert-chip ${tableMenuOpen ? 'primary' : ''}`}
            onClick={() => setTableMenuOpen((o) => !o)}
          >
            <Table2 size={13} />
            <span>+ Table</span>
            <ChevronDown size={12} />
          </button>

          {tableMenuOpen && (
            <div className="table-picker-dropdown">
              <div className="fp-dropdown-head">
                Pick Table Size ({hoverGrid.r} × {hoverGrid.c})
              </div>
              <div className="tbl-grid-matrix">
                {[1, 2, 3, 4, 5, 6].map((r) =>
                  [1, 2, 3, 4, 5, 6].map((c) => {
                    const active = r <= hoverGrid.r && c <= hoverGrid.c;
                    return (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        aria-label={`Insert ${r} by ${c} table`}
                        className={`tbl-grid-cell ${active ? 'active' : ''}`}
                        onMouseEnter={() => setHoverGrid({ r, c: Math.max(2, c) })}
                        onClick={() => {
                          const cols = Math.max(2, c);
                          setTableMenuOpen(false);
                          onAddTableBlock({
                            title: 'Comparison Table',
                            headers: Array.from({ length: cols }, (_, i) => `Column ${i + 1}`),
                            rows: Array.from({ length: r }, () =>
                              Array.from({ length: cols }, () => '')
                            ),
                          });
                        }}
                      />
                    );
                  })
                )}
              </div>
              <div className="fp-dropdown-head" style={{ marginTop: 6 }}>
                Quick Templates
              </div>
              {TABLE_QUICK_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className="pdf-option"
                  onClick={() => {
                    setTableMenuOpen(false);
                    onAddTableBlock({
                      title: preset.label,
                      headers: [...preset.headers],
                      rows: Array.from({ length: preset.rows }, () =>
                        Array.from({ length: preset.headers.length }, () => '')
                      ),
                    });
                  }}
                >
                  <span className="pdf-opt-title">{preset.label}</span>
                  <span className="pdf-opt-sub">{preset.headers.join(' | ')}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <button type="button" className="insert-chip" onClick={onAddChecklistBlock}>
          <CheckSquare size={13} />
          <span>+ Checklist</span>
        </button>
        <button type="button" className="insert-chip" onClick={onAddCodeBlock}>
          <Code2 size={13} />
          <span>+ Code Box</span>
        </button>
        <button type="button" className="insert-chip" onClick={onAddStickyBlock}>
          <StickyNote size={13} />
          <span>+ Sticky Box</span>
        </button>
      </div>
    </header>
  );
});

export default Toolbar;
