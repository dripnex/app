import { INBOX_NOTEBOOK_ID, MAX_NOTEBOOK_DEPTH } from '@dripnex/core';
import type { NotebookTreeNode } from '../../../preload/index';

/** Id of the invisible item that holds the top-level rows. */
export const TREE_ROOT_ID = '__notebook-tree-root__';

export interface NotebookTreeIndex {
  /** Real notebook the top-level rows belong to; null is the sidebar root. */
  rootParentId: string | null;
  /** False when the view starts at one notebook: nothing can sit next to it. */
  canDropAtRoot: boolean;
  nodes: ReadonlyMap<string, NotebookTreeNode>;
  children: ReadonlyMap<string, readonly string[]>;
}

/** A place in the tree. `index` counts siblings without the dragged one; null means "inside". */
export interface NotebookDropTarget {
  parentId: string;
  index: number | null;
}

export interface NotebookDropPlan {
  id: string;
  parentId: string | null;
  /** Set when the notebook changes parent. */
  move: boolean;
  /** Full sibling order to save, or null to leave it at the end. */
  orderedIds: string[] | null;
}

export function buildNotebookTreeIndex(
  forest: readonly NotebookTreeNode[],
  rootParentId: string | null,
  canDropAtRoot: boolean
): NotebookTreeIndex {
  const nodes = new Map<string, NotebookTreeNode>();
  const children = new Map<string, readonly string[]>();
  function walk(id: string, list: readonly NotebookTreeNode[]) {
    children.set(
      id,
      list.map(node => node.notebook.id)
    );
    for (const node of list) {
      nodes.set(node.notebook.id, node);
      walk(node.notebook.id, node.children);
    }
  }
  walk(TREE_ROOT_ID, forest);
  return { rootParentId, canDropAtRoot, nodes, children };
}

function subtreeHeight(node: NotebookTreeNode): number {
  return node.children.reduce((max, child) => Math.max(max, subtreeHeight(child) + 1), 0);
}

function containsNotebook(node: NotebookTreeNode, id: string): boolean {
  return node.notebook.id === id || node.children.some(child => containsNotebook(child, id));
}

/**
 * Work out what a drop changes. Null means it is not allowed. A drop where the
 * notebook already is stays allowed and changes nothing: the tree asks about the
 * parent first, and a "no" there would also block reordering inside it.
 */
export function planNotebookDrop(
  index: NotebookTreeIndex,
  draggedId: string,
  target: NotebookDropTarget
): NotebookDropPlan | null {
  const dragged = index.nodes.get(draggedId);
  if (!dragged || draggedId === INBOX_NOTEBOOK_ID) return null;

  const atRoot = target.parentId === TREE_ROOT_ID;
  if (atRoot && !index.canDropAtRoot) return null;
  const parent = atRoot ? null : index.nodes.get(target.parentId);
  if (!atRoot && !parent) return null;
  if (parent && containsNotebook(dragged, parent.notebook.id)) return null;

  const parentId = parent ? parent.notebook.id : index.rootParentId;
  const siblings = index.children.get(target.parentId) ?? [];
  const move = !siblings.includes(draggedId);

  if (move) {
    const first = siblings[0];
    const parentDepth = parent
      ? parent.notebook.depth
      : first
        ? (index.nodes.get(first)?.notebook.depth ?? 0) - 1
        : -1;
    if (parentDepth + 1 + subtreeHeight(dragged) > MAX_NOTEBOOK_DEPTH) return null;
  }

  if (target.index === null) {
    return { id: draggedId, parentId, move, orderedIds: null };
  }

  const orderedIds = siblings.filter(id => id !== draggedId);
  // Inbox stays first.
  if (orderedIds.indexOf(INBOX_NOTEBOOK_ID) >= target.index) return null;
  orderedIds.splice(target.index, 0, draggedId);
  const unchanged = !move && orderedIds.every((id, i) => id === siblings[i]);
  return { id: draggedId, parentId, move, orderedIds: unchanged ? null : orderedIds };
}
