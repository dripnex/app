import { expect, test, type Page } from '@playwright/test';
import { launchApp, openFirstNote } from './fixtures.js';

/**
 * Built-in plugins, run from the command palette the way a person does.
 * The text logic has unit tests; this covers the wiring to the real editor.
 */

/** Replace the whole note, then put the cursor right before `at`, selecting it if asked. */
async function write(window: Page, text: string, at = '', select = false): Promise<void> {
  const editor = window.locator('.cm-content');
  await editor.click();
  await window.keyboard.press('ControlOrMeta+a');
  await window.keyboard.insertText(text);
  await editor.evaluate(
    (el, [target, length]) => {
      // Selecting through the DOM keeps the test off CodeMirror internals.
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const index = node.textContent?.indexOf(target) ?? -1;
        if (index >= 0) {
          document.getSelection()?.setBaseAndExtent(node, index, node, index + length);
          return;
        }
      }
    },
    [at, select ? at.length : 0] as const
  );
}

async function run(window: Page, name: string): Promise<void> {
  await window.keyboard.press('ControlOrMeta+p');
  const input = window.getByRole('dialog', { name: /command/i }).getByRole('combobox');
  await input.fill(name);
  await window.getByRole('option', { name }).first().click();
  await expect(input).toBeHidden();
}

const text = (window: Page) =>
  window
    .locator('.cm-content')
    .evaluate(el =>
      [...el.querySelectorAll('.cm-line')].map(line => line.textContent ?? '').join('\n')
    );

test.describe('plugins', () => {
  let window: Page;
  let cleanup: () => Promise<void>;
  let errors: string[];

  test.beforeEach(async () => {
    ({ window, cleanup } = await launchApp());
    errors = [];
    window.on('pageerror', error => errors.push(error.message));
    window.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await openFirstNote(window);
  });

  test.afterEach(async () => {
    await cleanup();
    expect(errors).toEqual([]);
  });

  test('app shortcuts work while the cursor is in the note', async () => {
    await window.locator('.cm-content').click();
    await window.keyboard.press('ControlOrMeta+p');
    await expect(window.getByRole('dialog', { name: /command/i })).toBeVisible();
  });

  test('wrap and unwrap change only the selection', async () => {
    for (const [name, wrapped] of [
      ['Code', 'a `word` b'],
      ['Wikilink', 'a [[word]] b'],
      ['Strikethrough', 'a ~~word~~ b'],
      ['Tag', 'a #word b'],
    ] as const) {
      await write(window, 'a word b', 'word', true);
      await run(window, `Wrap as ${name}`);
      await expect.poll(() => text(window)).toBe(wrapped);
      await run(window, `Unwrap ${name}`);
      await expect.poll(() => text(window)).toBe('a word b');
    }
  });

  test('a new CSV fence leaves the text after it alone', async () => {
    await write(window, 'after', 'after');
    await run(window, 'Insert CSV Fence');
    await expect.poll(() => text(window)).toBe('```csv\n\n```\nafter');
  });

  test('Insert Table works from the keyboard and Escape keeps the note open', async () => {
    await write(window, 'after', 'after');
    await run(window, 'Insert Table');
    const dialog = window.getByRole('dialog', { name: 'Insert table' });
    await expect(dialog.getByRole('button', { name: '1 row, 1 column' })).toBeFocused();
    await window.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect.poll(() => text(window)).toBe('after');

    await run(window, 'Insert Table');
    await expect(dialog.getByRole('button', { name: '1 row, 1 column' })).toBeFocused();
    await window.keyboard.press('ArrowRight');
    await window.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
    await expect(window.locator('.cm-content')).toContainText('Column 2');
  });

  test('Focus Mode dims the other paragraphs', async () => {
    await write(window, 'one\n\ntwo\nthree\n\nfour', 'two');
    await run(window, 'Toggle Focus Mode');
    await expect(window.locator('.cm-line:not(.cm-dimmed)')).toHaveText(['two', 'three']);
    await run(window, 'Toggle Focus Mode');
    await expect(window.locator('.cm-dimmed')).toHaveCount(0);
  });

  test('Typewriter Mode keeps the cursor in the middle', async () => {
    await write(window, 'line\n'.repeat(120));
    await run(window, 'Toggle Typewriter Mode');
    await window.locator('.cm-content').focus();
    for (let i = 0; i < 50; i++) await window.keyboard.press('ArrowUp');
    await expect
      .poll(() =>
        window.evaluate(() => {
          const cursor = document.querySelector('.cm-cursor-primary')?.getBoundingClientRect();
          const editor = document.querySelector('.cm-editor')?.getBoundingClientRect();
          if (!cursor || !editor) return Infinity;
          return Math.abs(cursor.top - (editor.top + editor.height / 2));
        })
      )
      .toBeLessThan(60);
  });

  test('opening a note shows its word count', async () => {
    await window.evaluate(() =>
      (
        globalThis as unknown as {
          dripnex: { notes: { create: (input: { content: string }) => Promise<unknown> } };
        }
      ).dripnex.notes.create({ content: '# Count\n\nfour words in total' })
    );
    await window.reload();
    await window.getByText('Count', { exact: true }).first().click();
    await expect(window.getByText('6 words')).toBeVisible();
  });
});
