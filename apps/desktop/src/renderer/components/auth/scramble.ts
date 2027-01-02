const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * Stand-in for an encrypted note, for the sign-in screen only. It is not
 * encryption: it changes as a whole with every edit, the way real output does,
 * and grows with the text. Notes are encrypted by EncryptionService.
 */
export function scramble(text: string): string {
  let state = 2166136261;
  for (let i = 0; i < text.length; i++) {
    state = Math.imul(state ^ text.charCodeAt(i), 16777619) >>> 0;
  }
  state ||= 1;

  const length = text.length === 0 ? 0 : Math.ceil(text.length / 3) * 4;
  let out = '';
  for (let i = 0; i < length; i++) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    out += ALPHABET[state % ALPHABET.length];
  }
  return out;
}
