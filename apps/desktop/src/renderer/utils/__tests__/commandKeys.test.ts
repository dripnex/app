import { CommandRegistry } from '@dripnex/command-registry';
import { describe, expect, it } from 'vitest';
import { eventToKeybinding, findCommandForKey } from '../commandKeys';

const key = (init: Partial<KeyboardEvent>) =>
  eventToKeybinding({
    key: '',
    code: '',
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    ...init,
  });

describe('eventToKeybinding', () => {
  it('reads the letter behind a macOS Option character', () => {
    expect(key({ key: '\u2020', code: 'KeyT', metaKey: true, altKey: true })).toEqual({
      key: 't',
      modifiers: ['Mod', 'Alt'],
    });
  });

  it('ignores a modifier on its own', () => {
    expect(key({ key: 'Meta', metaKey: true })).toBeNull();
  });
});

describe('findCommandForKey', () => {
  const registry = new CommandRegistry();
  const add = (id: string, context: 'app' | 'editor' | 'note-list', k: string, mod = true) =>
    registry.register({
      id,
      name: id,
      category: 'app',
      context,
      defaultKeybinding: { key: k, modifiers: mod ? ['Mod'] : [] },
      execute: () => true,
    });
  add('app:palette', 'app', 'p');
  add('app:bold-clash', 'app', 'b');
  add('editor:bold', 'editor', 'b');
  add('app:plain', 'app', 'x', false);

  const find = (k: string, context: 'app' | 'editor' | 'note-list', mod = true) =>
    findCommandForKey(registry, { key: k, modifiers: mod ? ['Mod'] : [] }, context)?.id;

  it('runs app shortcuts from the editor and the note list', () => {
    expect(find('p', 'editor')).toBe('app:palette');
    expect(find('p', 'note-list')).toBe('app:palette');
  });

  it('lets the focused surface win', () => {
    expect(find('b', 'editor')).toBe('editor:bold');
  });

  it('never turns a plain letter into an app shortcut', () => {
    expect(find('x', 'note-list', false)).toBeUndefined();
  });
});
