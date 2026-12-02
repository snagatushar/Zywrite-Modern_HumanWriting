import React, { useEffect, useRef } from 'react';
import {
  PenTool,
  Sparkles,
  StickyNote,
  ChevronUp,
  ChevronDown,
  Trash2,
  Highlighter,
} from 'lucide-react';
import { humanizePastedText, getHumanMicroStyle } from '../utils/humanizer';
import { HANDWRITING_FONTS } from '../constants/styles';

/**
 * Renders handwritten text with optional ==highlight== marker spans and
 * UPPERCASE: underlined headings when in Read/Print mode.
 */
function renderFormattedHandwriting(text) {
  if (!text) return null;
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const isHeading = /^[A-Z0-9][A-Z0-9\s/&-]{2,}:$/.test(line.trim());
    const parts = line.split(/(==.+?==)/g);

    const renderedParts = parts.map((part, i) => {
      if (part.startsWith('==') && part.endsWith('==') && part.length > 4) {
        return (
          <mark key={i} className="hand-marker-highlight">
            {part.slice(2, -2)}
          </mark>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });

    return (
      <div
        key={lineIdx}
        className={`hand-preview-line ${isHeading ? 'hand-heading-line' : ''}`}
      >
        {renderedParts.length > 0 && line !== '' ? renderedParts : '\u00A0'}
      </div>
    );
  });
}

export default function TextBlock({
  block,
  fontMeta,
  inkHex,
  fontSize,
  humanize,
  readOnlyPreview,
  onChange,
  onInsertDiagramAtCursor,
  onInsertStickyAfter,
  onDelete,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
  canDelete,
}) {
  const textareaRef = useRef(null);

  const effectiveFontMeta =
    (block.fontId && HANDWRITING_FONTS.find((f) => f.id === block.fontId)) || fontMeta;
  const computedSize = Math.round(fontSize * (effectiveFontMeta?.sizeScale || 1));
  const lineHeight = effectiveFontMeta?.lineHeight || 32;

  const autoResize = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const minH = lineHeight * 2;
    const snapped = Math.max(minH, Math.ceil(el.scrollHeight / lineHeight) * lineHeight);
    el.style.height = `${snapped}px`;
  };

  useEffect(() => {
    if (!readOnlyPreview) {
      autoResize();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [block.content, computedSize, lineHeight, effectiveFontMeta?.id, readOnlyPreview]);

  const handleSplitAndInsertDiagram = () => {
    const el = textareaRef.current;
    const pos = el && typeof el.selectionStart === 'number' ? el.selectionStart : null;
    onInsertDiagramAtCursor(block.id, pos);
  };

  const handleCleanPasted = () => {
    const cleaned = humanizePastedText(block.content);
    onChange({ ...block, content: cleaned });
  };

  const handleHighlightSelection = () => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start === end) return;
    const val = block.content || '';
    const selected = val.slice(start, end);
    const wrapped =
      selected.startsWith('==') && selected.endsWith('==')
        ? selected.slice(2, -2)
        : `==${selected}==`;
    const next = val.slice(0, start) + wrapped + val.slice(end);
    onChange({ ...block, content: next });
  };

  const microStyle = getHumanMicroStyle(block.id, humanize);

  return (
    <div className="note-text-block" style={microStyle}>
      <div className="block-hover-actions no-print">
        <button
          type="button"
          className="blk-action-btn primary"
          title="Split text at cursor & insert a hand-drawn diagram right here"
          onClick={handleSplitAndInsertDiagram}
        >
          <PenTool size={13} />
          <span>+ Diagram Here</span>
        </button>

        <button
          type="button"
          className="blk-action-btn"
          title="Insert sticky note below"
          onClick={() => onInsertStickyAfter(block.id)}
        >
          <StickyNote size={13} />
          <span>+ Sticky</span>
        </button>

        <button
          type="button"
          className="blk-action-btn"
          title="Wrap selected text with ==highlighter=="
          onClick={handleHighlightSelection}
        >
          <Highlighter size={13} />
          <span>Highlight</span>
        </button>

        <button
          type="button"
          className="blk-action-btn"
          title="Clean up messy pasted text/markdown into handwritten notes"
          onClick={handleCleanPasted}
        >
          <Sparkles size={13} />
          <span>Clean Paste</span>
        </button>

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

      {readOnlyPreview ? (
        <div
          className="handwritten-preview-text"
          style={{
            fontFamily: effectiveFontMeta.family,
            fontSize: `${computedSize}px`,
            lineHeight: `${lineHeight}px`,
            color: inkHex,
          }}
        >
          {renderFormattedHandwriting(block.content)}
        </div>
      ) : (
        <textarea
          ref={textareaRef}
          className={`handwritten-textarea ${humanize ? 'human-ink-feel' : ''}`}
          style={{
            fontFamily: effectiveFontMeta.family,
            fontSize: `${computedSize}px`,
            lineHeight: `${lineHeight}px`,
            color: inkHex,
          }}
          placeholder="Paste your text or start writing here... (Tip: click '+ Diagram Here' anytime to sketch a diagram right after your cursor)"
          value={block.content || ''}
          onChange={(e) => onChange({ ...block, content: e.target.value })}
          rows={2}
        />
      )}
    </div>
  );
}
