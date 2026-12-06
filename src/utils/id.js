/**
 * Generates collision-resistant unique IDs using the Web Crypto API.
 */
export function createId(prefix = 'id') {
  if (typeof crypto !== 'undefined') {
    if (typeof crypto.randomUUID === 'function') {
      return `${prefix}-${crypto.randomUUID()}`;
    }
    if (typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(8);
      crypto.getRandomValues(bytes);
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `${prefix}-${Date.now()}-${hex}`;
    }
  }
  return `${prefix}-${Date.now()}`;
}
