/**
 * Strict DOMParser-based HTML sanitizer and safe DOM fragment builder.
 * Enforces input length, recursion depth, and total node caps (CWE-400 safe),
 * and builds fresh DOM nodes without setting innerHTML on live elements.
 */

const MAX_HTML_LEN = 400000;
const MAX_PLAIN_LEN = 200000;
const MAX_DOM_DEPTH = 32;
const MAX_DOM_NODES = 15000;

const ALLOWED_TAGS = new Set([
  'B',
  'STRONG',
  'I',
  'EM',
  'U',
  'S',
  'DEL',
  'MARK',
  'SPAN',
  'BR',
  'DIV',
  'P',
  'FONT',
]);

const SAFE_HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const SAFE_RGB_COLOR_RE =
  /^rgba?\(\d{1,3},\s?\d{1,3},\s?\d{1,3}(?:,\s?(?:0|1|0?\.\d{1,6}))?\)$/;
const SAFE_SIZE_RE = /^\d{1,3}(?:\.\d{1,2})?px$/i;
const SAFE_FONT_RE =
  /^(?:'[a-zA-Z0-9 -]{1,50}'|"[a-zA-Z0-9 -]{1,50}"|[a-zA-Z0-9 -]{1,50})(?:,\s?(?:cursive|sans-serif|serif|monospace))?$/;

function isSafeCssColor(val) {
  if (typeof val !== 'string' || val.length > 80) return false;
  const trimmed = val.trim().replace(/[ \t]+/g, ' ');
  if (trimmed === 'transparent') return true;
  return SAFE_HEX_COLOR_RE.test(trimmed) || SAFE_RGB_COLOR_RE.test(trimmed);
}

export function escapeHtml(str) {
  return String(str || '')
    .slice(0, MAX_PLAIN_LEN)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Converts plain text (including legacy ==highlight== markers) into safe HTML
 * using strict per-line O(n) linear scanning (no quadratic search or backtracking).
 */
export function plainTextToSafeHtml(text) {
  if (typeof text !== 'string' || !text) return '';
  const escaped = escapeHtml(text);
  const lines = escaped.split('\n');
  const outLines = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.includes('==')) {
      outLines.push(line);
      continue;
    }

    const parts = [];
    let cursor = 0;
    while (cursor < line.length) {
      const start = line.indexOf('==', cursor);
      if (start === -1) {
        parts.push(line.slice(cursor));
        break;
      }
      const end = line.indexOf('==', start + 2);
      if (end === -1) {
        parts.push(line.slice(cursor));
        break;
      }
      if (end === start + 2) {
        parts.push(line.slice(cursor, start + 2));
        cursor = start + 2;
        continue;
      }
      parts.push(line.slice(cursor, start));
      parts.push('<span style="background-color: rgba(253, 224, 71, 0.65);">');
      parts.push(line.slice(start + 2, end));
      parts.push('</span>');
      cursor = end + 2;
    }
    outLines.push(parts.join(''));
  }

  return outLines.join('<br>');
}

