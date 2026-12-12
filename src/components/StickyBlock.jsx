import React, { memo } from 'react';
import { ChevronUp, ChevronDown, Trash2 } from 'lucide-react';
import { HIGHLIGHT_COLORS } from '../constants/styles';
import { getHumanMicroStyle } from '../utils/humanizer';

const StickyBlock = memo(function StickyBlock({
  block,
  fontFamily,
  humanize,
  onFocusBlock,
  onChange,
  onDelete,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
}) {
  const colorMeta =
    HIGHLIGHT_COLORS.find((c) => c.id === block.color) || HIGHLIGHT_COLORS[0];
  const microStyle = getHumanMicroStyle(block.id, humanize, { allowRotate: true });

  return (
    <div
      data-block-id={block.id}
      className="sticky-note-card"
      onFocusCapture={() => onFocusBlock?.(block.id)}
      style={{
        backgroundColor: colorMeta.rgba,
        borderLeft: `4px solid ${colorMeta.border}`,
        ...microStyle,
      }}
    >
      <div className="sticky-tape" />
      <div className="sticky-header">
        <input
          type="text"
          className="sticky-label-input"
          style={{ fontFamily }}
          placeholder="Key Point / Formula..."
          value={block.label || ''}
          onChange={(e) => onChange({ ...block, label: e.target.value })}
        />

        <div className="sticky-controls no-print">
          {HIGHLIGHT_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`sticky-color-dot ${block.color === c.id ? 'active' : ''}`}
              style={{ backgroundColor: c.border }}
              title={c.name}
              onClick={() => onChange({ ...block, color: c.id })}
            />
          ))}
          <button
            type="button"
            className="blk-icon-btn"
            disabled={isFirst}
            onClick={() => onMoveUp(block.id, -1)}
            title="Move up"
          >
            <ChevronUp size={14} />
          </button>
          <button
            type="button"
            className="blk-icon-btn"
            disabled={isLast}
            onClick={() => onMoveDown(block.id, 1)}
            title="Move down"
          >
            <ChevronDown size={14} />
          </button>
          <button
            type="button"
            className="blk-icon-btn danger"
            onClick={() => onDelete(block.id)}
            title="Delete sticky note"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <textarea
        className="sticky-textarea"
        style={{ fontFamily }}
        placeholder="Write formula, mnemonic, or exam tip..."
        value={block.content || ''}
        rows={3}
        onChange={(e) => onChange({ ...block, content: e.target.value })}
      />
    </div>
  );
});

export default StickyBlock;
