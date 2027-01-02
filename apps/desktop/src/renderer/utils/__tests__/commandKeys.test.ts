import { defaultKeymap } from '@codemirror/commands';
import { searchKeymap } from '@codemirror/search';
import { EditorState } from '@codemirror/state';
import { keymap } from '@codemirror/view';
import { CommandRegistry } from '@dripnex/command-registry';
import { describe, expect, it } from 'vitest';
import { editorBindsKey, eventToKeybinding, findCommandForKey } from '../commandKeys';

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

  it('leaves a chord the editor binds itself to the editor', () => {
    const p = { key: 'p', modifiers: ['Mod' as const] };
    expect(findCommandForKey(registry, p, 'editor', true)).toBeUndefined();
  });

  it('never turns a plain letter into an app shortcut', () => {
    expect(find('x', 'note-list', false)).toBeUndefined();
  });
});

describe('editorBindsKey', () => {
  const state = EditorState.create({
    extensions: keymap.of([...defaultKeymap, ...searchKeymap]),
  });
  const binds = (apple: boolean, k: string, held: Partial<KeyboardEvent>) =>
    editorBindsKey(
      state,
      { key: k, code: '', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...held },
      apple
    );

  it.each(['d', 'g', '[', ']'])('keeps Mod+%s for the editor', k => {
    expect(binds(true, k, { metaKey: true })).toBe(true);
    expect(binds(false, k, { ctrlKey: true })).toBe(true);
  });

  it.each(['n', 'p', 'o'])('frees Mod+%s for the app, but not Ctrl+%s on a Mac', k => {
    expect(binds(true, k, { metaKey: true })).toBe(false);
    expect(binds(false, k, { ctrlKey: true })).toBe(false);
    expect(binds(true, k, { ctrlKey: true })).toBe(true);
  });
});
