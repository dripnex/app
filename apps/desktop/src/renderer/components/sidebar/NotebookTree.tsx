import { useEffect, useMemo } from 'react';
import {
  dragAndDropFeature,
  hotkeysCoreFeature,
  isOrderedDragTarget,
  renamingFeature,
  syncDataLoaderFeature,
  type DragTarget,
  type ItemInstance,
} from '@headless-tree/core';
import { useTree } from '@headless-tree/react';
import { INBOX_NOTEBOOK_ID } from '@dripnex/core';
import type { NotebookTreeNode } from '../../../preload/index';
import { useNotebookExpandStore } from '../../stores/notebookExpandStore';
import { NotebookItem, ROW_INDENT, ROW_PADDING } from './NotebookItem';
import {
  planNotebookDrop,
  TREE_ROOT_ID,
  type NotebookDropPlan,
  type NotebookDropTarget,
  type NotebookTreeIndex,
} from './notebookTreeModel';
import { sc } from './sc';

interface NotebookTreeProps {
  readonly index: NotebookTreeIndex;
  /** A filter hides siblings, so order can't be saved and matches must show. */
  readonly filtered: boolean;
  readonly selectedNotebookId: string | null;
  readonly ancestorIds: ReadonlySet<string>;
  readonly workspaceRootId: string | null;
  readonly onSelect: (id: string) => void;
  readonly onEnterWorkspace?: (id: string) => void;
  readonly onRename: (id: string, name: string) => void;
  readonly onDelete: (id: string) => void;
  readonly onCreateChild: (parentId: string) => void;
  readonly onSetIcon: (id: string, icon: string | null) => void;
  readonly onDrop: (plan: NotebookDropPlan) => Promise<void>;
}

function toDropTarget(target: DragTarget<NotebookTreeNode>): NotebookDropTarget {
  return {
    parentId: target.item.getId(),
    index: isOrderedDragTarget(target) ? target.insertionIndex : null,
  };
}

export function NotebookTree({
  index,
  filtered,
  selectedNotebookId,
  ancestorIds,
  workspaceRootId,
  onSelect,
  onEnterWorkspace,
  onRename,
  onDelete,
  onCreateChild,
  onSetIcon,
  onDrop,
}: NotebookTreeProps) {
  const collapsedIds = useNotebookExpandStore(s => s.collapsedIds);
  const syncExpanded = useNotebookExpandStore(s => s.syncExpanded);
  const expand = useNotebookExpandStore(s => s.expand);

  // A new array on every data change also tells the tree to rebuild its rows.
  const expandedItems = useMemo(() => {
    const collapsed = new Set(filtered ? [] : collapsedIds);
    return [...index.nodes.keys()].filter(id => !collapsed.has(id));
  }, [index, filtered, collapsedIds]);

  const childrenOf = (id: string) => index.children.get(id) ?? [];
  const nameOf = (item: ItemInstance<NotebookTreeNode>) =>
    index.nodes.get(item.getId())?.notebook.name ?? '';
  const planDrop = (
    items: ItemInstance<NotebookTreeNode>[],
    target: DragTarget<NotebookTreeNode>
  ) => (items[0] ? planNotebookDrop(index, items[0].getId(), toDropTarget(target)) : null);

  const tree = useTree<NotebookTreeNode>({
    rootItemId: TREE_ROOT_ID,
    dataLoader: {
      getItem: id => index.nodes.get(id)!,
      getChildren: id => [...childrenOf(id)],
    },
    getItemName: nameOf,
    isItemFolder: item => childrenOf(item.getId()).length > 0,
    indent: ROW_INDENT,
    state: { expandedItems },
    setExpandedItems: next => {
      if (filtered) return;
      syncExpanded(
        [...index.nodes.keys()],
        typeof next === 'function' ? next(expandedItems) : next
      );
    },
    canRename: item => item.getId() !== INBOX_NOTEBOOK_ID,
    onRename: (item, value) => {
      const name = value.trim();
      if (name && name !== nameOf(item)) onRename(item.getId(), name);
    },
    canReorder: !filtered,
    canDrag: items => items.every(item => item.getId() !== INBOX_NOTEBOOK_ID),
    canDrop: (items, target) => planDrop(items, target) !== null,
    onDrop: async (items, target) => {
      const plan = planDrop(items, target);
      if (!plan) return;
      if (plan.parentId) expand(plan.parentId);
      await onDrop(plan);
    },
    features: [syncDataLoaderFeature, hotkeysCoreFeature, dragAndDropFeature, renamingFeature],
  });

  // Without this, deleting the focused notebook leaves no row reachable with Tab.
  const focusedId = tree.getState().focusedItem;
  useEffect(() => {
    if (focusedId && !index.nodes.has(focusedId)) tree.applySubStateUpdate('focusedItem', null);
  }, [focusedId, index, tree]);

  return (
    <div {...tree.getContainerProps('Notebooks')} className={sc('notebook-list-tree')}>
      {tree.getItems().map(item => {
        const id = item.getId();
        const node = index.nodes.get(id);
        if (!node) return null;
        return (
          <NotebookItem
            key={id}
            tree={tree}
            item={item}
            node={node}
            isSelected={selectedNotebookId === id}
            isInPath={ancestorIds.has(id)}
            onSelect={onSelect}
            onEnterWorkspace={workspaceRootId === id ? undefined : onEnterWorkspace}
            onDelete={onDelete}
            onCreateChild={onCreateChild}
            onSetIcon={onSetIcon}
          />
        );
      })}
      <div className={sc('notebook-drop-line')} style={tree.getDragLineStyle(-1, ROW_PADDING)} />
    </div>
  );
}
