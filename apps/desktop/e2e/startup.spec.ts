import { writeFile } from 'fs/promises';
import { join } from 'path';
import { expect, test } from '@playwright/test';
import { launchApp, openFirstNote } from './fixtures.js';

test('a library that will not open is explained, not hidden', async () => {
  const { window, userDataDir, cleanup } = await launchApp({
    prepare: dir => writeFile(join(dir, 'dripnex.db'), 'this is not a database'.repeat(50)),
  });
  try {
    await expect(window.getByRole('heading', { name: 'Your notes didn’t open' })).toBeVisible();
    await expect(window.getByText(join(userDataDir, 'dripnex.db'))).toBeVisible();
    await expect(window.getByText(/not a database/)).toBeVisible();
    await expect(window.getByRole('button', { name: 'Try again' })).toBeFocused();
    await expect(window.getByRole('button', { name: 'Show the file' })).toBeVisible();
  } finally {
    await cleanup();
  }
});

test('the first frame already has the saved colors and zoom', async () => {
  const { window, cleanup } = await launchApp();
  try {
    await openFirstNote(window);
    await window.evaluate(() => {
      const key = 'dripnex-settings';
      const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
      saved.state.settings.appearance.theme = 'light';
      saved.state.settings.appearance.zoomLevel = '1.3';
      localStorage.setItem(key, JSON.stringify(saved));
    });
    // Hold the app's own code back, so only the first frame can answer.
    let release = () => {};
    let holding = false;
    const held = new Promise<void>(resolve => (release = resolve));
    await window.route(/assets\/App-.*\.js$/, async route => {
      holding = true;
      await held;
      await route.continue();
    });
    await window.reload({ waitUntil: 'commit' });
    const status = window.getByRole('status').filter({ hasText: 'Opening Dripnex' });
    await expect(status).toBeVisible();
    await expect.poll(() => holding).toBe(true);
    await expect(window.locator('html')).toHaveAttribute('data-color-scheme', 'light');
    await expect(window.locator('body')).toHaveCSS('zoom', '1.3');
    release();
    await expect(window.getByRole('option', { name: /Untitled/ })).toBeVisible();
  } finally {
    await cleanup();
  }
});
