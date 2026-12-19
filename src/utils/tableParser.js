import { createId } from './id.js';

const MAX_TABLE_COLS = 8;
const MAX_TABLE_ROWS = 100;

function normalizeCell(raw) {
  return String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/\u00a0/g, ' ')
    .trim()
    .slice(0, 4000);
}

/**
 * O(n) linear splitter on tabs (\t+) or runs of 2+ spaces (ReDoS-safe).
 */
function splitAlignedColumns(line) {
  const clean = String(line || '').replace(/\u00a0/g, ' ').trim();
  if (!clean) return [];
  const cells = [];
  let current = '';
  let spaceRun = 0;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (ch === '\t') {
      if (spaceRun > 0) {
        current = current.slice(0, current.length - spaceRun);
        spaceRun = 0;
      }
      if (current.trim()) {
        cells.push(normalizeCell(current));
      } else if (cells.length > 0 || i > 0) {
        cells.push('');
      }
      current = '';
      while (i + 1 < clean.length && clean[i + 1] === '\t') {
        i += 1;
      }
      continue;
    }

    if (ch === ' ') {
      spaceRun += 1;
      current += ch;
      if (spaceRun === 2) {
        const prefix = current.slice(0, -2).trim();
        if (prefix) cells.push(normalizeCell(prefix));
        current = '';
      } else if (spaceRun > 2) {
        current = '';
      }
    } else {
      spaceRun = 0;
      current += ch;
    }
  }

  if (current.trim()) {
    cells.push(normalizeCell(current));
  }
  return cells.slice(0, MAX_TABLE_COLS);
}

function isSplitTokenPairCandidate(cell) {
  const s = String(cell || '').trim();
  const firstSpace = s.indexOf(' ');
  if (firstSpace <= 0) return false;
  const secondSpace = s.indexOf(' ', firstSpace + 1);
  if (secondSpace !== -1) return false;
  const left = s.slice(0, firstSpace);
  const right = s.slice(firstSpace + 1);
  const hasDigitOrSymbol = (tok) => /[\d.\-–:/]/.test(tok);
  return hasDigitOrSymbol(left) || hasDigitOrSymbol(right);
}

/**
 * Repairs rows that lost a multi-space boundary between compact tokens
 * (e.g. `1-126 255.0.0.0` in a 4-column row) to match the table header width.
 */
