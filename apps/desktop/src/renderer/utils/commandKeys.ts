import type {
  CommandContext,
  KeyBinding,
  KeyModifier,
  RegisteredCommand,
} from '@dripnex/command-registry';
import type { LiveCommandContext } from './commandContext';

type KeyEvent = Pick<KeyboardEvent, 'key' | 'code' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>;

/** Convert a KeyboardEvent to a KeyBinding for matching. Null for a bare modifier. */
export function eventToKeybinding(e: KeyEvent): KeyBinding | null {
  if (['Meta', 'Control', 'Shift', 'Alt'].includes(e.key)) return null;

  const modifiers: KeyModifier[] = [];
  if (e.metaKey || e.ctrlKey) modifiers.push('Mod');
  if (e.shiftKey) modifiers.push('Shift');
  if (e.altKey) modifiers.push('Alt');

  // macOS reports Option+T as "\u2020". The physical key says which letter it was.
  const letter = e.altKey && !/^[\x20-\x7e]$/.test(e.key) ? /^Key([A-Z])$/.exec(e.code)?.[1] : null;
  return { key: (letter ?? e.key).toLowerCase(), modifiers };
}

interface KeybindingLookup {
  findByKeybinding(kb: KeyBinding, context?: CommandContext): RegisteredCommand | undefined;
}

/**
 * The focused surface gets the chord first. App shortcuts such as Mod+P still
 * work from the editor and the note list when that surface does not use them.
 */
export function findCommandForKey(
  lookup: KeybindingLookup,
  kb: KeyBinding,
  context: LiveCommandContext
): RegisteredCommand | undefined {
  const own = lookup.findByKeybinding(kb, context);
  if (own || context === 'app' || kb.modifiers.length === 0) return own;
  return lookup.findByKeybinding(kb, 'app');
}
