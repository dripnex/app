import { useCallback, useEffect, useRef, useState } from 'react';
import type { ItemInstance, TreeInstance } from '@headless-tree/core';
import {
  ChevronRight,
  Copy,
  Ellipsis,
  GitBranch,
  History,
  PanelRightOpen,
  Pencil,
  Plus,
  Smile,
  Trash2,
} from 'lucide';
import { useStore } from 'zustand';
import { INBOX_NOTEBOOK_ID, MAX_NOTEBOOK_DEPTH } from '@dripnex/core';
import { pluginContextMenuStore } from '@dripnex/plugin-api';
import { Icon } from '../../ui/icons/Icon';
import { notebookStyleSelector } from '../../utils/notebookStyle';
import { dispatchCommand } from '../../hooks/useCommandRegistry';
import type { NotebookTreeNode } from '../../../preload/index';
import { CommitHistory } from '../git/CommitHistory';
import {
  ActionMenu,
  ActionMenuItem,
  ActionMenuSeparator,
  isContextMenuKey,
  pointBelow,
  type MenuPoint,
} from './ActionMenu';
import { NotebookIconPicker, type IconPickerAnchor } from './NotebookIconPicker';
import { notebookLucideIcon } from './notebookIcons';
import { sc } from './sc';

/** Left padding of a row, and how far each level moves in. */
export const ROW_PADDING = 6;
export const ROW_INDENT = 14;

interface NotebookItemProps {
  readonly tree: TreeInstance<NotebookTreeNode>;
  readonly item: ItemInstance<NotebookTreeNode>;
  readonly node: NotebookTreeNode;
  readonly isSelected: boolean;
  readonly isInPath: boolean;
  readonly onSelect: (id: string) => void;
  /** Missing when this notebook is already the open workspace. */
  readonly onEnterWorkspace?: (id: string) => void;
  readonly onDelete: (id: string) => void;
  readonly onCreateChild: (parentId: string) => void;
  readonly onSetIcon: (id: string, icon: string | null) => void;
}

function useNotebookGit(notebookId: string) {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    window.dripnex.notebooks
      .isGitEnabled(notebookId)
      .then(result => {
        if (current && result.success && result.enabled !== undefined) setEnabled(result.enabled);
      })
      .catch(error => console.error('Failed to check git status:', error));
    return () => {
      current = false;
    };
  }, [notebookId]);

  const toggle = useCallback(async () => {
    setBusy(true);
    try {
      if (enabled) {
        await window.dripnex.notebooks.disableGit(notebookId);
        setEnabled(false);
      } else {
        const result = await window.dripnex.git.init(notebookId);
        if (result.success) {
          await window.dripnex.notebooks.enableGit(notebookId);
          setEnabled(true);
        }
      }
    } catch (error) {
      console.error('Failed to toggle git:', error);
      alert(`Failed to ${enabled ? 'disable' : 'enable'} git: ${error}`);
    } finally {
      setBusy(false);
    }
  }, [enabled, notebookId]);

  return { enabled, busy, toggle };
}

