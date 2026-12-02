/**
 * Cleans pasted text (from AI tools, PDFs, or web pages) into neat,
 * student-notebook-friendly plain text ready for handwritten rendering.
 */
export function humanizePastedText(rawText) {
  if (!rawText) return '';

  let text = rawText
    // Normalize Windows/Mac line endings
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // Remove zero-width characters
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    // Convert markdown headings (# Title) into clean underlined-style headers
    .replace(/^#{1,6}\s+(.+)$/gm, (_, heading) => `${heading.trim().toUpperCase()}:`)
    // Strip markdown bold/italic asterisks & underscores while keeping text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    // Convert markdown bullets (* or -) into clean handwritten bullets
    .replace(/^\s*[-*•]\s+/gm, '→ ')
    // Collapse 3+ blank lines into max 2
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // Fix awkward PDF mid-sentence line wraps while keeping paragraph breaks
  const lines = text.split('\n');
  const merged = [];
  for (let i = 0; i < lines.length; i++) {
    const curr = lines[i].trimEnd();
    const next = lines[i + 1]?.trim();

    if (
      curr &&
      next &&
      !/[.!?:;]$/.test(curr) &&
      !/^(→|\d+[.)]|[-*•]|[A-Z0-9\s]{3,}:)/.test(next) &&
      !/^(→|\d+[.)]|[A-Z0-9\s]{3,}:)/.test(curr) &&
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
  const tilt = ((hash % 9) - 4) * 0.08; // -0.32deg to +0.32deg
  const offsetX = ((hash % 7) - 3) * 0.5;
  return {
    transform: `rotate(${tilt.toFixed(2)}deg) translateX(${offsetX.toFixed(1)}px)`,
  };
}
