import React, { useEffect, useRef, useState } from 'react';
import { X, Sparkles, SplitSquareVertical } from 'lucide-react';
import { humanizePastedText } from '../utils/humanizer';
import { plainTextToSafeHtml } from '../utils/sanitizeHtml';
import { extractTablesAndTextFromClipboard } from '../utils/tableParser';
import { createId } from '../utils/id';

export default function PasteWizardModal({ isOpen, onClose, onInsertBlocks }) {
  const [rawText, setRawText] = useState('');
  const [rawHtml, setRawHtml] = useState('');
  const [cleanFormatting, setCleanFormatting] = useState(true);
  const [splitParagraphs, setSplitParagraphs] = useState(true);
  const textareaRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      textareaRef.current?.focus();
    } else {
      setRawHtml('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleApply = (replaceAll) => {
    if (!rawText.trim() && !rawHtml.trim()) return;
    const segments = extractTablesAndTextFromClipboard(rawText, rawHtml);
    const newBlocks = [];
    let seq = Date.now();

    for (const seg of segments) {
      if (seg.kind === 'table' && seg.table) {
        newBlocks.push(seg.table);
        continue;
      }
      const processed = cleanFormatting ? humanizePastedText(seg.text) : seg.text.trim();
      const chunks = splitParagraphs
        ? processed
            .split('\n\n')
            .map((c) => c.trim())
            .filter(Boolean)
            .slice(0, 200)
        : [processed];

      for (const chunk of chunks) {
        seq += 1;
        newBlocks.push({
          id: createId('blk'),
          type: 'text',
          content: chunk,
          html: plainTextToSafeHtml(chunk),
          syncToken: seq,
        });
      }
    }

    if (newBlocks.length === 0) return;
    onInsertBlocks(newBlocks, replaceAll);
    setRawText('');
    setRawHtml('');
    onClose();
  };

  return (
    <div className="modal-backdrop">
      <button
        type="button"
        className="modal-backdrop-hit"
        aria-label="Close paste wizard"
        onClick={onClose}
      />
      <dialog open className="modal-card" aria-modal="true">
        <div className="modal-header">
          <div className="modal-title-row">
            <Sparkles size={18} className="accent-icon" />
            <h3>Paste Text &amp; Tables to Handwritten Notes</h3>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <p className="modal-subtitle">
          Paste lecture text, PDF excerpts, Excel/Sheets cells, or ChatGPT/web tables below. Tables
          are converted automatically into editable notebook tables, and paragraphs convert into
          your chosen handwriting style.
        </p>

        <textarea
          ref={textareaRef}
          className="paste-wizard-textarea"
          rows={10}
          maxLength={200000}
          placeholder="Paste text or tables here (Ctrl+V)..."
          value={rawText}
          onPaste={(e) => {
            const html = e.clipboardData?.getData('text/html') || '';
            if (html.toLowerCase().includes('<table')) {
              setRawHtml(html);
            } else {
              setRawHtml('');
            }
          }}
          onChange={(e) => {
            setRawText(e.target.value);
            if (!e.target.value.trim()) setRawHtml('');
          }}
        />

        <div className="paste-options">
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={cleanFormatting}
              onChange={(e) => setCleanFormatting(e.target.checked)}
            />
            <span>Clean markdown (**bold**, ### headings) &amp; fix broken PDF line wraps</span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={splitParagraphs}
              onChange={(e) => setSplitParagraphs(e.target.checked)}
            />
            <span>
              <SplitSquareVertical size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Split into separate blocks by paragraph (easy to insert diagrams &amp; tables between
              sections)
            </span>
          </label>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={!rawText.trim() && !rawHtml.trim()}
            onClick={() => handleApply(false)}
          >
            Append to Current Note
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={!rawText.trim() && !rawHtml.trim()}
            onClick={() => handleApply(true)}
          >
            Replace Note Content
          </button>
        </div>
      </dialog>
    </div>
  );
}
