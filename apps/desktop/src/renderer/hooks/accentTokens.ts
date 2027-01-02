import { isInkAccent } from '../ui/tokens/palette';
import { computeHoverColor, hexToRgb, readableTextOn } from '../utils/colorUtils';

/**
 * Inline tokens for an accent. Ink points at the text color so it follows the
 * color scheme; any other accent is a fixed color with readable text on top.
 */
export function accentTokens(accentColor: string): Record<string, string> {
  if (isInkAccent(accentColor)) {
    return {
      '--accent': 'var(--text-primary)',
      '--accent-primary': 'var(--text-primary)',
      '--accent-hover': 'color-mix(in srgb, var(--text-primary) 84%, var(--bg-elevated))',
      '--accent-muted': 'color-mix(in srgb, var(--text-primary) 18%, transparent)',
      '--text-on-accent': 'var(--on-ink)',
    };
  }
  const rgb = hexToRgb(accentColor);
  return {
    '--accent': accentColor,
    '--accent-primary': accentColor,
    '--accent-hover': computeHoverColor(accentColor),
    '--accent-muted': rgb
      ? `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.18)`
      : `color-mix(in srgb, ${accentColor} 18%, transparent)`,
    '--text-on-accent': readableTextOn(accentColor),
  };
}
