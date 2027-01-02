import { describe, expect, it } from 'vitest';
import { CommandRegistry } from '@dripnex/command-registry';
import {
  allowsAppCommandInForm,
  findCommandForKey,
  resolveCommandContext,
} from '../commandContext';

function el(closestMatch?: string, tagName = 'DIV') {
  return {
    tagName,
    closest: (sel: string) => (sel === closestMatch ? {} : null),
  };
}

describe('resolveCommandContext', () => {
  it('is editor inside CodeMirror', () => {
    expect(resolveCommandContext(el('.cm-editor'), { querySelector: () => ({}) })).toBe('editor');
  });

  it('is app in a form, dialog, or preview even if the note list exists', () => {
    const list = { querySelector: (sel: string) => (sel === '[data-note-list]' ? {} : null) };
    expect(resolveCommandContext({ tagName: 'INPUT' }, list)).toBe('app');
    expect(resolveCommandContext(el('[data-preview]'), list)).toBe('app');
    expect(resolveCommandContext(el('[role="dialog"]'), list)).toBe('app');
  });

  it('is note-list when the list is mounted and the editor is not focused', () => {
    expect(
      resolveCommandContext(el(), {
        querySelector: (sel: string) => (sel === '[data-note-list]' ? {} : null),
      })
    ).toBe('note-list');
  });

  it('is app when there is no note list', () => {
    expect(resolveCommandContext(el(), { querySelector: () => null })).toBe('app');
  });
});

describe('findCommandForKey', () => {
  const registry = new CommandRegistry();
  const add = (id: string, context: 'app' | 'editor' | 'note-list', key: string, mod = true) =>
    registry.register({
      id,
      name: id,
      category: 'app',
      context,
      defaultKeybinding: { key, modifiers: mod ? ['Mod'] : [] },
      showInPalette: true,
      execute: () => true,
    });
  add('app:command-palette', 'app', 'p');
  add('app:bold-clash', 'app', 'b');
  add('editor:bold', 'editor', 'b');
  add('app:bare', 'app', 'x', false);

  it.each(['editor', 'note-list', 'app'] as const)('finds app commands from %s', context => {
    expect(findCommandForKey(registry, { key: 'p', modifiers: ['Mod'] }, context)?.id).toBe(
      'app:command-palette'
    );
  });

  it('prefers the command of the focused pane', () => {
    expect(findCommandForKey(registry, { key: 'b', modifiers: ['Mod'] }, 'editor')?.id).toBe(
      'editor:bold'
    );
  });

  it('never turns a bare key into an app command', () => {
    expect(findCommandForKey(registry, { key: 'x', modifiers: [] }, 'editor')).toBeUndefined();
  });
});

describe('allowsAppCommandInForm', () => {
  it('lets Open Settings through while typing in a field', () => {
    expect(allowsAppCommandInForm('app:open-settings')).toBe(true);
    expect(allowsAppCommandInForm('app:new-note')).toBe(false);
  });
});
