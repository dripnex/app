import { useCallback, useRef, useState } from 'react';
import { Ellipsis, Palette, Pencil, Trash2 } from 'lucide';
import { useStore } from 'zustand';
import { pluginContextMenuStore } from '@dripnex/plugin-api';
import { useQueryClient } from '@tanstack/react-query';
import { useTags, noteKeys } from '../../hooks/useNotes';
import { useTagColorsStore } from '../../stores/tagColorsStore';
import { dispatchCommand } from '../../hooks/useCommandRegistry';
import { Icon } from '../../ui/icons/Icon';
import { ColorPickerModal, type ColorPickerAnchor } from '../ColorPicker';
import {
  ActionMenu,
  ActionMenuItem,
  ActionMenuSeparator,
  isContextMenuKey,
  pointBelow,
  type MenuPoint,
} from './ActionMenu';
import { sc } from './sc';

/**
 * NOTE: Tag Persistence Model
 *
 * Tags are persistent entities that exist independently of notes.
 * Deleting a tag here removes it from the system AND all note associations.
 *
 * CAVEAT: If a tag exists in note content (#tag), deleting it here will
 * remove it from the system, but it will reappear when notes are re-parsed
 * on the next save. This is expected behavior - content is the source of truth
 * for content-extracted tags.
 */

interface TagsListProps {
  /** Currently selected tag filter (null if none) */
  readonly selectedTag: string | null;
  /** Called when user clicks a tag - pass null to clear */
  readonly onSelectTag: (tag: string | null) => void;
  readonly counts?: Record<string, number>;
  readonly filterQuery?: string;
}

