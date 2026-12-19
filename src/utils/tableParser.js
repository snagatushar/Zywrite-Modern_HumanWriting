import { createId } from './id';

const MAX_TABLE_COLS = 8;
const MAX_TABLE_ROWS = 100;

function normalizeCell(raw) {
  return String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/\u00a0/g, ' ')
    .trim()
    .slice(0, 4000);
}

function splitMarkdownPipeRow(line) {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return null;
  const parts = trimmed.split('|').map((cell) => cell.trim());
  if (trimmed.startsWith('|')) parts.shift();
  if (trimmed.endsWith('|')) parts.pop();
  if (parts.length < 2) return null;
  return parts.slice(0, MAX_TABLE_COLS).map((c) => normalizeCell(c));
}

function isMarkdownDividerRow(line) {
  const cells = splitMarkdownPipeRow(line);
  if (!cells || cells.length < 2) return false;
  return cells.every((cell) => {
    const clean = cell.replace(/:/g, '').trim();
    if (clean.length < 2) return false;
    for (let i = 0; i < clean.length; i += 1) {
      if (clean[i] !== '-') return false;
    }
    return true;
  });
}

function buildTableBlockFromMatrix(matrix, title = 'Imported Table', hasExplicitHeader = true) {
  if (!Array.isArray(matrix) || matrix.length === 0) return null;
  const colCount = Math.min(
    MAX_TABLE_COLS,
    Math.max(2, ...matrix.map((r) => (Array.isArray(r) ? r.length : 0)))
  );

  const normalizedRows = matrix
    .slice(0, MAX_TABLE_ROWS + 1)
    .map((r) => Array.from({ length: colCount }, (_, idx) => normalizeCell(r?.[idx] || '')));

  let headers;
  let rows;
  if (hasExplicitHeader && normalizedRows.length >= 1) {
    headers = normalizedRows[0].map((h, i) => h || `Column ${i + 1}`);
    rows = normalizedRows.slice(1);
    if (rows.length === 0) {
      rows = [Array.from({ length: colCount }, () => '')];
    }
  } else {
    headers = Array.from({ length: colCount }, (_, i) => `Column ${i + 1}`);
    rows = normalizedRows;
  }

  return {
    id: createId('tbl'),
    type: 'table',
    title: String(title || 'Imported Table').slice(0, 160),
    headers,
    rows: rows.slice(0, MAX_TABLE_ROWS),
    hideHeader: !hasExplicitHeader,
  };
}

/**
 * Parses an HTML clipboard snippet containing <table>...</table> into a Zywrite table block
 * (returns null if no multi-cell table exists).
 */
export function parseHtmlTableMatrix(htmlString) {
  if (typeof htmlString !== 'string' || !htmlString.toLowerCase().includes('<table')) {
    return null;
  }
  if (typeof DOMParser === 'undefined') return null;
  const bounded = htmlString.slice(0, 300000);
  const doc = new DOMParser().parseFromString(bounded, 'text/html');
  const tableEl = doc.querySelector('table');
  if (!tableEl) return null;

  const trs = Array.from(tableEl.querySelectorAll('tr')).slice(0, MAX_TABLE_ROWS + 1);
  const matrix = [];
  let firstRowIsTh = false;

  trs.forEach((tr, rowIdx) => {
    const cells = Array.from(tr.querySelectorAll('th, td')).slice(0, MAX_TABLE_COLS);
    if (cells.length === 0) return;
    if (rowIdx === 0 && cells.every((c) => c.tagName.toUpperCase() === 'TH')) {
      firstRowIsTh = true;
    }
    matrix.push(cells.map((c) => normalizeCell(c.textContent || '')));
  });

  if (matrix.length === 0) return null;
  const maxCols = Math.max(...matrix.map((r) => r.length));
  if (maxCols < 2 && matrix.length < 2) return null;

  const caption = normalizeCell(tableEl.querySelector('caption')?.textContent || '');
  let hasOnlySingleTable = false;
  if (doc.body && doc.body.querySelectorAll('table').length === 1) {
    tableEl.remove();
    hasOnlySingleTable = !normalizeCell(doc.body.textContent || '');
  }
  return {
    matrix,
    hasHeader: firstRowIsTh || Boolean(tableEl.querySelector('thead')),
    title: caption || 'Pasted Table',
    hasOnlySingleTable,
  };
}

/**
 * Parses mixed clipboard text (plain text + Markdown pipe tables + TSV spreadsheet tables)
 * or HTML table clipboard data into an ordered list of `{ kind: 'text' | 'table', ... }` segments.
 */
