import React, { useState } from 'react';
import { X, Sparkles, SplitSquareVertical } from 'lucide-react';
import { humanizePastedText } from '../utils/humanizer';
import { plainTextToSafeHtml } from '../utils/sanitizeHtml';

export default function PasteWizardModal({ isOpen, onClose, onInsertBlocks }) {
  const [rawText, setRawText] = useState('');
  const [cleanFormatting, setCleanFormatting] = useState(true);
  const [splitParagraphs, setSplitParagraphs] = useState(true);

  if (!isOpen) return null;

  const handleApply = (replaceAll) => {
    if (!rawText.trim()) return;
    const processed = cleanFormatting ? humanizePastedText(rawText) : rawText.trim();

    let chunks = [processed];
    if (splitParagraphs) {
      chunks = processed
        .split(/\n{2,}/)
        .map((c) => c.trim())
        .filter(Boolean);
    }

    const newBlocks = chunks.map((chunk, idx) => ({
      id: `blk-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      type: 'text',
      content: chunk,
      html: plainTextToSafeHtml(chunk),
      syncToken: Date.now() + idx,
    }));

    onInsertBlocks(newBlocks, replaceAll);
    setRawText('');
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Sparkles size={18} className="accent-icon" />
            <h3>Paste Text &amp; Convert to Handwritten Notes</h3>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <p className="modal-subtitle">
          Paste lecture text, PDF excerpts, or study material below. We&apos;ll convert it into
          your chosen handwriting style and optionally split paragraphs so you can drop diagrams
          anywhere between sections.
        </p>

        <textarea
          className="paste-wizard-textarea"
          autoFocus
          rows={10}
          placeholder="Paste your text here (Ctrl+V)..."
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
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
              Split into separate blocks by paragraph (easy to insert diagrams between them)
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
            disabled={!rawText.trim()}
            onClick={() => handleApply(false)}
          >
            Append to Current Note
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={!rawText.trim()}
            onClick={() => handleApply(true)}
          >
            Replace Note Content
          </button>
        </div>
      </div>
    </div>
  );
}
