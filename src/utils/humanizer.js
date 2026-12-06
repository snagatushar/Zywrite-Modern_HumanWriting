/**
 * Cleans pasted text (from AI tools, PDFs, or web pages) into neat,
 * student-notebook-friendly plain text ready for handwritten rendering.
 * Uses linear-time patterns to avoid regex backtracking (ReDoS).
 */
export function humanizePastedText(rawText) {
  if (!rawText) return '';

  const text = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/^#{1,6}[ \t]+([^\n]+)$/gm, (_, heading) => `${heading.trim().toUpperCase()}:`)
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/^[ \t]*[-*•][ \t]+/gm, '→ ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const lines = text.split('\n');
  const merged = [];
  for (let i = 0; i < lines.length; i++) {
    const curr = lines[i].trimEnd();
    const next = lines[i + 1]?.trim();

    if (
      curr &&
      next &&
      !/[.!?:;]$/.test(curr) &&
      !/^(?:→|\d+[.)]|[-*•]|[A-Z0-9 ]{3,}:)/.test(next) &&
      !/^(?:→|\d+[.)]|[A-Z0-9 ]{3,}:)/.test(curr) &&
      curr.length > 48
    ) {
      merged.push(`${curr} ${next}`);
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
 */
export function getHumanMicroStyle(seedString, enabled) {
  if (!enabled) return {};
  let hash = 0;
  for (let i = 0; i < seedString.length; i++) {
    hash = (hash * 31 + seedString.charCodeAt(i)) % 997;
  }
  const tilt = ((hash % 9) - 4) * 0.08;
  const offsetX = ((hash % 7) - 3) * 0.5;
  return {
    transform: `rotate(${tilt.toFixed(2)}deg) translateX(${offsetX.toFixed(1)}px)`,
  };
}