export function NotebookItem({
  tree,
  item,
  node,
  isSelected,
  isInPath,
  onSelect,
  onEnterWorkspace,
  onDelete,
  onCreateChild,
  onSetIcon,
}: NotebookItemProps) {
  const { id, name, icon, depth } = node.notebook;
  const level = item.getItemMeta().level;
  const isInbox = id === INBOX_NOTEBOOK_ID;
  const canHaveChildren = depth < MAX_NOTEBOOK_DEPTH && !isInbox;
  const hasMenu = !isInbox || Boolean(onEnterWorkspace);
  const isRenaming = item.isRenaming();
  const isExpanded = item.isExpanded();

  const git = useNotebookGit(id);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPoint, setMenuPoint] = useState<MenuPoint>({ x: 0, y: 0 });
  const [iconPicker, setIconPicker] = useState<IconPickerAnchor | null>(null);
  const [showCommitHistory, setShowCommitHistory] = useState(false);
  const renameCancelled = useRef(false);
  const pluginMenuItems = useStore(pluginContextMenuStore, state => state.items).filter(
    entry => entry.target === 'notebook-item'
  );

  const openMenu = (point: MenuPoint) => {
    if (!hasMenu) return;
    item.setFocused();
    setMenuPoint(point);
    setMenuOpen(true);
  };

  const startRenaming = () => {
    renameCancelled.current = false;
    item.startRenaming();
  };

  const rowProps = item.getProps();

  return (
    <>
      <div
        {...rowProps}
        className={sc(
          'notebook-item-row',
          isSelected && 'selected',
          isInPath && 'in-path',
          item.isUnorderedDragTarget() && 'drop-inside',
          menuOpen && 'menu-open'
        )}
        style={{ paddingLeft: ROW_PADDING + level * ROW_INDENT }}
        data-chrome-press=""
        aria-selected={isSelected}
        aria-haspopup={hasMenu ? 'menu' : undefined}
        onClick={() => {
          if (isRenaming) return;
          item.setFocused();
          onSelect(id);
        }}
        onDoubleClick={() => {
          if (!isRenaming) startRenaming();
        }}
        onContextMenu={(event: React.MouseEvent) => {
          event.preventDefault();
          event.stopPropagation();
          if (!isRenaming) openMenu({ x: event.clientX, y: event.clientY });
        }}
        onKeyDown={(event: React.KeyboardEvent<HTMLElement>) => {
          if (isRenaming || event.target !== event.currentTarget) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            // Focus moves a moment after the arrow key; ask the tree, not the DOM.
            onSelect(tree.getFocusedItem().getId());
          } else if (isContextMenuKey(event)) {
            event.preventDefault();
            openMenu(pointBelow(event.currentTarget));
          }
        }}
      >
        {Array.from({ length: level }, (_, i) => (
          <span
            key={i}
            className={sc('notebook-item-guide')}
            style={{ left: ROW_PADDING + i * ROW_INDENT + 7 }}
            aria-hidden="true"
          />
        ))}
        {item.isFolder() ? (
          <button
            type="button"
            tabIndex={-1}
            className={sc('notebook-item-toggle', isExpanded && 'is-open')}
            onClick={event => {
              event.stopPropagation();
              if (isExpanded) item.collapse();
              else item.expand();
            }}
            onDoubleClick={event => event.stopPropagation()}
            aria-label={isExpanded ? `Collapse ${name}` : `Expand ${name}`}
          >
            <Icon icon={ChevronRight} size={12} aria-hidden="true" />
          </button>
        ) : (
          <span className={sc('notebook-item-toggle-slot')} aria-hidden="true" />
        )}
        <span className={sc('notebook-item-icon')} aria-hidden="true">
          <Icon icon={notebookLucideIcon(icon, isInbox ? 'inbox' : 'folder')} size={15} />
        </span>

        {isRenaming ? (
          <input
            type="text"
            className={sc('notebook-item-edit-input')}
            aria-label={`Rename ${name}`}
            value={tree.getRenamingValue()}
            autoFocus
            onFocus={event => event.currentTarget.select()}
            onChange={event => tree.applySubStateUpdate('renamingValue', event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Escape') renameCancelled.current = true;
            }}
            onBlur={() => {
              // Clicking elsewhere saves, and leaves focus where the click put it.
              if (renameCancelled.current || !tree.isRenamingItem()) return;
              tree.getConfig().onRename?.(item, tree.getRenamingValue());
              tree.applySubStateUpdate('renamingItem', null);
            }}
          />
        ) : (
          <>
            <span className={sc('notebook-item-name')}>{name}</span>
            {git.enabled && !isInbox ? (
              <span className={sc('notebook-item-git-badge')} title="Git enabled">
                <Icon icon={GitBranch} size={11} label="Git enabled" />
              </span>
            ) : null}
            <span className={sc('row-actions')}>
              {canHaveChildren ? (
                <button
                  type="button"
                  tabIndex={-1}
                  className={sc('row-action')}
                  aria-label={`New notebook in ${name}`}
                  title="New sub-notebook"
                  onClick={event => {
                    event.stopPropagation();
                    onCreateChild(id);
                  }}
                >
                  <Icon icon={Plus} size={14} aria-hidden="true" />
                </button>
              ) : null}
              {hasMenu ? (
                <button
                  type="button"
                  tabIndex={-1}
                  className={sc('row-action')}
                  aria-label={`Actions for ${name}`}
                  title="More actions"
                  onClick={event => {
                    event.stopPropagation();
                    openMenu(pointBelow(event.currentTarget));
                  }}
                >
                  <Icon icon={Ellipsis} size={14} aria-hidden="true" />
                </button>
              ) : null}
            </span>
          </>
        )}
      </div>

      <ActionMenu
        label={`Actions for ${name}`}
        open={menuOpen}
        point={menuPoint}
        onClose={() => setMenuOpen(false)}
        getReturnFocus={() => item.getElement() ?? null}
      >
        {onEnterWorkspace ? (
          <ActionMenuItem icon={PanelRightOpen} onSelect={() => onEnterWorkspace(id)}>
            Open as workspace
          </ActionMenuItem>
        ) : null}
        {!isInbox ? (
          <>
            {canHaveChildren ? (
              <ActionMenuItem icon={Plus} onSelect={() => onCreateChild(id)}>
                New sub-notebook
              </ActionMenuItem>
            ) : null}
            <ActionMenuItem icon={Pencil} shortcut="F2" onSelect={startRenaming}>
              Rename
            </ActionMenuItem>
            <ActionMenuItem
              icon={Smile}
              onSelect={() => {
                const rect = item.getElement()?.getBoundingClientRect();
                if (rect) setIconPicker(rect);
              }}
            >
              Change icon
            </ActionMenuItem>
            <ActionMenuItem
              icon={Copy}
              onSelect={() => void navigator.clipboard.writeText(notebookStyleSelector(id))}
            >
              Copy style selector
            </ActionMenuItem>
            <ActionMenuSeparator />
            <ActionMenuItem icon={GitBranch} disabled={git.busy} onSelect={() => void git.toggle()}>
              {git.enabled ? 'Disable Git' : 'Enable Git'}
            </ActionMenuItem>
            {git.enabled ? (
              <ActionMenuItem icon={History} onSelect={() => setShowCommitHistory(true)}>
                Commit history
              </ActionMenuItem>
            ) : null}
            {pluginMenuItems.length > 0 ? <ActionMenuSeparator /> : null}
            {pluginMenuItems.map(entry => (
              <ActionMenuItem
                key={entry.commandId}
                onSelect={() => void dispatchCommand(entry.commandId, { notebookId: id })}
              >
                {entry.label}
              </ActionMenuItem>
            ))}
            <ActionMenuSeparator />
            <ActionMenuItem
              icon={Trash2}
              danger
              onSelect={() => {
                if (confirm(`Delete "${name}"? Notes will move to Inbox.`)) onDelete(id);
              }}
            >
              Delete
            </ActionMenuItem>
          </>
        ) : null}
      </ActionMenu>

      {showCommitHistory ? (
        <CommitHistory
          notebookId={id}
          notebookName={name}
          onClose={() => setShowCommitHistory(false)}
        />
      ) : null}

      {iconPicker ? (
        <NotebookIconPicker
          current={icon}
          anchor={iconPicker}
          onSelect={next => {
            onSetIcon(id, next);
            setIconPicker(null);
          }}
          onClose={() => setIconPicker(null)}
        />
      ) : null}
    </>
  );
}