export function extractTablesAndTextFromClipboard(plainText, htmlText) {
  const htmlParsed = parseHtmlTableMatrix(htmlText);
  const plain = typeof plainText === 'string' ? plainText.slice(0, 200000).replace(/\r\n/g, '\n').replace(/\r/g, '\n') : '';

  if (htmlParsed?.hasOnlySingleTable) {
    const tbl = buildTableBlockFromMatrix(
      htmlParsed.matrix,
      htmlParsed.title,
      htmlParsed.hasHeader || htmlParsed.matrix.length >= 2
    );
    return tbl ? [{ kind: 'table', table: tbl }] : [];
  }

  if (!plain.trim()) return [];
  const lines = plain.split('\n');
  const segments = [];
  let textBuf = [];

  const flushText = () => {
    const joined = textBuf.join('\n').trim();
    if (joined) {
      segments.push({ kind: 'text', text: joined });
    }
    textBuf = [];
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // 1. Detect Markdown pipe table (header row + |---|---| divider + rows)
    const pipeHeader = splitMarkdownPipeRow(line);
    if (pipeHeader && i + 1 < lines.length && isMarkdownDividerRow(lines[i + 1])) {
      flushText();
      const matrix = [pipeHeader];
      i += 2;
      while (i < lines.length && matrix.length <= MAX_TABLE_ROWS) {
        const row = splitMarkdownPipeRow(lines[i]);
        if (!row) break;
        matrix.push(row);
        i += 1;
      }
      const tbl = buildTableBlockFromMatrix(matrix, 'Comparison Table', true);
      if (tbl) segments.push({ kind: 'table', table: tbl });
      continue;
    }

    // 2. Detect Tab-Separated (Excel / Google Sheets) table (at least 2 consecutive lines with tabs)
    if (line.includes('\t')) {
      const firstCells = line.split('\t').map((c) => normalizeCell(c));
      if (firstCells.length >= 2 && i + 1 < lines.length && lines[i + 1].includes('\t')) {
        flushText();
        const matrix = [firstCells];
        i += 1;
        while (i < lines.length && matrix.length <= MAX_TABLE_ROWS) {
          if (!lines[i].includes('\t')) break;
          matrix.push(lines[i].split('\t').slice(0, MAX_TABLE_COLS).map((c) => normalizeCell(c)));
          i += 1;
        }
        const tbl = buildTableBlockFromMatrix(matrix, 'Imported Sheet Table', true);
        if (tbl) segments.push({ kind: 'table', table: tbl });
        continue;
      }
    }

    textBuf.push(line);
    i += 1;
  }

  flushText();

  // Fallback: if HTML had multiple cells/tables not caught by plain-text tabs/pipes
  if (htmlParsed && !segments.some((s) => s.kind === 'table')) {
    const tbl = buildTableBlockFromMatrix(
      htmlParsed.matrix,
      htmlParsed.title,
      htmlParsed.hasHeader || htmlParsed.matrix.length >= 2
    );
    if (tbl) {
      return [{ kind: 'table', table: tbl }];
    }
  }

  return segments;
}

/**
 * Extracts a 2D cell grid for pasting directly into TableBlock cells (Excel / HTML / Markdown).
 */
export function parseGridForTableCells(plainText, htmlText) {
  const htmlParsed = parseHtmlTableMatrix(htmlText);
  if (htmlParsed?.matrix?.length) {
    return htmlParsed.matrix;
  }
  const plain = typeof plainText === 'string' ? plainText.slice(0, 100000).replace(/\r\n/g, '\n').replace(/\r/g, '\n') : '';
  if (!plain.trim()) return null;

  const lines = plain.split('\n').filter((l) => l.trim().length > 0);
  if (lines.length > 0 && lines.every((l) => l.includes('\t'))) {
    return lines.slice(0, MAX_TABLE_ROWS).map((l) => l.split('\t').slice(0, MAX_TABLE_COLS).map(normalizeCell));
  }
  const mdRows = [];
  for (const l of lines) {
    if (isMarkdownDividerRow(l)) continue;
    const row = splitMarkdownPipeRow(l);
    if (!row) return null;
    mdRows.push(row);
  }
  return mdRows.length > 0 ? mdRows : null;
}

export function tableBlockToMarkdown(block) {
  if (!block) return '';
  const headers = Array.isArray(block.headers) ? block.headers : [];
  const rows = Array.isArray(block.rows) ? block.rows : [];
  if (headers.length === 0) return '';
  const out = [];
  if (block.title) out.push(`### ${block.title}`);
  out.push(`| ${headers.map((h) => String(h || '').replace(/\n/g, ' ')).join(' | ')} |`);
  out.push(`| ${headers.map(() => '---').join(' | ')} |`);
  for (const row of rows) {
    out.push(
      `| ${headers.map((_, i) => String(row?.[i] || '').replace(/\n/g, ' ')).join(' | ')} |`
    );
  }
  return out.join('\n');
}
