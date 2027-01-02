import { ViewPlugin, type ViewUpdate } from '@codemirror/view';
import type { Extension } from '@codemirror/state';
import type { PluginManifest } from '@dripnex/plugin-api';

/**
 * CM6 extension that scrolls the cursor to the vertical center of the editor.
 * This creates a typewriter-like writing experience.
 */
function typewriterScroll(): Extension {
  return ViewPlugin.fromClass(
    class {
      update(update: ViewUpdate) {
        if (!update.selectionSet && !update.docChanged) return;

        // CodeMirror forbids reading the layout during an update.
        update.view.requestMeasure({
          key: this,
          read(view) {
            const coords = view.coordsAtPos(view.state.selection.main.head);
            if (!coords) return 0;
            const editor = view.dom.getBoundingClientRect();
            return coords.top - (editor.top + editor.height / 2);
          },
          write(offset, view) {
            // Leave small moves alone so the page does not twitch.
            if (Math.abs(offset) > 40) view.scrollDOM.scrollBy({ top: offset });
          },
        });
      }
    }
  );
}

export const typewriterModePlugin: PluginManifest = {
  id: 'dripnex-typewriter-mode',
  name: 'Typewriter Mode',
  version: '1.0.0',
  description: 'Keeps the cursor line centered in the editor for a focused writing experience',

  activate(context) {
    let enabled = context.config.get<boolean>('enabled') ?? false;
    let unregisterExt: (() => void) | null = null;

    const enable = () => {
      if (unregisterExt) return;
      unregisterExt = context.registerExtensions('typewriter-scroll', [typewriterScroll()]);
      context.log.info('Typewriter mode enabled');
    };

    const disable = () => {
      if (!unregisterExt) return;
      unregisterExt();
      unregisterExt = null;
      context.log.info('Typewriter mode disabled');
    };

    // Apply initial state
    if (enabled) {
      enable();
    }

    const unobserve = context.config.observe<boolean>('enabled', value => {
      enabled = Boolean(value);
      if (enabled) enable();
      else disable();
    });

    // Register toggle command
    const unregisterCommand = context.registerCommand(
      {
        id: 'toggle',
        name: 'Toggle Typewriter Mode',
        keybinding: { key: 'y', modifiers: ['Mod', 'Alt'] },
        icon: 'AlignCenter',
      },
      () => {
        enabled = !enabled;
        context.config.set('enabled', enabled);
        if (enabled) {
          enable();
        } else {
          disable();
        }
        return true;
      }
    );

    return {
      dispose() {
        unobserve();
        disable();
        unregisterCommand();
      },
    };
  },
};