function repairAlignedMatrix(matrix) {
  if (!Array.isArray(matrix) || matrix.length < 2) return matrix;
  const headerLen = matrix[0]?.length || 0;
  if (headerLen < 2 || headerLen > MAX_TABLE_COLS) return matrix;

  return matrix.map((row, idx) => {
    if (idx === 0 || row.length >= headerLen) return row;
    const out = [];
    let needed = headerLen - row.length;
    for (let c = 0; c < row.length; c += 1) {
      const cell = row[c];
      if (needed > 0 && isSplitTokenPairCandidate(cell)) {
        const sp = cell.indexOf(' ');
        out.push(cell.slice(0, sp).trim(), cell.slice(sp + 1).trim());
        needed -= 1;
      } else {
        out.push(cell);
      }
    }
    return out;
  });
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
  if (typeof htmlString !== 'string') return null;
  const lower = htmlString.toLowerCase();
  const hasTableTag = lower.includes('<table');
  const hasAriaTable = lower.includes('role="table"') || lower.includes('role="grid"');
  if (!hasTableTag && !hasAriaTable) {
    return null;
  }
  if (typeof DOMParser === 'undefined') return null;
  const bounded = htmlString.slice(0, 300000);
  const doc = new DOMParser().parseFromString(bounded, 'text/html');

  const tableEl = doc.querySelector('table');
  const ariaTableEl = !tableEl ? doc.querySelector('[role="table"], [role="grid"]') : null;
  const rootEl = tableEl || ariaTableEl;
  if (!rootEl) return null;

  const rowSelector = tableEl ? 'tr' : '[role="row"]';
  const cellSelector = tableEl
    ? 'th, td'
    : '[role="columnheader"], [role="cell"], [role="gridcell"]';

  const trs = Array.from(rootEl.querySelectorAll(rowSelector)).slice(0, MAX_TABLE_ROWS + 1);
  const matrix = [];
  let firstRowIsTh = false;

  trs.forEach((tr, rowIdx) => {
    const cells = Array.from(tr.querySelectorAll(cellSelector)).slice(0, MAX_TABLE_COLS);
    if (cells.length === 0) return;
    if (
      rowIdx === 0 &&
      cells.every(
        (c) =>
          c.tagName.toUpperCase() === 'TH' ||
          c.getAttribute('role') === 'columnheader'
      )
    ) {
      firstRowIsTh = true;
    }
    matrix.push(cells.map((c) => normalizeCell(c.textContent || '')));
  });

  if (matrix.length === 0) return null;
  const maxCols = Math.max(...matrix.map((r) => r.length));
  if (maxCols < 2 && matrix.length < 2) return null;

  const caption = normalizeCell(rootEl.querySelector('caption')?.textContent || '');
  let hasOnlySingleTable = false;
  const allTablesSelector = tableEl ? 'table' : '[role="table"], [role="grid"]';
  if (doc.body && doc.body.querySelectorAll(allTablesSelector).length === 1) {
    rootEl.remove();
    hasOnlySingleTable = !normalizeCell(doc.body.textContent || '');
  }
  return {
    matrix,
    hasHeader: firstRowIsTh || Boolean(rootEl.querySelector('thead')),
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

    // 2. Detect Tab-Separated or Multi-Space-Aligned columns (PDF / ChatGPT / Docs / Sheets)
    const alignedFirst = splitAlignedColumns(line);
    if (
      alignedFirst.length >= 2 &&
      i + 1 < lines.length &&
      splitAlignedColumns(lines[i + 1]).length >= 2
    ) {
      flushText();
      const matrix = [alignedFirst];
      i += 1;
      while (i < lines.length && matrix.length <= MAX_TABLE_ROWS) {
        const nextCols = splitAlignedColumns(lines[i]);
        if (nextCols.length < 2) break;
        matrix.push(nextCols);
        i += 1;
      }
      const repaired = repairAlignedMatrix(matrix);
      const tbl = buildTableBlockFromMatrix(repaired, 'Table', true);
      if (tbl) segments.push({ kind: 'table', table: tbl });
      continue;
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
  if (lines.length > 0 && lines.every((l) => splitAlignedColumns(l).length >= 2)) {
    return repairAlignedMatrix(lines.slice(0, MAX_TABLE_ROWS).map((l) => splitAlignedColumns(l)));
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

/**
 * Explicit user conversion from selected/block plain text into an editable TableBlock.
 * Supports Markdown pipes, tabs, multi-space columns, comma/semicolon lists, and
 * falls back to whitespace-token grouping when pasted text collapsed all tabs/spaces.
 */
export function convertLooseTextToTableBlock(rawText) {
  const plain =
    typeof rawText === 'string'
      ? rawText.slice(0, 100000).replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\u00a0/g, ' ')
      : '';
  const nonEmptyLines = plain
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, MAX_TABLE_ROWS + 1);

  if (nonEmptyLines.length === 0) return null;

  // 1. Standard Markdown / TSV / Multi-Space pipeline
  const segments = extractTablesAndTextFromClipboard(plain, '');
  const detected = segments.find((s) => s.kind === 'table');
  if (detected?.table) {
    return detected.table;
  }

  // 2. Partial multi-space/tab rows (e.g. header had 2+ spaces, some rows collapsed)
  const alignedRows = nonEmptyLines.map((l) => splitAlignedColumns(l));
  if (alignedRows.some((r) => r.length >= 2)) {
    const repaired = repairAlignedMatrix(alignedRows);
    return buildTableBlockFromMatrix(repaired, 'Table', nonEmptyLines.length >= 2);
  }

  // 3. Comma or semicolon delimited rows (each line has at least 1 delimiter)
  for (const delim of [';', ',']) {
    const splitRows = nonEmptyLines.map((l) =>
      l.split(delim).slice(0, MAX_TABLE_COLS).map((c) => normalizeCell(c))
    );
    if (splitRows.every((r) => r.length >= 2)) {
      return buildTableBlockFromMatrix(splitRows, 'Table', nonEmptyLines.length >= 2);
    }
  }

  // 4. Key-value (`:` or ` - ` / ` -> ` / `→`) two-column list
  for (const sep of ['→', '->', ' - ', ':']) {
    const kvRows = nonEmptyLines.map((l) => {
      const idx = l.indexOf(sep);
      if (idx <= 0) return [l, ''];
      return [normalizeCell(l.slice(0, idx)), normalizeCell(l.slice(idx + sep.length))];
    });
    if (kvRows.filter((r) => r[1]).length >= Math.max(1, Math.floor(kvRows.length / 2))) {
      return buildTableBlockFromMatrix(kvRows, 'Comparison Table', false);
    }
  }

  // 5. Fallback: split whitespace-separated words cleanly (merge trailing words on overflow)
  const wordRows = nonEmptyLines.map((l) => l.split(/\s+/).filter(Boolean));
  const maxCols = Math.min(
    MAX_TABLE_COLS,
    Math.max(2, ...wordRows.map((r) => r.length))
  );
  // Estimate typical column count from data rows if >= 2 lines exist
  const sampleRow = wordRows[wordRows.length > 1 ? 1 : 0];
  const colCap = Math.min(MAX_TABLE_COLS, Math.max(2, Math.min(maxCols, sampleRow.length)));
  const normalized = wordRows.map((words) => {
    if (words.length <= colCap) return words;
    const head = words.slice(0, colCap - 1);
    head.push(words.slice(colCap - 1).join(' '));
    return head;
  });
  return buildTableBlockFromMatrix(normalized, 'Table', nonEmptyLines.length >= 2);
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
