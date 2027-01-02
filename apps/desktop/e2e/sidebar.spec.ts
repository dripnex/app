import { expect, test, type Locator, type Page } from '@playwright/test';
import { launchApp, openFirstNote } from './fixtures.js';

/**
 * Sidebar notebook tree and menus, driven the way a person does: keyboard,
 * mouse and drag. State is read back through the preload bridge.
 */

interface TreeNode {
  notebook: { id: string; name: string; parentId: string | null };
  children: TreeNode[];
}

interface Bridge {
  notebooks: {
    create: (input: { name: string; parentId?: string }) => Promise<{ id: string }>;
    tree: () => Promise<TreeNode[]>;
  };
}

/** Work > (API, Web), Home */
async function seed(window: Page): Promise<void> {
  await openFirstNote(window);
  await window.evaluate(async () => {
    const { notebooks } = (globalThis as unknown as { dripnex: Bridge }).dripnex;
    const work = await notebooks.create({ name: 'Work' });
    await notebooks.create({ name: 'API', parentId: work.id });
    await notebooks.create({ name: 'Web', parentId: work.id });
    await notebooks.create({ name: 'Home' });
  });
  await window.reload();
  await row(window, 'Home').waitFor();
}

function row(window: Page, name: string): Locator {
  return window.getByRole('treeitem', { name, exact: true });
}

/** "Work", "Work/API", … in saved order, without the built-in notebooks. */
function savedPaths(window: Page): Promise<string[]> {
  return window.evaluate(async () => {
    const { notebooks } = (globalThis as unknown as { dripnex: Bridge }).dripnex;
    const paths: string[] = [];
    const walk = (nodes: TreeNode[], prefix: string) => {
      for (const { notebook, children } of nodes) {
        if (notebook.id === 'inbox' || notebook.id === 'templates') continue;
        paths.push(prefix + notebook.name);
        walk(children, `${prefix}${notebook.name}/`);
      }
    };
    walk(await notebooks.tree(), '');
    return paths;
  });
}

test.describe('sidebar', () => {
  let window: Page;
  let cleanup: () => Promise<void>;

  test.beforeEach(async () => {
    ({ window, cleanup } = await launchApp());
    await seed(window);
  });

  test.afterEach(async () => {
    await cleanup();
  });

  test('arrow keys move, open and close; Enter selects', async () => {
    await row(window, 'Work').click();
    await window.keyboard.press('ArrowDown');
    await expect(row(window, 'API')).toBeFocused();
    await window.keyboard.press('ArrowLeft');
    await expect(row(window, 'Work')).toBeFocused();
    await window.keyboard.press('ArrowLeft');
    await expect(row(window, 'API')).toBeHidden();
    await window.keyboard.press('ArrowRight');
    await expect(row(window, 'API')).toBeVisible();
    await window.keyboard.press('End');
    await window.keyboard.press('Enter');
    await expect(row(window, 'Home')).toHaveAttribute('aria-selected', 'true');
  });

  test('F2 renames, Escape cancels, and Inbox keeps its name', async () => {
    await row(window, 'Home').click();
    await window.keyboard.press('F2');
    await window.keyboard.type('House');
    await window.keyboard.press('Escape');
    await expect(row(window, 'Home')).toBeFocused();

    await window.keyboard.press('F2');
    await window.keyboard.type('House');
    await window.keyboard.press('Enter');
    await expect(row(window, 'House')).toBeVisible();
    await expect.poll(() => savedPaths(window)).toContain('House');

    await row(window, 'Inbox').click();
    await window.keyboard.press('F2');
    await expect(window.getByRole('textbox', { name: 'Rename Inbox' })).toHaveCount(0);
  });

  test('clicking away while renaming saves', async () => {
    await row(window, 'Home').dblclick();
    await window.keyboard.type('House');
    await row(window, 'Work').click();
    await expect.poll(() => savedPaths(window)).toContain('House');
  });

  test('the menu opens from the keyboard and Rename lands in the input', async () => {
    await row(window, 'Home').click();
    await window.keyboard.press('Shift+F10');
    const menu = window.getByRole('menu', { name: 'Actions for Home' });
    await expect(menu).toBeVisible();
    await window.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(row(window, 'Home')).toBeFocused();

    await window.keyboard.press('Shift+F10');
    await window.getByRole('menuitem', { name: 'Rename' }).click();
    await expect(window.getByRole('textbox', { name: 'Rename Home' })).toBeFocused();
    await window.keyboard.type('House');
    await window.keyboard.press('Enter');
    await expect.poll(() => savedPaths(window)).toContain('House');
  });

  test('right-click deletes after the confirmation', async () => {
    window.on('dialog', dialog => void dialog.accept());
    await row(window, 'Web').click({ button: 'right' });
    await window.getByRole('menuitem', { name: 'Delete' }).click();
    await expect(row(window, 'Web')).toHaveCount(0);
    await expect.poll(() => savedPaths(window)).toEqual(['Work', 'Work/API', 'Home']);
  });

  test('dragging puts a notebook inside another or at an exact place', async () => {
    await row(window, 'Home').dragTo(row(window, 'Work'));
    await expect
      .poll(() => savedPaths(window))
      .toEqual(['Work', 'Work/API', 'Work/Web', 'Work/Home']);

    await expect(row(window, 'Home')).toHaveAttribute('aria-level', '2');
    await row(window, 'Home').dragTo(row(window, 'API'), { targetPosition: { x: 60, y: 2 } });
    await expect
      .poll(() => savedPaths(window))
      .toEqual(['Work', 'Work/Home', 'Work/API', 'Work/Web']);
  });

  test('a notebook cannot be dropped into its own child', async () => {
    await row(window, 'Work').dragTo(row(window, 'API'));
    await expect.poll(() => savedPaths(window)).toEqual(['Work', 'Work/API', 'Work/Web', 'Home']);
  });
});
