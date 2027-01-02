import { createContext, useContext, useMemo, useRef, type ReactNode } from 'react';
import { Menu } from '@base-ui/react/menu';
import { Icon, type IconInput } from '../../ui/icons/Icon';
import { sc } from './sc';

export interface MenuPoint {
  x: number;
  y: number;
}

type RunAfterClose = (action: () => void) => void;

const RunAfterCloseContext = createContext<RunAfterClose>(action => action());

interface ActionMenuProps {
  readonly label: string;
  readonly open: boolean;
  readonly point: MenuPoint;
  readonly onClose: () => void;
  /** Gets focus back when the menu closes. */
  readonly getReturnFocus: () => HTMLElement | null;
  readonly children: ReactNode;
}

/**
 * Menu opened at a point: the pointer, or the edge of a row for the keyboard.
 * Items run once the menu is gone and focus is back, so an item can open an
 * input or a dialog without the closing menu taking focus from it.
 */
export function ActionMenu({
  label,
  open,
  point,
  onClose,
  getReturnFocus,
  children,
}: ActionMenuProps) {
  const pending = useRef<(() => void) | null>(null);
  // Outlives `pending`: the menu asks where focus goes after the action has run.
  const itemChosen = useRef(false);
  const anchor = useMemo(
    () => ({ getBoundingClientRect: () => new DOMRect(point.x, point.y, 0, 0) }),
    [point.x, point.y]
  );

  return (
    <Menu.Root
      open={open}
      modal={false}
      onOpenChange={next => {
        if (!next) onClose();
      }}
      onOpenChangeComplete={next => {
        if (next) itemChosen.current = false;
        const action = pending.current;
        pending.current = null;
        if (next || !action) return;
        getReturnFocus()?.focus();
        action();
      }}
    >
      <Menu.Portal>
        <Menu.Positioner
          className={sc('action-menu-positioner')}
          anchor={anchor}
          side="bottom"
          align="start"
          sideOffset={2}
        >
          <Menu.Popup
            className={sc('action-menu')}
            aria-label={label}
            finalFocus={() => (itemChosen.current ? false : getReturnFocus())}
          >
            <RunAfterCloseContext.Provider
              value={action => {
                itemChosen.current = true;
                pending.current = action;
              }}
            >
              {children}
            </RunAfterCloseContext.Provider>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

interface ActionMenuItemProps {
  readonly icon?: IconInput;
  readonly danger?: boolean;
  readonly disabled?: boolean;
  readonly shortcut?: string;
  readonly onSelect: () => void;
  readonly children: ReactNode;
}

export function ActionMenuItem({
  icon,
  danger,
  disabled,
  shortcut,
  onSelect,
  children,
}: ActionMenuItemProps) {
  const runAfterClose = useContext(RunAfterCloseContext);
  return (
    <Menu.Item
      className={sc('action-menu-item', danger && 'action-menu-item--danger')}
      disabled={disabled}
      onClick={() => runAfterClose(onSelect)}
    >
      <span className={sc('action-menu-icon')} aria-hidden="true">
        {icon ? <Icon icon={icon} size={14} /> : null}
      </span>
      <span className={sc('action-menu-label')}>{children}</span>
      {shortcut ? (
        <kbd className={sc('action-menu-shortcut')} aria-hidden="true">
          {shortcut}
        </kbd>
      ) : null}
    </Menu.Item>
  );
}

export function ActionMenuSeparator() {
  return <Menu.Separator className={sc('action-menu-separator')} />;
}

/** Shift+F10 or the Menu key: the keyboard way to ask for a context menu. */
export function isContextMenuKey(event: { key: string; shiftKey: boolean }): boolean {
  return event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey);
}

/** Where to open a menu asked for from the keyboard or a button. */
export function pointBelow(element: HTMLElement): MenuPoint {
  const rect = element.getBoundingClientRect();
  return { x: rect.left, y: rect.bottom };
}
