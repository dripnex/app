import { describe, expect, it } from 'vitest';
import { ACCENT_OPTIONS, INK_ACCENT } from '../../ui/tokens/palette';
import { accentTokens } from '../accentTokens';

describe('accentTokens', () => {
  it('points ink at the text color so it follows light and dark', () => {
    const tokens = accentTokens(INK_ACCENT.toUpperCase());
    expect(tokens['--accent']).toBe('var(--text-primary)');
    expect(tokens['--text-on-accent']).toBe('var(--on-ink)');
  });

  it('puts dark text on light accents and light text on dark ones', () => {
    expect(accentTokens('#5eead4')['--text-on-accent']).toBe('#1b2023');
    expect(accentTokens('#0f5c75')['--text-on-accent']).toBe('#ffffff');
  });

  it('sets the same tokens for every accent, so none is left over after a switch', () => {
    const names = Object.keys(accentTokens(INK_ACCENT)).sort();
    for (const { value } of ACCENT_OPTIONS) {
      expect(Object.keys(accentTokens(value)).sort()).toEqual(names);
    }
  });
});
