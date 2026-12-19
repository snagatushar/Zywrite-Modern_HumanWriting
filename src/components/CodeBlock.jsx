import React, { memo, useEffect, useRef, useState } from 'react';
import { Code2, Copy, Check, Trash2, ChevronUp, ChevronDown } from 'lucide-react';
import { CODE_LANGUAGES } from '../constants/styles';

const CodeBlock = memo(function CodeBlock({
  block,
  onFocusBlock,
  onChange,
  onDelete,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
}) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopy = () => {
    const code = block.content || '';
    if (!code || !navigator.clipboard?.writeText) return;
    void navigator.clipboard
      .writeText(code)
      .then(() => {
        setCopied(true);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {});
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.target;
      const start = target.selectionStart || 0;
      const end = target.selectionEnd || 0;
      const val = block.content || '';
      const next = `${val.slice(0, start)}  ${val.slice(end)}`;
      onChange({ ...block, content: next });
      requestAnimationFrame(() => {
        target.selectionStart = start + 2;
        target.selectionEnd = start + 2;
      });
    }
  };

  return (
    <div
      data-block-id={block.id}
      className="note-code-card"
      onFocusCapture={() => onFocusBlock?.(block.id)}
    >
      <div className="code-card-head">
        <div className="code-head-left">
          <Code2 size={14} className="code-icon" />
          <select
            className="code-lang-select no-print"
            value={block.language || 'JavaScript'}
            onChange={(e) => onChange({ ...block, language: e.target.value })}
          >
            {CODE_LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
          <span className="code-lang-print">{block.language || 'Code'}</span>
          <input
            type="text"
            className="code-title-input"
            placeholder="Snippet title (optional)..."
            value={block.title || ''}
            onChange={(e) => onChange({ ...block, title: e.target.value })}
          />
        </div>

        <div className="code-head-actions no-print">
          <button
            type="button"
            className="code-copy-btn"
            onClick={handleCopy}
            title="Copy code snippet"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            className="blk-icon-btn dark"
            disabled={isFirst}
            onClick={() => onMoveUp(block.id, -1)}
            title="Move code block up"
          >
            <ChevronUp size={14} />
          </button>
          <button
            type="button"
            className="blk-icon-btn dark"
            disabled={isLast}
            onClick={() => onMoveDown(block.id, 1)}
            title="Move code block down"
          >
            <ChevronDown size={14} />
          </button>
          <button
            type="button"
            className="blk-icon-btn dark danger"
            onClick={() => onDelete(block.id)}
            title="Delete code block"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <textarea
        className="code-card-textarea"
        spellCheck={false}
        rows={Math.max(4, Math.min(20, (block.content || '').split('\n').length + 1))}
        placeholder="// Paste or write code snippet here (indentation stays crisp)..."
        value={block.content || ''}
        onKeyDown={handleKeyDown}
        onChange={(e) => onChange({ ...block, content: e.target.value })}
      />
    </div>
  );
});

export default CodeBlock;
