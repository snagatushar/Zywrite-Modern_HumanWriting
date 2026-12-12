import React, { memo } from 'react';
import {
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Columns2,
} from 'lucide-react';
import { getHumanMicroStyle } from '../utils/humanizer';

const TABLE_PRESETS = [
  { label: 'Advantages vs Disadvantages', headers: ['Advantages', 'Disadvantages'] },
  { label: 'Pros vs Cons', headers: ['Pros', 'Cons'] },
  { label: 'Difference Between A & B', headers: ['Concept A', 'Concept B'] },
  { label: 'Term & Definition', headers: ['Term / Topic', 'Explanation'] },
];

const TableBlock = memo(function TableBlock({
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
  const headers = block.headers || ['Advantages', 'Disadvantages'];
  const rows = block.rows || [['', '']];
  const microStyle = getHumanMicroStyle(block.id, humanize);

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

  const handleAddRow = () => {
    const emptyRow = headers.map(() => '');
    onChange({ ...block, rows: [...rows, emptyRow] });
  };

  const handleDeleteRow = (rowIdx) => {
    if (rows.length <= 1) return;
    onChange({ ...block, rows: rows.filter((_, i) => i !== rowIdx) });
  };

  const handleAddColumn = () => {
    if (headers.length >= 5) return;
    const nextHeaders = [...headers, `Column ${headers.length + 1}`];
    const nextRows = rows.map((r) => [...r, '']);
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
          <span className="tbl-label">Quick Template:</span>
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
          <button type="button" className="diag-btn" onClick={handleAddRow}>
            <Plus size={13} />
            <span>Row</span>
          </button>
          <button
            type="button"
            className="diag-btn"
            disabled={headers.length >= 5}
            onClick={handleAddColumn}
            title="Add extra comparison column (up to 5)"
          >
            <Columns2 size={13} />
            <span>+ Col</span>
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
          <thead>
            <tr>
              {headers.map((header, colIdx) => (
                <th key={colIdx}>
                  <div className="th-inner">
                    <input
                      type="text"
                      className="table-header-input"
                      style={{ fontFamily, color: inkHex }}
                      value={header}
                      placeholder={`Column ${colIdx + 1}`}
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
          <tbody>
            {rows.map((row, rowIdx) => (
              <tr key={rowIdx}>
                {headers.map((_, colIdx) => (
                  <td key={colIdx}>
                    <textarea
                      className="table-cell-textarea"
                      style={{
                        fontFamily,
                        color: inkHex,
                        fontSize: `${Math.max(17, fontSize - 1)}px`,
                      }}
                      rows={2}
                      placeholder={
                        colIdx === 0 ? 'Write point...' : 'Write comparison point...'
                      }
                      value={row[colIdx] || ''}
                      onChange={(e) => handleCellChange(rowIdx, colIdx, e.target.value)}
                    />
                  </td>
                ))}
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
