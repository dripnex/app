import { describe, expect, it, beforeEach } from 'vitest';
import { useNotebookExpandStore } from '../notebookExpandStore';

describe('notebookExpandStore', () => {
  beforeEach(() => {
    useNotebookExpandStore.setState({ collapsedIds: [] });
  });

  it('treats notebooks as expanded by default', () => {
    expect(useNotebookExpandStore.getState().isExpanded('work')).toBe(true);
  });

  it('toggles collapse', () => {
    useNotebookExpandStore.getState().syncExpanded(['work'], []);
    expect(useNotebookExpandStore.getState().isExpanded('work')).toBe(false);
    useNotebookExpandStore.getState().syncExpanded(['work'], ['work']);
    expect(useNotebookExpandStore.getState().isExpanded('work')).toBe(true);
  });

  it('keeps the state of notebooks that are not shown', () => {
    useNotebookExpandStore.setState({ collapsedIds: ['elsewhere', 'work'] });
    useNotebookExpandStore.getState().syncExpanded(['work', 'home'], ['work']);
    expect(useNotebookExpandStore.getState().collapsedIds).toEqual(['elsewhere', 'home']);
  });
});
