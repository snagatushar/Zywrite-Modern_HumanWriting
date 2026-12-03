import React, { useEffect, useRef, useState } from 'react';
import {
  PenTool,
  Sparkles,
  StickyNote,
  Table2,
  ChevronUp,
  ChevronDown,
  Trash2,
  Underline,
  Bold,
  Eraser,
} from 'lucide-react';
import { humanizePastedText, getHumanMicroStyle } from '../utils/humanizer';
import { HANDWRITING_FONTS, HIGHLIGHT_COLORS } from '../constants/styles';
import {
  sanitizeRichHtml,
  plainTextToSafeHtml,
  htmlToPlainText,
} from '../utils/sanitizeHtml';

const EXTRA_HIGHLIGHTS = [
  ...HIGHLIGHT_COLORS,
  { id: 'orange', name: 'Peach', rgba: 'rgba(253, 186, 116, 0.6)', border: '#f97316' },
];

export default function TextBlock({
  block,
  fontMeta,
  inkHex,
  fontSize,
  humanize,
  onChange,
  onInsertDiagramAtCursor,
  onInsertStickyAfter,
  onInsertTableAfter,
  onDelete,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
  canDelete,
}) {
  const editorRef = useRef(null);
  const lastHtmlRef = useRef('');
  const lastSyncTokenRef = useRef(block.syncToken || 0);
  const savedRangeRef = useRef(null);

  const effectiveFontMeta =
    (block.fontId && HANDWRITING_FONTS.find((f) => f.id === block.fontId)) || fontMeta;
  const activeBlockBaseSize = block.fontSize || fontSize;
  const computedSize = Math.round(activeBlockBaseSize * (effectiveFontMeta?.sizeScale || 1));
  const lineHeight = Math.max(
    effectiveFontMeta?.lineHeight || 32,
    Math.ceil(computedSize * 1.28)
  );

  const [sizeDraft, setSizeDraft] = useState(String(activeBlockBaseSize));

  useEffect(() => {
    setSizeDraft(String(activeBlockBaseSize));
  }, [activeBlockBaseSize]);

  // Initialize or externally sync innerHTML without disrupting active typing cursor
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;

    const initialHtml = block.html
      ? sanitizeRichHtml(block.html)
      : plainTextToSafeHtml(block.content || '');

    const syncChanged = (block.syncToken || 0) !== lastSyncTokenRef.current;
    if (lastHtmlRef.current === '' && el.innerHTML === '') {
      el.innerHTML = initialHtml;
      lastHtmlRef.current = el.innerHTML;
      lastSyncTokenRef.current = block.syncToken || 0;
    } else if (syncChanged) {
      el.innerHTML = initialHtml;
      lastHtmlRef.current = el.innerHTML;
      lastSyncTokenRef.current = block.syncToken || 0;
    }
  }, [block.id, block.html, block.content, block.syncToken]);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const rawHtml = el.innerHTML;
    lastHtmlRef.current = rawHtml;
    const plain = (el.innerText || '').replace(/\r\n/g, '\n');
    onChange({
      ...block,
      html: rawHtml,
      content: plain,
    });
  };

  const saveSelection = () => {
    const sel = window.getSelection();
    const el = editorRef.current;
    if (!sel || sel.rangeCount === 0 || !el) return;
    const range = sel.getRangeAt(0);
    if (el.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  };

  const restoreSelection = () => {
    const el = editorRef.current;
    if (!el) return null;
    el.focus();
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && el.contains(sel.getRangeAt(0).commonAncestorContainer)) {
      return sel.getRangeAt(0);
    }
    if (savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
      return savedRangeRef.current;
    }
    return null;
  };

  const hasNonEmptySelection = () => {
    const range = restoreSelection();
    return range && !range.collapsed && range.toString().length > 0;
  };

  const wrapSelectionElement = (tagName, styles = {}, className = '') => {
    const range = restoreSelection();
    if (!range || range.collapsed) return false;

    const wrapper = document.createElement(tagName);
    if (className) wrapper.className = className;
    Object.entries(styles).forEach(([k, v]) => {
      wrapper.style[k] = v;
    });

    const fragment = range.extractContents();
    // Flatten redundant same-tag wrappers inside the selection
    if (tagName === 'mark') {
      fragment.querySelectorAll('mark').forEach((m) => {
        while (m.firstChild) m.parentNode.insertBefore(m.firstChild, m);
        m.remove();
      });
    }
    if (tagName === 'span' && styles.fontSize) {
      fragment.querySelectorAll('span[style*="font-size"]').forEach((sp) => {
        sp.style.fontSize = '';
      });
    }

    wrapper.appendChild(fragment);
    range.insertNode(wrapper);

    const sel = window.getSelection();
    const nextRange = document.createRange();
    nextRange.selectNodeContents(wrapper);
    sel.removeAllRanges();
    sel.addRange(nextRange);
    savedRangeRef.current = nextRange.cloneRange();
    emitChange();
    return true;
  };

  const handleToggleUnderline = () => {
    const range = restoreSelection();
    if (!range) return;
    if (range.collapsed) return;
    document.execCommand('underline', false, null);
    saveSelection();
    emitChange();
  };

  const handleToggleWavyUnderline = () => {
    const range = restoreSelection();
    if (!range || range.collapsed) return;

    // If selection is already inside .hand-u-wavy, unwrap it
    let node = range.commonAncestorContainer;
    if (node.nodeType === Node.TEXT_NODE) node = node.parentNode;
    const existingWavy = node?.closest?.('.hand-u-wavy');
    if (existingWavy && editorRef.current?.contains(existingWavy)) {
      const parent = existingWavy.parentNode;
      while (existingWavy.firstChild) {
        parent.insertBefore(existingWavy.firstChild, existingWavy);
      }
      existingWavy.remove();
      emitChange();
      return;
    }

    wrapSelectionElement('u', {}, 'hand-u-wavy');
  };

  const handleToggleBold = () => {
    const range = restoreSelection();
    if (!range || range.collapsed) return;
    document.execCommand('bold', false, null);
    saveSelection();
    emitChange();
  };

  const handleHighlight = (rgba) => {
    if (!hasNonEmptySelection()) return;
    wrapSelectionElement('mark', { backgroundColor: rgba });
  };

  const handleClearHighlight = () => {
    const range = restoreSelection();
    if (!range || range.collapsed) return;

    let node = range.commonAncestorContainer;
    if (node.nodeType === Node.TEXT_NODE) node = node.parentNode;
    const ancestorMark = node?.closest?.('mark');
    if (ancestorMark && editorRef.current?.contains(ancestorMark)) {
      const parent = ancestorMark.parentNode;
      while (ancestorMark.firstChild) {
        parent.insertBefore(ancestorMark.firstChild, ancestorMark);
      }
      ancestorMark.remove();
      emitChange();
      return;
    }

    const fragment = range.extractContents();
    fragment.querySelectorAll('mark').forEach((m) => {
      while (m.firstChild) m.parentNode.insertBefore(m.firstChild, m);
      m.remove();
    });
    range.insertNode(fragment);
    emitChange();
  };

  const applyCustomSize = (pxValue) => {
    const clamped = Math.min(56, Math.max(12, Math.round(Number(pxValue) || 22)));
    setSizeDraft(String(clamped));

    const sel = window.getSelection();
    const el = editorRef.current;
    const hasSelectionInThisBlock =
      sel &&
      sel.rangeCount > 0 &&
      !sel.getRangeAt(0).collapsed &&
      el?.contains(sel.getRangeAt(0).commonAncestorContainer);

    if (hasSelectionInThisBlock) {
      wrapSelectionElement('span', { fontSize: `${clamped}px` });
    } else {
      onChange({ ...block, fontSize: clamped });
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const plain = e.clipboardData?.getData('text/plain') || '';
    if (!plain) return;
    document.execCommand('insertText', false, plain);
    emitChange();
  };

  const handleCleanPasted = () => {
    const el = editorRef.current;
    const currentPlain = el ? el.innerText : block.content || '';
    const cleaned = humanizePastedText(currentPlain);
    const nextHtml = plainTextToSafeHtml(cleaned);
    if (el) {
      el.innerHTML = nextHtml;
      lastHtmlRef.current = nextHtml;
    }
    onChange({
      ...block,
      content: cleaned,
      html: nextHtml,
      syncToken: (block.syncToken || 0) + 1,
    });
  };

  const handleSplitAndInsertDiagram = () => {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (el && sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0);
      const beforeRange = document.createRange();
      beforeRange.selectNodeContents(el);
      beforeRange.setEnd(range.startContainer, range.startOffset);

      const afterRange = document.createRange();
      afterRange.selectNodeContents(el);
      afterRange.setStart(range.endContainer, range.endOffset);

      const beforeDiv = document.createElement('div');
      beforeDiv.appendChild(beforeRange.cloneContents());
      const afterDiv = document.createElement('div');
      afterDiv.appendChild(afterRange.cloneContents());

      const beforeHtml = sanitizeRichHtml(beforeDiv.innerHTML);
      const afterHtml = sanitizeRichHtml(afterDiv.innerHTML);
      const beforeText = htmlToPlainText(beforeHtml);
      const afterText = htmlToPlainText(afterHtml);

      if (afterText.trim().length > 0 && beforeText.trim().length > 0) {
        onInsertDiagramAtCursor(block.id, {
          beforeHtml,
          beforeText,
          afterHtml,
          afterText,
        });
        return;
      }
    }

    onInsertDiagramAtCursor(block.id, null);
  };

  const microStyle = getHumanMicroStyle(block.id, humanize);

  return (
    <div className="note-text-block" style={microStyle}>
      <div className="block-hover-actions no-print">
        {/* Live Formatting: Bold, Underline, Wavy Important Underline */}
        <button
          type="button"
          className="blk-action-btn"
          title="Bold selected text (Ctrl+B)"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleToggleBold}
        >
          <Bold size={13} />
        </button>

        <button
          type="button"
          className="blk-action-btn"
          title="Underline selected text (Ctrl+U)"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleToggleUnderline}
        >
          <Underline size={13} />
          <span>Underline</span>
        </button>

        <button
          type="button"
          className="blk-action-btn imp-underline-btn"
          title="Red wavy underline for important lines (select text first)"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleToggleWavyUnderline}
        >
          <span className="wavy-u-glyph">U~</span>
          <span>Important</span>
        </button>

        {/* Live Highlight Colors */}
        <div className="blk-highlight-group" title="Select text, then click a highlight color">
          {EXTRA_HIGHLIGHTS.map((h) => (
            <button
              key={h.id}
              type="button"
              className="hl-swatch"
              style={{ backgroundColor: h.rgba, borderColor: h.border }}
              title={`Highlight ${h.name} (select text first)`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleHighlight(h.rgba)}
            />
          ))}
          <button
            type="button"
            className="blk-icon-btn"
            title="Remove highlight from selected text"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClearHighlight}
          >
            <Eraser size={12} />
          </button>
        </div>

        {/* Custom Text Size (Selection or Whole Block) */}
        <div
          className="blk-size-group"
          title="Custom text size (applies to selected text, or whole block if nothing is selected)"
        >
          <button
            type="button"
            className="blk-mini-step"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyCustomSize(Number(sizeDraft) - 2)}
          >
            -
          </button>
          <input
            type="number"
            min={12}
            max={56}
            className="blk-size-input"
            value={sizeDraft}
            onChange={(e) => setSizeDraft(e.target.value)}
            onBlur={() => applyCustomSize(sizeDraft)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyCustomSize(sizeDraft);
              }
            }}
          />
          <span className="px-unit">px</span>
          <button
            type="button"
            className="blk-mini-step"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyCustomSize(Number(sizeDraft) + 2)}
          >
            +
          </button>
        </div>

        {/* Per-Block Font */}
        <select
          className="blk-font-select"
          title="Optional handwriting style just for this block"
          value={block.fontId || ''}
          onChange={(e) => onChange({ ...block, fontId: e.target.value || null })}
        >
          <option value="">Note Font</option>
          {HANDWRITING_FONTS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name.split(' (')[0]}
            </option>
          ))}
        </select>

        <div className="blk-divider" />

        <button
          type="button"
          className="blk-action-btn primary"
          title="Split text at cursor & insert a hand-drawn diagram right here"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleSplitAndInsertDiagram}
        >
          <PenTool size={13} />
          <span>+ Diagram</span>
        </button>

        <button
          type="button"
          className="blk-action-btn"
          title="Insert Advantages / Disadvantages comparison table below"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onInsertTableAfter(block.id)}
        >
          <Table2 size={13} />
          <span>+ Table</span>
        </button>

        <button
          type="button"
          className="blk-action-btn"
          title="Insert sticky note below"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onInsertStickyAfter(block.id)}
        >
          <StickyNote size={13} />
          <span>+ Sticky</span>
        </button>

        <button
          type="button"
          className="blk-action-btn"
          title="Clean up messy pasted text/markdown into handwritten notes"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleCleanPasted}
        >
          <Sparkles size={13} />
          <span>Clean</span>
        </button>

        <div className="blk-action-spacer" />

        <button
          type="button"
          className="blk-icon-btn"
          disabled={isFirst}
          title="Move section up"
          onClick={onMoveUp}
        >
          <ChevronUp size={14} />
        </button>
        <button
          type="button"
          className="blk-icon-btn"
          disabled={isLast}
          title="Move section down"
          onClick={onMoveDown}
        >
          <ChevronDown size={14} />
        </button>
        {canDelete && (
          <button
            type="button"
            className="blk-icon-btn danger"
            title="Delete this text section"
            onClick={onDelete}
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>

      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        className={`handwritten-rich-editor ${humanize ? 'human-ink-feel' : ''}`}
        style={{
          fontFamily: effectiveFontMeta.family,
          fontSize: `${computedSize}px`,
          lineHeight: `${lineHeight}px`,
          color: inkHex,
        }}
        data-placeholder="Paste your text or start writing here... Select any words to Underline or Highlight!"
        onInput={emitChange}
        onPaste={handlePaste}
        onMouseUp={saveSelection}
        onKeyUp={saveSelection}
        onBlur={saveSelection}
      />
    </div>
  );
}
