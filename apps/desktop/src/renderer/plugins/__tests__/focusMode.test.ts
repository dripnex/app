import { EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { paragraphLines } from '../focusMode';

describe('paragraphLines', () => {
  const state = EditorState.create({ doc: 'one\n\ntwo\nthree\n\nfour' });

  it('covers the whole block around the cursor', () => {
    expect(paragraphLines(state, state.doc.line(4).from)).toEqual({ first: 3, last: 4 });
    expect(paragraphLines(state, 0)).toEqual({ first: 1, last: 1 });
  });

  it('is only the blank line when the cursor is between blocks', () => {
    expect(paragraphLines(state, state.doc.line(2).from)).toEqual({ first: 2, last: 2 });
  });
});
