import { create } from 'zustand';

/** Notebooks default to expanded. This set is the collapsed ones. */
interface NotebookExpandStore {
  collapsedIds: string[];
  isExpanded: (id: string) => boolean;
  /** Save which of the shown notebooks are open. Hidden ones keep their state. */
  syncExpanded: (shownIds: readonly string[], expandedIds: readonly string[]) => void;
  expand: (id: string) => void;
}

export const useNotebookExpandStore = create<NotebookExpandStore>((set, get) => ({
  collapsedIds: [],
  isExpanded: id => !get().collapsedIds.includes(id),
  syncExpanded: (shownIds, expandedIds) =>
    set(state => {
      const shown = new Set(shownIds);
      const expanded = new Set(expandedIds);
      return {
        collapsedIds: [
          ...state.collapsedIds.filter(id => !shown.has(id)),
          ...shownIds.filter(id => !expanded.has(id)),
        ],
      };
    }),
  expand: id =>
    set(state => ({
      collapsedIds: state.collapsedIds.filter(item => item !== id),
    })),
}));
