import { describe, expect, it } from 'vitest';
import { scramble } from '../scramble';

describe('scramble', () => {
  it('never shows the words, and is the same for the same text', () => {
    const out = scramble('Letter to Ana');
    expect(out).toMatch(/^[A-Za-z0-9+/]+$/);
    expect(out).not.toMatch(/Letter|Ana/);
    expect(scramble('Letter to Ana')).toBe(out);
  });

  it('changes as a whole when one letter changes', () => {
    const a = scramble('Letter to Ana');
    const b = scramble('Letter to Anb');
    const same = [...a].filter((ch, i) => ch === b[i]).length;
    expect(same).toBeLessThan(a.length / 2);
  });

  it('is empty for an empty note', () => {
    expect(scramble('')).toBe('');
  });
});
