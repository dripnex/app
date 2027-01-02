import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { launchApp } from './fixtures.js';

/** First launch: write on the sheet, watch the margin, keep the note. */
test.describe('welcome', () => {
  let window: Page;
  let cleanup: () => Promise<void>;
  let sheet: Locator;
  let margin: Locator;

  test.beforeEach(async () => {
    ({ window, cleanup } = await launchApp());
    sheet = window.getByRole('textbox', { name: 'Your first note' });
    margin = window.getByRole('complementary', { name: 'What Dripnex reads in your note' });
    await expect(sheet).toBeFocused();
  });

  test.afterEach(async () => {
    await cleanup();
  });

  test('the margin follows the words, and they become the first note', async () => {
    await window.keyboard.type('# Trip\n\n- [ ] Passport\nTickets\n\n#travel ');
    await expect(margin.getByText('Trip')).toBeVisible();
    await expect(margin.getByText('Tasks, 0 of 2 done')).toBeVisible();
    await expect(margin.getByText('travel')).toBeVisible();

    await margin.getByRole('checkbox', { name: 'Passport' }).check();
    await expect(margin.getByText('Tasks, 1 of 2 done')).toBeVisible();

    await sheet.click();
    await window.keyboard.press('ControlOrMeta+Enter');
    await expect(sheet).toBeHidden();
    await expect(window.getByRole('option', { name: /Trip/ })).toBeVisible();
    await expect(window.locator('.cm-content')).toContainText('- [x] Passport');
  });

  test('a margin hint writes its mark on the sheet', async () => {
    await margin.getByRole('button', { name: /Add a title/ }).click();
    await window.keyboard.type('Hello');
    await expect(margin.getByText('Hello')).toBeVisible();
    await expect(sheet).toHaveText('# Hello');
  });

  test('an example writes itself and can be swapped for another', async () => {
    await window.getByRole('button', { name: 'Meeting' }).click();
    await expect(margin.getByText('Export plan')).toBeVisible();
    await window.getByRole('button', { name: 'To-do' }).click();
    await expect(margin.getByText('Tasks, 0 of 3 done')).toBeVisible();
    await expect(margin.getByText('Export plan')).toBeHidden();
  });

  test('Escape keeps what was written; an empty sheet leaves no note', async () => {
    await window.keyboard.type('half a thought');
    await window.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(window.locator('.cm-content')).toHaveText('half a thought');
  });

  test('Skip leaves no note behind', async () => {
    await window.getByRole('button', { name: 'Skip' }).click();
    await expect(sheet).toBeHidden();
    await expect(window.getByText('Untitled')).toHaveCount(0);
  });
});

test('Connect an agent opens Settings on Integrations', async () => {
  const { app, window, cleanup } = await launchApp();
  try {
    const opened = app.waitForEvent('window');
    await window.getByRole('button', { name: /Connect an agent/ }).click();
    const settings = await opened;
    await expect(settings.getByRole('heading', { name: 'Integrations' })).toBeVisible();
  } finally {
    await cleanup();
  }
});

test('Bring notes you have imports a folder and keeps the sheet', async () => {
  const { app, window, userDataDir, cleanup } = await launchApp();
  try {
    const folder = join(userDataDir, 'my-notes');
    await mkdir(folder);
    await app.evaluate(({ dialog }, path) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] });
    }, folder);
    const bring = window.getByRole('button', { name: /Bring notes you have/ });

    const sheet = window.getByRole('textbox', { name: 'Your first note' });
    await expect(sheet).toBeFocused();
    await window.keyboard.type('mine');
    await bring.click();
    await expect(window.getByRole('alert')).toBeVisible();
    await expect(sheet).toHaveText('mine');

    await writeFile(join(folder, 'old.md'), '# Old note\n\nhello');
    await bring.click();
    await expect(window.getByRole('option', { name: /Old note/ })).toBeVisible();
    await expect(window.locator('.cm-content')).toHaveText('mine');
  } finally {
    await cleanup();
  }
});
