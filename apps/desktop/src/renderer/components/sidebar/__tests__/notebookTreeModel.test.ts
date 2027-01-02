import { describe, expect, it } from 'vitest';
import type { NotebookTreeNode } from '../../../../preload/index';
import { buildNotebookTreeIndex, planNotebookDrop, TREE_ROOT_ID } from '../notebookTreeModel';

function node(id: string, depth: number, children: NotebookTreeNode[] = []): NotebookTreeNode {
  return { notebook: { id, name: id, depth }, children } as unknown as NotebookTreeNode;
}

/** inbox, work > (api > v2, web), home */
const forest = [
  node('inbox', 0),
  node('work', 0, [node('api', 1, [node('v2', 2)]), node('web', 1)]),
  node('home', 0),
];
const index = buildNotebookTreeIndex(forest, null, true);

describe('planNotebookDrop', () => {
  it('reorders inside the same parent without moving', () => {
    expect(planNotebookDrop(index, 'web', { parentId: 'work', index: 0 })).toEqual({
      id: 'web',
      parentId: 'work',
      move: false,
      orderedIds: ['web', 'api'],
    });
  });

  it('keeps the exact place when a notebook changes parent', () => {
    expect(planNotebookDrop(index, 'home', { parentId: 'work', index: 1 })).toEqual({
      id: 'home',
      parentId: 'work',
      move: true,
      orderedIds: ['api', 'home', 'web'],
    });
  });

  it('moves to the top level as parent null', () => {
    expect(planNotebookDrop(index, 'web', { parentId: TREE_ROOT_ID, index: 2 })).toEqual({
      id: 'web',
      parentId: null,
      move: true,
      orderedIds: ['inbox', 'work', 'web', 'home'],
    });
  });

  it('moves inside a notebook and leaves it at the end', () => {
    expect(planNotebookDrop(index, 'home', { parentId: 'work', index: null })).toEqual({
      id: 'home',
      parentId: 'work',
      move: true,
      orderedIds: null,
    });
  });

  it('refuses a drop into itself or its own children', () => {
    expect(planNotebookDrop(index, 'work', { parentId: 'work', index: null })).toBeNull();
    expect(planNotebookDrop(index, 'work', { parentId: 'v2', index: null })).toBeNull();
  });

  it('counts the whole subtree against the depth limit', () => {
    expect(planNotebookDrop(index, 'api', { parentId: 'home', index: null })).not.toBeNull();
    expect(planNotebookDrop(index, 'api', { parentId: 'web', index: null })).toBeNull();
    expect(planNotebookDrop(index, 'home', { parentId: 'v2', index: null })).toBeNull();
  });

  it('keeps Inbox first and never moves it', () => {
    expect(planNotebookDrop(index, 'inbox', { parentId: 'work', index: null })).toBeNull();
    expect(planNotebookDrop(index, 'home', { parentId: TREE_ROOT_ID, index: 0 })).toBeNull();
    expect(planNotebookDrop(index, 'home', { parentId: TREE_ROOT_ID, index: 1 })).not.toBeNull();
  });

  it('allows a drop in the same place and changes nothing', () => {
    const same = { id: 'web', parentId: 'work', move: false, orderedIds: null };
    expect(planNotebookDrop(index, 'web', { parentId: 'work', index: 1 })).toEqual(same);
    expect(planNotebookDrop(index, 'web', { parentId: 'work', index: null })).toEqual(same);
  });

  it('does not allow a drop next to an open workspace', () => {
    const workspace = buildNotebookTreeIndex([forest[1]!], null, false);
    expect(planNotebookDrop(workspace, 'web', { parentId: TREE_ROOT_ID, index: 1 })).toBeNull();
    expect(planNotebookDrop(workspace, 'web', { parentId: 'work', index: 0 })).not.toBeNull();
  });
});
