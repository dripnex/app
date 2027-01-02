/**
 * The sheet on the first screen: a small CodeMirror with the same Markdown
 * colors as the real editor, without plugins, sync or a note behind it.
 */

import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { syntaxHighlighting } from '@codemirror/language';
import { EditorState, Transaction } from '@codemirror/state';
import { drawSelection, EditorView, keymap, placeholder } from '@codemirror/view';
import { continueMarkupKeymap } from '@dripnex/commands';
import { createEditorTheme, markdownHighlighting } from './editorTheme';

export interface WelcomeSheetHandle {
  focus(): void;
  /** Replace the text. Written out quickly unless motion is reduced. */
  write(text: string): void;
  /** Replace the text at once and keep the cursor where it is. */
  set(text: string): void;
  /** Put `mark` on a line of its own, or inline, and leave the cursor after it. */
  insert(mark: string, ownLine: boolean): void;
}

interface WelcomeSheetProps {
  ref?: Ref<WelcomeSheetHandle>;
  label: string;
  placeholderText: string;
  onChange: (text: string) => void;
  onSubmit: () => void;
}

const WRITE_MS = 700;

export function WelcomeSheet({
  ref,
  label,
  placeholderText,
  onChange,
  onSubmit,
}: WelcomeSheetProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const stopWriting = useRef<(() => void) | null>(null);
  const handlers = useRef({ onChange, onSubmit });

  useEffect(() => {
    handlers.current = { onChange, onSubmit };
  }, [onChange, onSubmit]);

  useEffect(() => {
    if (!hostRef.current) return;
    const view = new EditorView({
      parent: hostRef.current,
      state: EditorState.create({
        extensions: [
          keymap.of([
            {
              key: 'Mod-Enter',
              run: () => {
                handlers.current.onSubmit();
                return true;
              },
            },
            continueMarkupKeymap,
            ...defaultKeymap,
            ...historyKeymap,
          ]),
          history(),
          drawSelection(),
          EditorView.lineWrapping,
          markdown({ base: markdownLanguage }),
          syntaxHighlighting(markdownHighlighting),
          createEditorTheme(16, 'var(--font-mono)', 1.65),
          placeholder(placeholderText),
          EditorView.contentAttributes.of({ 'aria-label': label }),
          EditorView.updateListener.of(update => {
            if (!update.docChanged) return;
            const typed = update.transactions.some(tr => tr.annotation(Transaction.userEvent));
            if (typed) stopWriting.current?.();
            handlers.current.onChange(update.state.doc.toString());
          }),
        ],
      }),
    });
    viewRef.current = view;
    view.focus();
    return () => {
      stopWriting.current?.();
      view.destroy();
      viewRef.current = null;
    };
  }, [label, placeholderText]);

  useImperativeHandle(ref, () => {
    const replace = (text: string, cursor: number) => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: text },
        selection: { anchor: Math.min(cursor, text.length) },
      });
    };

    return {
      focus: () => viewRef.current?.focus(),

      set(text) {
        stopWriting.current?.();
        replace(text, viewRef.current?.state.selection.main.head ?? 0);
      },

      write(text) {
        stopWriting.current?.();
        viewRef.current?.focus();
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          replace(text, text.length);
          return;
        }
        replace('', 0);
        const start = performance.now();
        let shown = 0;
        let frame = 0;
        const step = (now: number) => {
          const next = Math.min(text.length, Math.ceil(((now - start) / WRITE_MS) * text.length));
          if (next > shown) {
            viewRef.current?.dispatch({
              changes: { from: shown, insert: text.slice(shown, next) },
              selection: { anchor: next },
            });
            shown = next;
          }
          if (shown < text.length) frame = requestAnimationFrame(step);
          else stopWriting.current = null;
        };
        stopWriting.current = () => {
          cancelAnimationFrame(frame);
          stopWriting.current = null;
        };
        frame = requestAnimationFrame(step);
      },

      insert(mark, ownLine) {
        const view = viewRef.current;
        if (!view) return;
        stopWriting.current?.();
        const { head } = view.state.selection.main;
        const line = view.state.doc.lineAt(head);
        const before = view.state.sliceDoc(line.from, head);
        const from = ownLine ? line.to : head;
        const lead = ownLine ? (line.text.trim() ? '\n' : '') : /\S$/.test(before) ? ' ' : '';
        view.dispatch({
          changes: { from, insert: lead + mark },
          selection: { anchor: from + lead.length + mark.length },
        });
        view.focus();
      },
    };
  }, []);

  return <div ref={hostRef} style={{ height: '100%' }} />;
}
