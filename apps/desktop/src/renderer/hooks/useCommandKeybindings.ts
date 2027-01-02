import { useEffect } from 'react';
import { EditorView } from '@codemirror/view';
import { allowsAppCommandInForm, ownsEscape, resolveCommandContext } from '../utils/commandContext';
import { editorBindsKey, eventToKeybinding, findCommandForKey } from '../utils/commandKeys';
import { registry, getEditorView } from './useCommandRegistry';

/**
 * Check if the event target is a form input (text field, textarea, select).
 * App commands should not fire when the user is typing in a form.
 */
function isFormInput(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
}

interface UseCommandKeybindingsOptions {
  /** Handler for Escape key cascading behavior */
  onEscape?: () => void;
}

/**
 * Global keyboard handler that routes keybindings through the CommandRegistry.
 * Replaces useKeyboardShortcuts.
 *
 * - Editor commands only fire when CodeMirror is focused
 * - note-list commands (j/k) only fire when the editor is not focused
 * - App commands skip form inputs (except when coming from CM editor)
 * - Global commands fire everywhere
 */
export function useCommandKeybindings(options?: UseCommandKeybindingsOptions): void {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Handle Escape separately (cascading behavior)
      if (e.key === 'Escape') {
        if (ownsEscape(e.target)) return;
        options?.onEscape?.();
        return;
      }

      const context = resolveCommandContext(e.target);
      const kb = eventToKeybinding(e);
      if (!kb) return;
      if (kb.modifiers.length === 0 && context !== 'note-list') return;

      const surface =
        context === 'editor' && e.target instanceof Element ? e.target.closest('.cm-editor') : null;
      const focused = surface instanceof HTMLElement ? EditorView.findFromDOM(surface) : null;
      const taken = focused !== null && editorBindsKey(focused.state, e);
      let command = findCommandForKey(registry, kb, context, taken);

      // If in editor context and command is editor-specific, check view exists
      if (command?.context === 'editor') {
        const view = getEditorView();
        if (!view) command = undefined;
      }

      // For app commands, skip if user is in a form input (but not CodeMirror).
      // Settings stays available so Ctrl/Cmd+, works from an email field.
      if (
        command?.context === 'app' &&
        context !== 'editor' &&
        isFormInput(e.target) &&
        !allowsAppCommandInForm(command.id)
      ) {
        return;
      }

      if (command) {
        e.preventDefault();
        e.stopPropagation();
        void registry.dispatch(command.id);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [options]);
}