export function TagsList({ selectedTag, onSelectTag, counts, filterQuery = '' }: TagsListProps) {
  const queryClient = useQueryClient();
  const { data: tags = [], isLoading } = useTags();
  const getColor = useTagColorsStore(state => state.getColor);
  const setColor = useTagColorsStore(state => state.setColor);

  const [colorPicker, setColorPicker] = useState<{
    tag: string;
    anchor: ColorPickerAnchor;
  } | null>(null);

  // The tag stays set while the menu closes, so its items don't change on the way out.
  const [menuTag, setMenuTag] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPoint, setMenuPoint] = useState<MenuPoint>({ x: 0, y: 0 });
  const [renaming, setRenaming] = useState<{ tag: string; value: string } | null>(null);
  const rowRefs = useRef(new Map<string, HTMLButtonElement>());
  const pluginItems = useStore(pluginContextMenuStore, state => state.items).filter(
    item => item.target === 'tag-item'
  );

  const handleTagClick = (tag: string) => {
    // Toggle: if same tag clicked, clear filter; otherwise set filter
    onSelectTag(tag === selectedTag ? null : tag);
  };

  const handleColorDotClick = useCallback((e: React.MouseEvent, tag: string) => {
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setColorPicker(prev =>
      prev?.tag === tag
        ? null
        : {
            tag,
            anchor: {
              top: rect.top,
              left: rect.left,
              bottom: rect.bottom,
              right: rect.right,
            },
          }
    );
  }, []);

  const handleColorSelect = useCallback(
    async (tag: string, color: string | null) => {
      await setColor(tag, color);
      setColorPicker(null);
    },
    [setColor]
  );

  const openMenu = (tag: string, point: MenuPoint) => {
    setMenuTag(tag);
    setMenuPoint(point);
    setMenuOpen(true);
    setColorPicker(null);
  };

  const handleDeleteTag = useCallback(
    async (tag: string) => {
      // If deleting the currently selected tag filter, clear it
      if (selectedTag === tag) {
        onSelectTag(null);
      }
      await window.dripnex.notes.deleteTag(tag);
      // Invalidate tags query for sidebar
      void queryClient.invalidateQueries({ queryKey: noteKeys.tags() });
      // Remove from colors cache (tag no longer exists)
      useTagColorsStore.getState().removeTag(tag);
    },
    [selectedTag, onSelectTag, queryClient]
  );

  const handleRenameTag = useCallback(
    async (oldTag: string, newTag: string) => {
      const result = await window.dripnex.notes.renameTag(oldTag, newTag);
      if (result.ok) {
        // Update selected tag filter if renaming the active filter
        if (selectedTag === oldTag) {
          onSelectTag(newTag);
        }
        // Invalidate queries to refresh sidebar and notes
        void queryClient.invalidateQueries({ queryKey: noteKeys.tags() });
        void queryClient.invalidateQueries({ queryKey: noteKeys.lists() });
        // Update colors cache (move color from old to new)
        const oldColor = useTagColorsStore.getState().getColor(oldTag);
        if (oldColor) {
          void useTagColorsStore.getState().setColor(newTag, oldColor);
        }
        useTagColorsStore.getState().removeTag(oldTag);
      }
    },
    [selectedTag, onSelectTag, queryClient]
  );

  const submitRename = () => {
    if (!renaming) return;
    const next = renaming.value.trim().toLowerCase().replace(/^#/, '');
    setRenaming(null);
    if (next && next !== renaming.tag) void handleRenameTag(renaming.tag, next);
  };

  const visibleTags = tags.filter(tag => {
    if (filterQuery && !tag.toLowerCase().includes(filterQuery.toLowerCase())) return false;
    if (counts && (counts[tag] ?? 0) === 0) return false;
    return true;
  });

  if (isLoading) {
    return (
      <div className={sc('tags-list-loading')} aria-busy="true">
        <span className={sc('tags-list-loading-text')}>Loading tags...</span>
      </div>
    );
  }

  if (visibleTags.length === 0) {
    return (
      <div className={sc('tags-list-empty')}>
        <span className={sc('tags-list-empty-text')}>No tags yet</span>
        <span className={sc('tags-list-empty-hint')}>Add #tags in your notes</span>
      </div>
    );
  }

  return (
    <>
      <ul className={sc('tags-list')} aria-label="Tags">
        {visibleTags.map(tag => {
          const color = getColor(tag);
          const count = counts?.[tag];

          if (renaming?.tag === tag) {
            return (
              <li key={tag} className={sc('sidebar-row')}>
                <input
                  type="text"
                  className={sc('notebook-item-edit-input')}
                  aria-label={`Rename ${tag}`}
                  value={renaming.value}
                  autoFocus
                  onFocus={event => event.currentTarget.select()}
                  onChange={event => setRenaming({ tag, value: event.target.value })}
                  onKeyDown={event => {
                    if (event.key === 'Enter') submitRename();
                    else if (event.key === 'Escape') setRenaming(null);
                  }}
                  onBlur={submitRename}
                />
              </li>
            );
          }

          return (
            <li
              key={tag}
              className={sc('tags-list-item-container', menuOpen && menuTag === tag && 'menu-open')}
              onContextMenu={event => {
                event.preventDefault();
                event.stopPropagation();
                openMenu(tag, { x: event.clientX, y: event.clientY });
              }}
            >
              <button
                ref={element => {
                  if (element) rowRefs.current.set(tag, element);
                  else rowRefs.current.delete(tag);
                }}
                type="button"
                className={sc('sidebar-row', tag === selectedTag && 'selected')}
                data-chrome-press=""
                aria-pressed={tag === selectedTag}
                aria-haspopup="menu"
                onClick={() => handleTagClick(tag)}
                onKeyDown={event => {
                  if (!isContextMenuKey(event)) return;
                  event.preventDefault();
                  openMenu(tag, pointBelow(event.currentTarget));
                }}
              >
                <span
                  className={sc('tags-list-item-color-btn')}
                  onClick={e => handleColorDotClick(e, tag)}
                  title={color ? 'Change color' : 'Set color'}
                >
                  <span
                    className={sc('tags-list-item-dot', !color && 'tags-list-item-dot-empty')}
                    style={color ? { backgroundColor: color } : undefined}
                  />
                </span>
                <span className={sc('sidebar-row-label')}>{tag}</span>
                {count !== undefined && (
                  <span className={sc('sidebar-row-count')} aria-label={`${count} notes`}>
                    {count}
                  </span>
                )}
              </button>
              <span className={sc('row-actions')}>
                <button
                  type="button"
                  tabIndex={-1}
                  className={sc('row-action')}
                  aria-label={`Actions for ${tag}`}
                  title="More actions"
                  onClick={event => openMenu(tag, pointBelow(event.currentTarget))}
                >
                  <Icon icon={Ellipsis} size={14} aria-hidden="true" />
                </button>
              </span>
            </li>
          );
        })}
      </ul>

      {colorPicker ? (
        <ColorPickerModal
          title={`Color · ${colorPicker.tag}`}
          currentColor={getColor(colorPicker.tag)}
          anchor={colorPicker.anchor}
          onSelect={c => handleColorSelect(colorPicker.tag, c)}
          onClear={() => handleColorSelect(colorPicker.tag, null)}
          onClose={() => setColorPicker(null)}
        />
      ) : null}

      <ActionMenu
        label={`Actions for ${menuTag}`}
        open={menuOpen}
        point={menuPoint}
        onClose={() => setMenuOpen(false)}
        getReturnFocus={() => rowRefs.current.get(menuTag) ?? null}
      >
        <ActionMenuItem
          icon={Pencil}
          onSelect={() => setRenaming({ tag: menuTag, value: menuTag })}
        >
          Rename
        </ActionMenuItem>
        <ActionMenuItem
          icon={Palette}
          onSelect={() => {
            const rect = rowRefs.current.get(menuTag)?.getBoundingClientRect();
            if (rect) setColorPicker({ tag: menuTag, anchor: rect });
          }}
        >
          Set color
        </ActionMenuItem>
        {pluginItems.length > 0 ? <ActionMenuSeparator /> : null}
        {pluginItems.map(item => (
          <ActionMenuItem
            key={item.commandId}
            onSelect={() => void dispatchCommand(item.commandId, { tag: menuTag })}
          >
            {item.label}
          </ActionMenuItem>
        ))}
        <ActionMenuSeparator />
        <ActionMenuItem icon={Trash2} danger onSelect={() => void handleDeleteTag(menuTag)}>
          Delete tag
        </ActionMenuItem>
      </ActionMenu>
    </>
  );
}
