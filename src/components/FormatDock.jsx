import React, { memo, useEffect, useState } from 'react';
import {
  Bold,
  Italic,
  Strikethrough,
  Underline,
  Eraser,
  PenTool,
  ImagePlus,
  Table2,
  StickyNote,
  Sparkles,
  Trash2,
  List,
  ListOrdered,
  CheckSquare,
  Code2,
  Sigma,
} from 'lucide-react';
import {
  HANDWRITING_FONTS,
  HIGHLIGHT_COLORS,
  INK_COLORS,
  MATH_SYMBOLS,
} from '../constants/styles';

const EXTRA_HIGHLIGHTS = [
  ...HIGHLIGHT_COLORS,
  { id: 'orange', name: 'Peach', rgba: 'rgba(253, 186, 116, 0.6)', border: '#f97316' },
];

const FormatDock = memo(function FormatDock({
  activeBlock,
  noteFontSize,
  actions,
}) {
  const activeBlockBaseSize = activeBlock?.fontSize || noteFontSize || 22;
  const [sizeDraft, setSizeDraft] = useState(String(activeBlockBaseSize));
  const [showSymbols, setShowSymbols] = useState(false);

  useEffect(() => {
    setSizeDraft(String(activeBlockBaseSize));
  }, [activeBlockBaseSize, activeBlock?.id]);

  const commitSize = (val) => {
    const clamped = Math.min(56, Math.max(12, Math.round(Number(val) || 22)));
    setSizeDraft(String(clamped));
    actions?.applyCustomSize?.(clamped);
  };

  const disabled = !actions;

  return (
    <aside className="format-dock no-print" aria-label="Text formatting tools">
      <div className="dock-section">
        <div className="dock-label">Text Style</div>
        <div className="dock-btn-row">
          <button
            type="button"
            className="dock-btn"
            disabled={disabled}
            title="Bold selected text (Ctrl+B)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => actions?.toggleBold?.()}
          >
            <Bold size={14} />
          </button>
          <button
            type="button"
            className="dock-btn"
            disabled={disabled}
            title="Italic selected text (Ctrl+I)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => actions?.toggleItalic?.()}
          >
            <Italic size={14} />
          </button>
          <button
            type="button"
            className="dock-btn"
            disabled={disabled}
            title="Underline selected text (Ctrl+U)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => actions?.toggleUnderline?.()}
          >
            <Underline size={14} />
          </button>
          <button
            type="button"
            className="dock-btn"
            disabled={disabled}
            title="Strikethrough selected text"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => actions?.toggleStrike?.()}
          >
            <Strikethrough size={14} />
          </button>
          <button
            type="button"
            className="dock-btn imp"
            disabled={disabled}
            title="Red wavy underline for important lines (Ctrl+Shift+U)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => actions?.toggleWavyUnderline?.()}
          >
            <span className="wavy-u-glyph">U~</span>
          </button>
          <button
            type="button"
            className="dock-btn"
            disabled={disabled}
            title="Arrow bullet list (→)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => actions?.insertBulletList?.()}
          >
            <List size={14} />
          </button>
          <button
            type="button"
            className="dock-btn"
            disabled={disabled}
            title="Numbered list (1. 2. 3.)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => actions?.insertNumberedList?.()}
          >
            <ListOrdered size={14} />
          </button>
        </div>
      </div>

      <div className="dock-section">
        <div className="dock-label">Highlight &amp; Ink</div>
        <div className="dock-highlight-row">
          {EXTRA_HIGHLIGHTS.map((h) => (
            <button
              key={h.id}
              type="button"
              className="hl-swatch"
              disabled={disabled}
              style={{ backgroundColor: h.rgba, borderColor: h.border }}
              title={`Highlight ${h.name} (select text first)`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => actions?.applyHighlight?.(h.rgba)}
            />
          ))}
          <button
            type="button"
            className="dock-icon-btn"
            disabled={disabled}
            title="Remove highlight"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => actions?.clearHighlight?.()}
          >
            <Eraser size={13} />
          </button>
        </div>
        <div className="dock-highlight-row" style={{ marginTop: 4 }}>
          {INK_COLORS.slice(0, 6).map((c) => (
            <button
              key={c.id}
              type="button"
              className="hl-swatch ink-inline-dot"
              disabled={disabled}
              style={{ backgroundColor: c.hex, borderColor: '#cbd5e1' }}
              title={`Color selected words: ${c.name}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => actions?.applyInkColor?.(c.hex)}
            />
          ))}
        </div>
      </div>

      <div className="dock-section">
        <div className="dock-label">Size &amp; Symbols</div>
        <div className="dock-size-row">
          <button
            type="button"
            className="blk-mini-step"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => commitSize(Number(sizeDraft) - 2)}
          >
            -
          </button>
          <input
            type="number"
            min={12}
            max={56}
            disabled={disabled}
            className="blk-size-input"
            value={sizeDraft}
            onChange={(e) => setSizeDraft(e.target.value)}
            onBlur={() => commitSize(sizeDraft)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitSize(sizeDraft);
              }
            }}
          />
          <span className="px-unit">px</span>
          <button
            type="button"
            className="blk-mini-step"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => commitSize(Number(sizeDraft) + 2)}
          >
            +
          </button>
        </div>
        <div className="symbol-picker-wrap">
          <button
            type="button"
            className={`dock-action-btn ${showSymbols ? 'primary' : ''}`}
            disabled={disabled}
            title="Insert math & science symbols (θ, π, ∑, √, →...)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setShowSymbols((s) => !s)}
          >
            <Sigma size={13} />
            <span>Symbols</span>
          </button>
          {showSymbols && (
            <div className="symbol-popover">
              {MATH_SYMBOLS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  className="symbol-chip-btn"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => actions?.insertSymbol?.(sym)}
                >
                  {sym}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="dock-section">
        <div className="dock-label">Block Font</div>
        <select
          className="dock-font-select"
          disabled={disabled}
          title="Optional handwriting style just for active block"
          value={activeBlock?.fontId || ''}
          onChange={(e) => actions?.setBlockFont?.(e.target.value || null)}
        >
          <option value="">Note Default</option>
          {HANDWRITING_FONTS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name.split(' (')[0]}
            </option>
          ))}
        </select>
      </div>

      <div className="dock-section">
        <div className="dock-label">At Cursor</div>
        <div className="dock-insert-col">
          <button
            type="button"
            className="dock-action-btn primary"
            disabled={disabled}
            title="Split text at cursor & insert a hand-drawn diagram"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => actions?.splitAndInsertDiagram?.()}
          >
            <PenTool size={13} />
            <span>+ Diagram</span>
          </button>
          <button
            type="button"
            className="dock-action-btn"
            disabled={disabled}
            title="Split text at cursor & insert an image"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => actions?.splitAndInsertImage?.()}
          >
            <ImagePlus size={13} />
            <span>+ Image</span>
          </button>
          <button
            type="button"
            className="dock-action-btn"
            disabled={disabled}
            title="Insert table below"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => actions?.insertTableAfter?.()}
          >
            <Table2 size={13} />
            <span>+ Table</span>
          </button>
          <button
            type="button"
            className="dock-action-btn"
            disabled={disabled}
            title="Convert selected lines or aligned paragraph into an editable table"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => actions?.convertToTable?.()}
          >
            <Table2 size={13} />
            <span>Text → Table</span>
          </button>
          <button
            type="button"
            className="dock-action-btn"
            disabled={disabled}
            title="Insert interactive study checklist below"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => actions?.insertChecklistAfter?.()}
          >
            <CheckSquare size={13} />
            <span>+ Checklist</span>
          </button>
          <button
            type="button"
            className="dock-action-btn"
            disabled={disabled}
            title="Insert code snippet box below"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => actions?.insertCodeAfter?.()}
          >
            <Code2 size={13} />
            <span>+ Code Box</span>
          </button>
          <button
            type="button"
            className="dock-action-btn"
            disabled={disabled}
            title="Insert sticky callout box below"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => actions?.insertStickyAfter?.()}
          >
            <StickyNote size={13} />
            <span>+ Sticky</span>
          </button>
          <button
            type="button"
            className="dock-action-btn"
            disabled={disabled}
            title="Clean pasted markdown/line wraps in active block"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => actions?.cleanPasted?.()}
          >
            <Sparkles size={13} />
            <span>Clean Paste</span>
          </button>
          <button
            type="button"
            className="dock-action-btn danger"
            disabled={disabled}
            title="Delete active paragraph block"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => actions?.deleteBlock?.()}
          >
            <Trash2 size={13} />
            <span>Delete Text</span>
          </button>
        </div>
      </div>
    </aside>
  );
});

export default FormatDock;
