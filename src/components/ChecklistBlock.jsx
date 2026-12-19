import React, { memo, useEffect, useRef } from 'react';
import { Plus, Trash2, ChevronUp, ChevronDown, CheckSquare, Square } from 'lucide-react';
import { getHumanMicroStyle } from '../utils/humanizer';
import { createId } from '../utils/id';

const ChecklistBlock = memo(function ChecklistBlock({
  block,
  fontFamily,
  inkHex,
  fontSize,
  humanize,
  onFocusBlock,
  onChange,
  onDelete,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
}) {
  const items = Array.isArray(block.items) && block.items.length > 0
    ? block.items
    : [{ id: createId('chk'), text: '', done: false }];
  const microStyle = getHumanMicroStyle(block.id, humanize);
  const inputRefs = useRef(new Map());
  const focusTimerRef = useRef(null);
  const doneCount = items.filter((i) => i.done).length;

  useEffect(() => {
    const refsMap = inputRefs.current;
    return () => {
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
      refsMap.clear();
    };
  }, []);

  const updateItem = (itemId, patch) => {
    onChange({
      ...block,
      items: items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
    });
  };

  const addItemAfter = (afterIdx) => {
    const newItem = { id: createId('chk'), text: '', done: false };
    const next = [...items];
    next.splice(afterIdx + 1, 0, newItem);
    onChange({ ...block, items: next });
    if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
    focusTimerRef.current = setTimeout(() => {
      inputRefs.current.get(newItem.id)?.focus();
    }, 30);
  };

  const removeItem = (itemId) => {
    if (items.length <= 1) return;
    onChange({ ...block, items: items.filter((it) => it.id !== itemId) });
  };

  return (
    <div
      data-block-id={block.id}
      className="note-checklist-card"
      style={microStyle}
      onFocusCapture={() => onFocusBlock?.(block.id)}
    >
      <div className="checklist-head">
        <div className="checklist-title-wrap">
          <CheckSquare size={15} className="accent-icon" />
          <input
            type="text"
            className="checklist-title-input"
            style={{ fontFamily, color: inkHex }}
            placeholder="Study Checklist / To-Do..."
            value={block.title || ''}
            onChange={(e) => onChange({ ...block, title: e.target.value })}
          />
          <span className="checklist-progress-pill no-print">
            {doneCount}/{items.length}
          </span>
        </div>

        <div className="sticky-controls no-print">
          <button
            type="button"
            className="diag-btn"
            onClick={() => addItemAfter(items.length - 1)}
            title="Add task item"
          >
            <Plus size={13} />
            <span>Item</span>
          </button>
          <button
            type="button"
            className="blk-icon-btn"
            disabled={isFirst}
            onClick={() => onMoveUp(block.id, -1)}
            title="Move checklist up"
          >
            <ChevronUp size={14} />
          </button>
          <button
            type="button"
            className="blk-icon-btn"
            disabled={isLast}
            onClick={() => onMoveDown(block.id, 1)}
            title="Move checklist down"
          >
            <ChevronDown size={14} />
          </button>
          <button
            type="button"
            className="blk-icon-btn danger"
            onClick={() => onDelete(block.id)}
            title="Delete checklist"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className="checklist-items">
        {items.map((item, idx) => (
          <div key={item.id} className={`checklist-row ${item.done ? 'done' : ''}`}>
            <button
              type="button"
              className="checklist-toggle-btn"
              aria-label={item.done ? 'Mark incomplete' : 'Mark complete'}
              onClick={() => updateItem(item.id, { done: !item.done })}
            >
              {item.done ? <CheckSquare size={17} /> : <Square size={17} />}
            </button>
            <input
              ref={(el) => {
                if (el) inputRefs.current.set(item.id, el);
                else inputRefs.current.delete(item.id);
              }}
              type="text"
              className="checklist-item-input"
              style={{
                fontFamily,
                color: inkHex,
                fontSize: `${Math.max(17, fontSize)}px`,
              }}
              placeholder="Write topic or study task (Enter for next)..."
              value={item.text || ''}
              onChange={(e) => updateItem(item.id, { text: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addItemAfter(idx);
                } else if (e.key === 'Backspace' && !item.text && items.length > 1) {
                  e.preventDefault();
                  removeItem(item.id);
                }
              }}
            />
            {items.length > 1 && (
              <button
                type="button"
                className="blk-icon-btn danger no-print"
                title="Remove item"
                onClick={() => removeItem(item.id)}
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
});

export default ChecklistBlock;
