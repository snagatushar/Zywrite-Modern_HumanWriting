import React, { memo, useEffect, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Columns2,
  Copy,
  Check,
  AlignLeft,
  AlignCenter,
  EyeOff,
} from 'lucide-react';
import { getHumanMicroStyle } from '../utils/humanizer';
import { parseGridForTableCells, tableBlockToMarkdown } from '../utils/tableParser';

const TABLE_PRESETS = [
  { label: 'Advantages vs Disadvantages', headers: ['Advantages', 'Disadvantages'] },
  { label: 'Pros vs Cons', headers: ['Pros', 'Cons'] },
  { label: 'Difference Between A & B', headers: ['Concept A', 'Concept B'] },
  { label: 'Term & Explanation', headers: ['Term / Topic', 'Explanation'] },
  { label: 'Study Timetable', headers: ['Time / Slot', 'Topic', 'Status'] },
];

const MAX_COLS = 8;

const TableBlock = memo(function TableBlock({
  block,
  fontFamily,
  inkHex,
  fontSize,
  humanize,
  quizMode,
  onFocusBlock,
  onChange,
  onDelete,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
}) {
  const headers = block.headers || ['Advantages', 'Disadvantages'];
  const rows = block.rows || [['', '']];
  const hideHeader = Boolean(block.hideHeader);
  const align = block.align === 'center' ? 'center' : 'left';
  const microStyle = getHumanMicroStyle(block.id, humanize);
  const [activeCell, setActiveCell] = useState({ row: 0, col: 0 });
  const [copiedTable, setCopiedTable] = useState(false);
  const [revealedCells, setRevealedCells] = useState(() => new Set());
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleHeaderChange = (colIdx, val) => {
    const nextHeaders = headers.map((h, i) => (i === colIdx ? val : h));
    onChange({ ...block, headers: nextHeaders });
  };

  const handleCellChange = (rowIdx, colIdx, val) => {
    const nextRows = rows.map((row, r) =>
      r === rowIdx ? row.map((cell, c) => (c === colIdx ? val : cell)) : row
    );
    onChange({ ...block, rows: nextRows });
  };

  const handleAddRowAt = (index) => {
    const emptyRow = headers.map(() => '');
    const next = [...rows];
    const insertAt = Math.max(0, Math.min(next.length, index));
    next.splice(insertAt, 0, emptyRow);
    onChange({ ...block, rows: next });
  };

  const handleDeleteRow = (rowIdx) => {
    if (rows.length <= 1) return;
    onChange({ ...block, rows: rows.filter((_, i) => i !== rowIdx) });
  };

  const handleAddColumnAt = (index) => {
    if (headers.length >= MAX_COLS) return;
    const insertAt = Math.max(0, Math.min(headers.length, index));
    const nextHeaders = [...headers];
    nextHeaders.splice(insertAt, 0, `Column ${headers.length + 1}`);
    const nextRows = rows.map((r) => {
      const copy = [...r];
      copy.splice(insertAt, 0, '');
      return copy;
    });
    onChange({ ...block, headers: nextHeaders, rows: nextRows });
  };

  const handleDeleteColumn = (colIdx) => {
    if (headers.length <= 2) return;
    const nextHeaders = headers.filter((_, i) => i !== colIdx);
    const nextRows = rows.map((r) => r.filter((_, i) => i !== colIdx));
    onChange({ ...block, headers: nextHeaders, rows: nextRows });
  };

  const applyPreset = (preset) => {
    const colCount = preset.headers.length;
    const nextRows = rows.map((r) =>
      Array.from({ length: colCount }, (_, i) => r[i] || '')
    );
    onChange({
      ...block,
      title: preset.label,
      headers: [...preset.headers],
      rows: nextRows,
      hideHeader: false,
    });
  };

  const handleCopyMarkdown = () => {
    const md = tableBlockToMarkdown(block);
    if (!md || !navigator.clipboard?.writeText) return;
    void navigator.clipboard
      .writeText(md)
      .then(() => {
        setCopiedTable(true);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => setCopiedTable(false), 1800);
      })
      .catch(() => {});
  };

  const handleCellPaste = (e, startRow, startCol) => {
    const plain = e.clipboardData?.getData('text/plain') || '';
    const html = e.clipboardData?.getData('text/html') || '';
    const grid = parseGridForTableCells(plain, html);
    if (!grid || (grid.length === 1 && grid[0].length <= 1)) return;

    e.preventDefault();
    const neededCols = Math.min(
      MAX_COLS,
      Math.max(headers.length, startCol + Math.max(...grid.map((r) => r.length)))
    );
    const nextHeaders = Array.from(
      { length: neededCols },
      (_, i) => headers[i] || `Column ${i + 1}`
    );
    const neededRows = Math.min(100, Math.max(rows.length, startRow + grid.length));
    const nextRows = Array.from({ length: neededRows }, (_, r) =>
      Array.from({ length: neededCols }, (_, c) => rows[r]?.[c] || '')
    );

    for (let r = 0; r < grid.length && startRow + r < 100; r += 1) {
      for (let c = 0; c < grid[r].length && startCol + c < MAX_COLS; c += 1) {
        nextRows[startRow + r][startCol + c] = grid[r][c];
      }
    }

    onChange({ ...block, headers: nextHeaders, rows: nextRows });
  };

  const revealQuizCell = (r, c) => {
    if (!quizMode || c === 0) return;
    const key = `${r}:${c}`;
    setRevealedCells((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div
      data-block-id={block.id}
      className="note-table-card"
      onFocusCapture={() => onFocusBlock?.(block.id)}
    >
      <div className="table-toolbar no-print">
        <div className="table-preset-row">
          <span className="tbl-label">Template:</span>
          {TABLE_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className="tbl-preset-btn"
              onClick={() => applyPreset(p)}
            >
              {p.headers.join(' / ')}
            </button>
          ))}
        </div>

        <div className="table-actions-right">
          <button
            type="button"
            className="diag-btn"
            onClick={() => handleAddRowAt(activeCell.row)}
            title="Insert row above active cell"
          >
            <Plus size={12} />
            <span>Row ↑</span>
          </button>
          <button
            type="button"
            className="diag-btn"
            onClick={() => handleAddRowAt(activeCell.row + 1)}
            title="Insert row below active cell"
          >
            <Plus size={12} />
            <span>Row ↓</span>
          </button>
          <button
            type="button"
            className="diag-btn"
            disabled={headers.length >= MAX_COLS}
            onClick={() => handleAddColumnAt(activeCell.col + 1)}
            title={`Add column right (up to ${MAX_COLS})`}
          >
            <Columns2 size={13} />
            <span>+ Col</span>
          </button>
          <button
            type="button"
            className={`diag-btn ${hideHeader ? 'active' : ''}`}
            onClick={() => onChange({ ...block, hideHeader: !hideHeader })}
            title="Show or hide table header row"
          >
            <EyeOff size={12} />
            <span>{hideHeader ? 'No Head' : 'Header'}</span>
          </button>
          <button
            type="button"
            className="diag-btn"
            onClick={() => onChange({ ...block, align: align === 'center' ? 'left' : 'center' })}
            title="Toggle cell text alignment"
          >
            {align === 'center' ? <AlignCenter size={13} /> : <AlignLeft size={13} />}
          </button>
          <button
            type="button"
            className="diag-btn"
            onClick={handleCopyMarkdown}
            title="Copy table as Markdown"
          >
            {copiedTable ? <Check size={13} /> : <Copy size={13} />}
            <span>{copiedTable ? 'Copied' : 'Copy'}</span>
          </button>
          <div className="diagram-divider" />
          <button
            type="button"
            className="diag-btn"
            disabled={isFirst}
            onClick={() => onMoveUp(block.id, -1)}
            title="Move table up"
          >
            <ChevronUp size={14} />
          </button>
          <button
            type="button"
            className="diag-btn"
            disabled={isLast}
            onClick={() => onMoveDown(block.id, 1)}
            title="Move table down"
          >
            <ChevronDown size={14} />
          </button>
          <button
            type="button"
            className="diag-btn danger"
            onClick={() => onDelete(block.id)}
            title="Delete table"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <input
        type="text"
        className="table-title-input"
        style={{ fontFamily, color: inkHex }}
        placeholder="Table Title (e.g. Advantages vs Disadvantages)..."
        value={block.title || ''}
        onChange={(e) => onChange({ ...block, title: e.target.value })}
      />

      <div className="hand-table-scroll" style={microStyle}>
        <table className="hand-table">
          {!hideHeader && (
            <thead>
              <tr>
                {headers.map((header, colIdx) => (
                  <th key={colIdx}>
                    <div className="th-inner">
                      <input
                        type="text"
                        className="table-header-input"
                        style={{ fontFamily, color: inkHex, textAlign: align }}
                        value={header}
                        placeholder={`Column ${colIdx + 1}`}
                        onFocus={() => setActiveCell({ row: 0, col: colIdx })}
                        onChange={(e) => handleHeaderChange(colIdx, e.target.value)}
                      />
                      {headers.length > 2 && (
                        <button
                          type="button"
                          className="tbl-col-del no-print"
                          title="Remove column"
                          onClick={() => handleDeleteColumn(colIdx)}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </th>
                ))}
                <th className="tbl-row-action-col no-print" />
              </tr>
            </thead>
          )}
          <tbody>
            {rows.map((row, rowIdx) => (
              <tr key={rowIdx}>
                {headers.map((_, colIdx) => {
                  const isHiddenQuiz =
                    quizMode && colIdx > 0 && !revealedCells.has(`${rowIdx}:${colIdx}`);
                  return (
                    <td
                      key={colIdx}
                      className={isHiddenQuiz ? 'quiz-hidden-cell' : ''}
                    >
                      <textarea
                        className="table-cell-textarea"
                        style={{
                          fontFamily,
                          color: inkHex,
                          fontSize: `${Math.max(17, fontSize - 1)}px`,
                          textAlign: align,
                        }}
                        rows={2}
                        placeholder={
                          colIdx === 0 ? 'Write point...' : 'Write comparison point...'
                        }
                        value={row[colIdx] || ''}
                        onMouseDown={() => {
                          if (isHiddenQuiz) revealQuizCell(rowIdx, colIdx);
                        }}
                        onFocus={() => {
                          setActiveCell({ row: rowIdx, col: colIdx });
                          if (isHiddenQuiz) revealQuizCell(rowIdx, colIdx);
                        }}
                        onPaste={(e) => handleCellPaste(e, rowIdx, colIdx)}
                        onChange={(e) => handleCellChange(rowIdx, colIdx, e.target.value)}
                      />
                    </td>
                  );
                })}
                <td className="tbl-row-action-col no-print">
                  {rows.length > 1 && (
                    <button
                      type="button"
                      className="blk-icon-btn danger"
                      title="Delete row"
                      onClick={() => handleDeleteRow(rowIdx)}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});

export default TableBlock;
