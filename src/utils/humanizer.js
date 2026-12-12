const MAX_INPUT_LEN = 200000;

function stripPairedMarker(line, marker) {
  let out = line;
  let searchFrom = 0;
  const mLen = marker.length;

  while (searchFrom < out.length) {
    const start = out.indexOf(marker, searchFrom);
    if (start === -1) break;
    const end = out.indexOf(marker, start + mLen);
    if (end === -1) break;
    if (end === start + mLen) {
      searchFrom = end + mLen;
      continue;
    }
    const inner = out.slice(start + mLen, end);
    out = out.slice(0, start) + inner + out.slice(end + mLen);
    searchFrom = start + inner.length;
  }
  return out;
}

function parseMarkdownHeading(line) {
  const trimmed = line.trim();
  let hashes = 0;
  while (hashes < trimmed.length && hashes < 7 && trimmed[hashes] === '#') {
    hashes += 1;
  }
  if (hashes >= 1 && hashes <= 6 && (trimmed[hashes] === ' ' || trimmed[hashes] === '\t')) {
    const title = trimmed.slice(hashes + 1).trim();
    if (title) return `${title.toUpperCase()}:`;
  }
  return null;
}

function parseBulletLine(line) {
  const leftTrimmed = line.trimStart();
  const first = leftTrimmed[0];
  const second = leftTrimmed[1];
  if ((first === '-' || first === '*' || first === '•') && (second === ' ' || second === '\t')) {
    return `→ ${leftTrimmed.slice(2).trimStart()}`;
  }
  return null;
}

function isListOrHeadingStart(line) {
  if (!line) return false;
  if (line.startsWith('→')) return true;
  if (line[0] === '-' || line[0] === '*' || line[0] === '•') return true;
  const colonIdx = line.indexOf(':');
  if (colonIdx >= 3 && colonIdx <= 60) {
    const prefix = line.slice(0, colonIdx);
    if (prefix === prefix.toUpperCase() && /[A-Z]/.test(prefix)) return true;
  }
  let digits = 0;
  while (digits < line.length && digits < 4 && line[digits] >= '0' && line[digits] <= '9') {
    digits += 1;
  }
  return digits > 0 && (line[digits] === '.' || line[digits] === ')');
}

/**
 * Cleans pasted text (from AI tools, PDFs, or web pages) into neat,
 * student-notebook-friendly plain text using strict O(n) linear parsing (ReDoS-safe).
 */
export function humanizePastedText(rawText) {
  if (typeof rawText !== 'string' || !rawText) return '';

  const bounded = rawText.slice(0, MAX_INPUT_LEN).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = bounded.split('\n');
  const cleanedLines = [];
  let consecutiveBlanks = 0;

  for (let i = 0; i < rawLines.length; i++) {
    let line = rawLines[i].replace(/[\u200B-\u200D\uFEFF]/g, '');

    const heading = parseMarkdownHeading(line);
    if (heading) {
      line = heading;
    } else {
      const bullet = parseBulletLine(line);
      if (bullet) line = bullet;
    }

    line = stripPairedMarker(line, '**');
    line = stripPairedMarker(line, '__');
    line = stripPairedMarker(line, '`');
    line = line.trimEnd();

    if (line === '') {
      consecutiveBlanks += 1;
      if (consecutiveBlanks <= 1 && cleanedLines.length > 0) {
        cleanedLines.push('');
      }
    } else {
      consecutiveBlanks = 0;
      cleanedLines.push(line);
    }
  }

  while (cleanedLines.length > 0 && cleanedLines[cleanedLines.length - 1] === '') {
    cleanedLines.pop();
  }

  // Merge awkward PDF mid-sentence line wraps while preserving paragraphs & headings
  const merged = [];
  for (let i = 0; i < cleanedLines.length; i++) {
    const curr = cleanedLines[i];
    const next = cleanedLines[i + 1];
    const lastChar = curr[curr.length - 1];
    const endsSentence =
      lastChar === '.' ||
      lastChar === '!' ||
      lastChar === '?' ||
      lastChar === ':' ||
      lastChar === ';';

    if (
      curr &&
      next &&
      !endsSentence &&
      curr.length > 48 &&
      !isListOrHeadingStart(curr) &&
      !isListOrHeadingStart(next.trim())
    ) {
      merged.push(`${curr} ${next.trim()}`);
      i += 1;
    } else {
      merged.push(curr);
    }
  }

  return merged.join('\n');
}

/**
 * Generates subtle deterministic micro-jitter for a block so "Humanize Feel"
 * gives organic pen-on-paper imperfection without jumping around as you type.
 * Rotation is disabled for multi-line text blocks so long pages never drift
 * across the left margin line.
 */
export function getHumanMicroStyle(seedString, enabled, options = {}) {
  if (!enabled) return {};
  let hash = 0;
  const s = String(seedString || '').slice(0, 64);
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) % 997;
  }
  const offsetX = (hash % 5) * 0.45; // 0px..+1.8px (never negative into left margin)
  if (options.allowRotate) {
    const tilt = ((hash % 9) - 4) * 0.08;
    return {
      transform: `rotate(${tilt.toFixed(2)}deg) translateX(${offsetX.toFixed(1)}px)`,
    };
  }
  return offsetX > 0 ? { transform: `translateX(${offsetX.toFixed(1)}px)` } : {};
}