function buildCleanedNode(node, state, depth) {
  if (depth > MAX_DOM_DEPTH || state.count >= MAX_DOM_NODES) {
    return null;
  }
  state.count += 1;

  if (node.nodeType === Node.TEXT_NODE) {
    return document.createTextNode(node.textContent || '');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const tag = node.tagName.toUpperCase();
  if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT') {
    return null;
  }

  if (!ALLOWED_TAGS.has(tag)) {
    const frag = document.createDocumentFragment();
    for (const child of Array.from(node.childNodes)) {
      if (state.count >= MAX_DOM_NODES) break;
      const cleanedChild = buildCleanedNode(child, state, depth + 1);
      if (cleanedChild) frag.appendChild(cleanedChild);
    }
    return frag;
  }

  const outTag = tag === 'FONT' || tag === 'MARK' ? 'SPAN' : tag;
  const el = document.createElement(outTag.toLowerCase());

  if (node.classList.contains('hand-u')) {
    el.classList.add('hand-u');
  }
  if (node.classList.contains('hand-u-wavy')) {
    el.classList.add('hand-u-wavy');
  }

  const style = node.style;
  if (style) {
    const bg = style.backgroundColor?.trim();
    if (bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)' && isSafeCssColor(bg)) {
      el.style.backgroundColor = bg;
    } else if (tag === 'MARK') {
      el.style.backgroundColor = 'rgba(253, 224, 71, 0.65)';
    }

    if (style.color && isSafeCssColor(style.color)) {
      el.style.color = style.color.trim();
    }
    if (style.fontSize && style.fontSize.length <= 16 && SAFE_SIZE_RE.test(style.fontSize.trim())) {
      const px = Number.parseFloat(style.fontSize);
      if (px >= 10 && px <= 72) {
        el.style.fontSize = `${px}px`;
      }
    }
    if (
      style.fontFamily &&
      style.fontFamily.length <= 80 &&
      SAFE_FONT_RE.test(style.fontFamily.trim())
    ) {
      el.style.fontFamily = style.fontFamily.trim();
    }
    if (
      style.textDecorationLine === 'underline' ||
      style.textDecoration === 'underline' ||
      style.textDecorationLine === 'line-through' ||
      style.textDecoration === 'line-through'
    ) {
      el.style.textDecoration =
        style.textDecorationLine === 'line-through' || style.textDecoration === 'line-through'
          ? 'line-through'
          : 'underline';
    }
    if (style.fontStyle === 'italic') {
      el.style.fontStyle = 'italic';
    }
  }

  if (tag === 'FONT' && node.getAttribute('color')) {
    const col = node.getAttribute('color').trim();
    if (isSafeCssColor(col)) el.style.color = col;
  }

  for (const child of Array.from(node.childNodes)) {
    if (state.count >= MAX_DOM_NODES) break;
    const cleanedChild = buildCleanedNode(child, state, depth + 1);
    if (cleanedChild) el.appendChild(cleanedChild);
  }
  return el;
}

/**
 * Builds a sanitized DocumentFragment from an HTML string without setting innerHTML
 * on any live DOM element.
 */
export function buildSafeDomFragment(dirtyHtml) {
  const frag = document.createDocumentFragment();
  if (typeof dirtyHtml !== 'string' || !dirtyHtml) return frag;

  const bounded = dirtyHtml.slice(0, MAX_HTML_LEN);
  if (typeof DOMParser === 'undefined') {
    frag.appendChild(document.createTextNode(bounded));
    return frag;
  }

  const doc = new DOMParser().parseFromString(bounded, 'text/html');
  const state = { count: 0 };
  for (const child of Array.from(doc.body.childNodes)) {
    if (state.count >= MAX_DOM_NODES) break;
    const cleaned = buildCleanedNode(child, state, 0);
    if (cleaned) frag.appendChild(cleaned);
  }
  return frag;
}

export function sanitizeRichHtml(dirtyHtml) {
  if (typeof dirtyHtml !== 'string' || !dirtyHtml) return '';
  if (typeof DOMParser === 'undefined') {
    return escapeHtml(dirtyHtml);
  }
  const container = document.createElement('div');
  container.appendChild(buildSafeDomFragment(dirtyHtml));
  return container.innerHTML;
}

export function htmlToPlainText(html) {
  if (typeof html !== 'string' || !html || typeof DOMParser === 'undefined') return '';
  const doc = new DOMParser().parseFromString(html.slice(0, MAX_HTML_LEN), 'text/html');
  const parts = [];
  const walk = (node, depth = 0) => {
    if (depth > MAX_DOM_DEPTH || parts.length > MAX_DOM_NODES) return;
    if (node.nodeType === Node.TEXT_NODE) {
      parts.push(node.textContent || '');
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = node.tagName.toUpperCase();
    if (tag === 'BR') {
      parts.push('\n');
      return;
    }
    const isBlock = tag === 'DIV' || tag === 'P';
    if (isBlock && parts.length > 0 && parts[parts.length - 1] !== '\n') {
      parts.push('\n');
    }
    for (const child of Array.from(node.childNodes)) {
      walk(child, depth + 1);
    }
    if (isBlock && parts[parts.length - 1] !== '\n') {
      parts.push('\n');
    }
  };
  walk(doc.body, 0);
  return parts.join('').trim();
}
