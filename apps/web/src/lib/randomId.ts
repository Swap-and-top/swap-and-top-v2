/**
 * A random id. The browser's own (crypto.randomUUID) only exists on a safe
 * address (https, or localhost): a phone on the laptop's network address
 * (http://192.168…) has none, so there one is made from random bytes, which
 * every browser has.
 */
export function randomId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
