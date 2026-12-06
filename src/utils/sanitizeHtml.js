/**
 * Strict DOMParser-based HTML sanitizer and safe DOM fragment builder.
 * Never assigns untrusted HTML strings to element.innerHTML; builds fresh
 * DOM nodes via createElement / createTextNode and replaceChildren().
 */

const ALLOWED_TAGS = new Set([
  'B',
  'STRONG',
  'I',
  'EM',
  'U',
  'MARK',
  'SPAN',
  'BR',
  'DIV',
  'P',
  'FONT',
]);

const SAFE_HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const SAFE_RGB_COLOR_RE =
  /^rgba?\(\d{1,3},\s?\d{1,3},\s?\d{1,3}(?:,\s?(?:0|1|0?\.\d+))?\)$/;
const SAFE_SIZE_RE = /^\d{1,3}(?:\.\d+)?px$/i;
const SAFE_FONT_RE = /^['"]?[a-zA-Z0-9 -]{1,50}['"]?(?:,\s?(?:cursive|sans-serif|serif))?$/;

function isSafeCssColor(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim().replace(/\s+/g, ' ');
  if (trimmed === 'transparent') return true;
  return SAFE_HEX_COLOR_RE.test(trimmed) || SAFE_RGB_COLOR_RE.test(trimmed);
}

export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Converts plain text (including legacy ==highlight== markers) into safe HTML
 * for serialized block storage.
 */
export function plainTextToSafeHtml(text) {
  if (!text) return '';
  const escaped = escapeHtml(text);
  const withMarks = escaped.replace(
    /==([^=\n]+)==/g,
    '<span style="background-color: rgba(253, 224, 71, 0.65);">$1</span>'
  );
  return withMarks.replace(/\n/g, '<br>');
}

function buildCleanedNode(node) {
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
      const cleanedChild = buildCleanedNode(child);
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
    if (style.fontSize && SAFE_SIZE_RE.test(style.fontSize.trim())) {
      const px = parseFloat(style.fontSize);
      if (px >= 10 && px <= 72) {
        el.style.fontSize = `${px}px`;
      }
    }
    if (style.fontFamily && SAFE_FONT_RE.test(style.fontFamily.trim())) {
      el.style.fontFamily = style.fontFamily.trim();
    }
    if (style.textDecorationLine === 'underline' || style.textDecoration === 'underline') {
      el.style.textDecoration = 'underline';
    }
  }

  if (tag === 'FONT' && node.getAttribute('color')) {
    const col = node.getAttribute('color').trim();
    if (isSafeCssColor(col)) el.style.color = col;
  }

  for (const child of Array.from(node.childNodes)) {
    const cleanedChild = buildCleanedNode(child);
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

  if (typeof DOMParser === 'undefined') {
    frag.appendChild(document.createTextNode(dirtyHtml));
    return frag;
  }

  const doc = new DOMParser().parseFromString(dirtyHtml, 'text/html');
  for (const child of Array.from(doc.body.childNodes)) {
    const cleaned = buildCleanedNode(child);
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
  if (!html || typeof DOMParser === 'undefined') return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.innerText || doc.body.textContent || '').trim();
}
