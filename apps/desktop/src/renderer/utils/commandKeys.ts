import type {
  CommandContext,
  KeyBinding,
  KeyModifier,
  RegisteredCommand,
} from '@dripnex/command-registry';
import { keymap, type EditorView } from '@codemirror/view';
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
 * work from the editor and the note list when that surface does not use them:
 * `taken` says the editor binds the chord itself, outside the registry.
 */
export function findCommandForKey(
  lookup: KeybindingLookup,
  kb: KeyBinding,
  context: LiveCommandContext,
  taken = false
): RegisteredCommand | undefined {
  const own = lookup.findByKeybinding(kb, context);
  if (own || taken || context === 'app' || kb.modifiers.length === 0) return own;
  return lookup.findByKeybinding(kb, 'app');
}

const CHORD_ALIASES: Record<string, string> = { Cmd: 'Meta', Control: 'Ctrl' };

/** True when CodeMirror has its own binding for this chord, such as Mod+D. */
export function editorBindsKey(
  state: EditorView['state'],
  e: KeyEvent,
  apple = /Mac|iPhone|iPad/.test(navigator.platform)
): boolean {
  const base = eventToKeybinding(e);
  if (!base) return false;
  const pressed = chord(base.key, [
    e.metaKey && 'Meta',
    e.ctrlKey && 'Ctrl',
    e.shiftKey && 'Shift',
    e.altKey && 'Alt',
  ]);

  return state
    .facet(keymap)
    .flat()
    .some(binding => {
      const name = (apple ? binding.mac : undefined) ?? binding.key;
      if (!name) return false;
      const parts = name.split(/-(?!$)/);
      const key = parts.pop() ?? '';
      const modifiers = parts.map(part =>
        part === 'Mod' ? (apple ? 'Meta' : 'Ctrl') : (CHORD_ALIASES[part] ?? part)
      );
      return chord(key, modifiers) === pressed;
    });
}

function chord(key: string, modifiers: Array<string | false>): string {
  return [...modifiers.filter(Boolean).sort(), key.toLowerCase()].join('-');
}
