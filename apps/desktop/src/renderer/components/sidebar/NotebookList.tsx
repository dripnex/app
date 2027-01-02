import { useCallback, useMemo } from 'react';
import { useNotebookTree, useNotebookMutations, getAncestorIds } from '../../hooks/useNotebooks';
import type { NotebookTreeNode } from '../../../preload/index';
import { findNotebookNode } from '../../utils/notebookTree';
import { NotebookTree } from './NotebookTree';
import { buildNotebookTreeIndex, type NotebookDropPlan } from './notebookTreeModel';
import { sc } from './sc';

interface NotebookListProps {
  readonly selectedNotebookId: string | null;
  readonly onSelectNotebook: (id: string) => void;
  readonly onEnterWorkspace?: (id: string) => void;
  readonly onDeletedNotebook?: (id: string) => void;
  readonly filterParentId?: string | null;
  /** Show this notebook and its descendants as the forest root. */
  readonly workspaceRootId?: string | null;
  /** Request to create a child notebook */
  readonly onRequestCreateChild: (parentId: string) => void;
  readonly nameFilter?: string;
}

function NotebookListSkeleton() {
  return (
    <div className={sc('notebook-list-skeleton')} aria-busy="true">
      <div className={sc('skeleton-item')} />
      <div className={sc('skeleton-item')} />
      <div className={sc('skeleton-item')} />
    </div>
  );
}

function NotebookListEmpty() {
  return (
    <div className={sc('notebook-list-empty')}>
      <p>No notebooks yet</p>
    </div>
  );
}

function NotebookListError({ message }: { message: string }) {
  return (
    <div className={sc('notebook-list-error')} role="alert">
      <p>Error loading notebooks: {message}</p>
    </div>
  );
}

/**
 * NotebookList - Pure list component
 *
 * Only renders notebooks and emits events.
 * Does NOT manage modals or overlays.
 */
export function NotebookList({
  selectedNotebookId,
  onSelectNotebook,
  onEnterWorkspace,
  onDeletedNotebook,
  filterParentId,
  workspaceRootId,
  onRequestCreateChild,
  nameFilter = '',
}: NotebookListProps) {
  const { data: tree, isLoading, error } = useNotebookTree();
  const { renameNotebook, deleteNotebook, moveNotebook, reorderNotebooks, setNotebookIcon } =
    useNotebookMutations();

  // Calculate ancestor IDs for breadcrumb-style highlighting
  const ancestorIds = useMemo(
    () => getAncestorIds(selectedNotebookId, tree ?? []),
    [selectedNotebookId, tree]
  );

  // Filter tree to show only children of filterParentId when in contextual mode
  const displayedTree = useMemo(() => {
    if (!tree) return [];
    if (workspaceRootId) {
      const root = findNotebookNode(tree, workspaceRootId);
      return root ? [root] : [];
    }
    if (!filterParentId) return tree;

    function findChildren(nodes: NotebookTreeNode[]): NotebookTreeNode[] {
      for (const node of nodes) {
        if (node.notebook.id === filterParentId) {
          return node.children;
        }
        const found = findChildren(node.children);
        if (found.length > 0) return found;
      }
      return [];
    }
    return findChildren(tree);
  }, [tree, filterParentId, workspaceRootId]);

  const filteredTree = useMemo(() => {
    const q = nameFilter.trim().toLowerCase();
    if (!q) return displayedTree;

    function match(nodes: NotebookTreeNode[]): NotebookTreeNode[] {
      const next: NotebookTreeNode[] = [];
      for (const node of nodes) {
        const children = match(node.children);
        if (node.notebook.name.toLowerCase().includes(q) || children.length > 0) {
          next.push({ ...node, children });
        }
      }
      return next;
    }

    return match(displayedTree);
  }, [displayedTree, nameFilter]);

  const filtered = nameFilter.trim() !== '';
  const index = useMemo(
    () =>
      buildNotebookTreeIndex(
        filteredTree.filter(node => node.notebook.id !== 'templates'),
        filterParentId ?? null,
        !workspaceRootId
      ),
    [filteredTree, filterParentId, workspaceRootId]
  );

  const handleRename = useCallback(
    async (id: string, name: string) => {
      await renameNotebook.mutateAsync({ id, name });
    },
    [renameNotebook]
  );

  const handleSetIcon = useCallback(
    async (id: string, icon: string | null) => {
      await setNotebookIcon.mutateAsync({ id, icon });
    },
    [setNotebookIcon]
  );

  const handleDelete = useCallback(
    async (id: string) => {
      await deleteNotebook.mutateAsync(id);
      onDeletedNotebook?.(id);
    },
    [deleteNotebook, onDeletedNotebook]
  );

  const handleDrop = useCallback(
    async ({ id, parentId, move, orderedIds }: NotebookDropPlan) => {
      if (move) await moveNotebook.mutateAsync({ id, newParentId: parentId });
      if (orderedIds) await reorderNotebooks.mutateAsync({ parentId, orderedIds });
    },
    [moveNotebook, reorderNotebooks]
  );

  // Loading state
  if (isLoading) {
    return <NotebookListSkeleton />;
  }

  // Error state
  if (error) {
    return <NotebookListError message={error instanceof Error ? error.message : 'Unknown error'} />;
  }

  // Empty state (only for global mode, not contextual)
  if (!filterParentId && (!tree || tree.length === 0)) {
    return <NotebookListEmpty />;
  }

  return (
    <div className={sc('notebook-list')}>
      <NotebookTree
        index={index}
        filtered={filtered}
        selectedNotebookId={selectedNotebookId}
        ancestorIds={ancestorIds}
        workspaceRootId={workspaceRootId ?? null}
        onSelect={onSelectNotebook}
        onEnterWorkspace={onEnterWorkspace}
        onRename={handleRename}
        onDelete={handleDelete}
        onCreateChild={onRequestCreateChild}
        onSetIcon={handleSetIcon}
        onDrop={handleDrop}
      />
    </div>
  );
}

export type { NotebookListProps };
