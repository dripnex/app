import { type EditorState, type Extension, RangeSetBuilder } from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  EditorView,
  ViewPlugin,
  type ViewUpdate,
} from '@codemirror/view';
import type { PluginManifest } from '@dripnex/plugin-api';

/**
 * Focus Mode — built-in plugin
 *
 * Dims everything except the paragraph with the cursor.
 */

/** First and last line (1-based) of the block of text around `pos`. */
export function paragraphLines(state: EditorState, pos: number): { first: number; last: number } {
  const blank = (n: number) => state.doc.line(n).text.trim() === '';
  let first = state.doc.lineAt(pos).number;
  let last = first;
  if (blank(first)) return { first, last };
  while (first > 1 && !blank(first - 1)) first--;
  while (last < state.doc.lines && !blank(last + 1)) last++;
  return { first, last };
}

const dimmed = Decoration.line({ class: 'cm-dimmed' });

function dimOthers(view: EditorView): DecorationSet {
  const { first, last } = paragraphLines(view.state, view.state.selection.main.head);
  const builder = new RangeSetBuilder<Decoration>();
  for (const { from, to } of view.visibleRanges) {
    for (let pos = from; pos <= to; ) {
      const line = view.state.doc.lineAt(pos);
      if (line.number < first || line.number > last) builder.add(line.from, line.from, dimmed);
      pos = line.to + 1;
    }
  }
  return builder.finish();
}

function focusParagraph(): Extension {
  return [
    ViewPlugin.fromClass(
      class {
        decorations: DecorationSet;
        constructor(view: EditorView) {
          this.decorations = dimOthers(view);
        }
        update(update: ViewUpdate) {
          if (update.docChanged || update.selectionSet || update.viewportChanged) {
            this.decorations = dimOthers(update.view);
          }
        }
      },
      { decorations: plugin => plugin.decorations }
    ),
    EditorView.theme({
      '.cm-line': { transition: 'opacity var(--transition-fast)' },
      '.cm-line.cm-dimmed': { opacity: '0.3' },
    }),
  ];
}

export const focusModePlugin: PluginManifest = {
  id: 'dripnex-focus-mode',
  name: 'Focus Mode',
  version: '1.0.0',
  description: 'Dims all content except the current paragraph for focused writing',

  activate(context) {
    let remove: (() => void) | null = null;

    const apply = (on: boolean) => {
      if (on && !remove) {
        remove = context.registerExtensions('focus-paragraph', [focusParagraph()]);
      } else if (!on && remove) {
        remove();
        remove = null;
      }
    };

    apply(context.config.get<boolean>('enabled') ?? false);
    const unobserve = context.config.observe<boolean>('enabled', value => apply(Boolean(value)));

    const unregisterCommand = context.registerCommand(
      {
        id: 'toggle',
        name: 'Toggle Focus Mode',
        keybinding: { key: 'f', modifiers: ['Mod', 'Alt'] },
        icon: 'Eye',
      },
      () => {
        const on = !remove;
        context.config.set('enabled', on);
        apply(on);
        return true;
      }
    );

    return {
      dispose() {
        apply(false);
        unobserve();
        unregisterCommand();
      },
    };
  },
};
