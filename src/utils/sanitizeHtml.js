/**
 * Strict DOMParser-based HTML sanitizer for rich handwritten text blocks.
 * Allows only safe inline formatting tags and safe visual CSS properties
 * so imported backups or pasted text can never execute scripts (XSS-safe).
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

const SAFE_COLOR_RE =
  /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*(0|1|0?\.\d+))?\s*\)|transparent)$/i;
const SAFE_SIZE_RE = /^\d{1,3}(\.\d+)?px$/i;
const SAFE_FONT_RE = /^['"]?[a-zA-Z0-9\s-]+['"]?(,\s*(cursive|sans-serif|serif))?$/;

export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Converts plain text (including legacy ==highlight== markers) into safe HTML
 * for contentEditable initialization.
 */
export function plainTextToSafeHtml(text) {
  if (!text) return '';
  const escaped = escapeHtml(text);
  const withMarks = escaped.replace(
    /==(.+?)==/g,
    '<span style="background-color: rgba(253, 224, 71, 0.65);">$1</span>'
  );
  return withMarks.replace(/\n/g, '<br>');
}

export function sanitizeRichHtml(dirtyHtml) {
  if (typeof dirtyHtml !== 'string' || !dirtyHtml) return '';
  if (typeof DOMParser === 'undefined') {
    return escapeHtml(dirtyHtml);
  }

  const doc = new DOMParser().parseFromString(dirtyHtml, 'text/html');

  function cleanNode(node) {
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
        const cleanedChild = cleanNode(child);
        if (cleanedChild) frag.appendChild(cleanedChild);
      }
      return frag;
    }

    const outTag = tag === 'FONT' || tag === 'MARK' ? 'SPAN' : tag;
    const el = document.createElement(outTag.toLowerCase());

    // Preserve safe class names
    if (node.classList.contains('hand-u')) {
      el.classList.add('hand-u');
    }
    if (node.classList.contains('hand-u-wavy')) {
      el.classList.add('hand-u-wavy');
    }

    // Preserve safe inline styles
    const style = node.style;
    if (style) {
      const bg = style.backgroundColor?.trim();
      if (
        bg &&
        bg !== 'transparent' &&
        bg !== 'rgba(0, 0, 0, 0)' &&
        SAFE_COLOR_RE.test(bg)
      ) {
        el.style.backgroundColor = bg;
      } else if (tag === 'MARK') {
        el.style.backgroundColor = 'rgba(253, 224, 71, 0.65)';
      }
      if (style.color && SAFE_COLOR_RE.test(style.color.trim())) {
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

    // Handle <font size="..."> produced by some browsers' execCommand
    if (tag === 'FONT' && node.getAttribute('color')) {
      const col = node.getAttribute('color').trim();
      if (SAFE_COLOR_RE.test(col)) el.style.color = col;
    }

    for (const child of Array.from(node.childNodes)) {
      const cleanedChild = cleanNode(child);
      if (cleanedChild) el.appendChild(cleanedChild);
    }
    return el;
  }

  const container = document.createElement('div');
  for (const child of Array.from(doc.body.childNodes)) {
    const cleaned = cleanNode(child);
    if (cleaned) container.appendChild(cleaned);
  }
  return container.innerHTML;
}

export function htmlToPlainText(html) {
  if (!html || typeof DOMParser === 'undefined') return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.innerText || doc.body.textContent || '').trim();
}
