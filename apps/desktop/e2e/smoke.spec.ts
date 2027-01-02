import { test, expect } from '@playwright/test';
import { launchApp, openFirstNote } from './fixtures.js';

test.describe('app launch (smoke)', () => {
  test('launches and shows the main window', async () => {
    const { app, window, cleanup } = await launchApp();
    try {
      // Title is "Dripnex" in production. Allow any non-empty title in case
      // dev/test envs use a different one.
      const title = await window.title();
      expect(title.length).toBeGreaterThan(0);

      // First window must render *something* — a <body> element with non-zero
      // size is a low bar that catches the regression class from PR #266
      // (editor mount crashes that produced a blank window).
      const bodyBox = await window.locator('body').boundingBox();
      expect(bodyBox).not.toBeNull();
      expect(bodyBox!.width).toBeGreaterThan(0);
      expect(bodyBox!.height).toBeGreaterThan(0);

      // Sanity: the app exposed its IPC bridge.
      const hasBridge = await window.evaluate(
        () => typeof (window as unknown as { dripnex?: unknown }).dripnex !== 'undefined'
      );
      expect(hasBridge).toBe(true);

      expect(app.windows().length).toBeGreaterThanOrEqual(1);
    } finally {
      await cleanup();
    }
  });

  test('console does not log uncaught errors during initial render', async () => {
    const { window, cleanup } = await launchApp();
    const consoleErrors: string[] = [];
    window.on('console', msg => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    window.on('pageerror', err => consoleErrors.push(`pageerror: ${err.message}`));

    try {
      // Give the renderer 3s to throw any early errors during mount.
      await window.waitForTimeout(3000);

      // Known non-fatal noise that the app emits in test/dev environments.
      // Strip these out before asserting "no errors".
      const ignored = [
        /\[Sentry\]/, // "No DSN configured" — expected without VITE_SENTRY_DSN
        /Failed to load resource: net::ERR_/, // network during dev sometimes
      ];
      const real = consoleErrors.filter(line => !ignored.some(re => re.test(line)));

      expect(real, real.join('\n')).toEqual([]);
    } finally {
      await cleanup();
    }
  });

  // Regression for #311: optimizeDeps only covers the dev server. The
  // production rollup/rolldown build used to split @codemirror/@lezer
  // across lazy chunks, so HighlightStyle.define() saw `tags` as
  // undefined and the packaged editor logged "[CodeMirror] plugin error:
  // TypeError: tags is not iterable". This test must load MarkdownEditor
  // (lazy from NoteEditor) against the built bundle.
  test('opening a note loads CodeMirror without plugin errors', async () => {
    const { window, cleanup } = await launchApp();
    const consoleErrors: string[] = [];
    window.on('console', msg => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    window.on('pageerror', err => consoleErrors.push(`pageerror: ${err.message}`));

    try {
      const content = await openFirstNote(window);
      await expect(content).toContainText('Untitled');

      const codeMirrorErrors = consoleErrors.filter(line => /\[CodeMirror\]/.test(line));
      expect(codeMirrorErrors, codeMirrorErrors.join('\n')).toEqual([]);
    } finally {
      await cleanup();
    }
  });

  test('a new workspace starts without the internal planning note', async () => {
    const { window, cleanup } = await launchApp();
    try {
      await openFirstNote(window);
      // Anything seeded at startup lands within moments of the workspace opening.
      await window.waitForTimeout(1_000);
      await expect(window.getByText('Now / Next / Not')).toHaveCount(0);

      await window.keyboard.press('ControlOrMeta+p');
      await window.getByRole('combobox').fill('Living Board');
      await expect(window.getByText('Open Living Board')).toHaveCount(0);
    } finally {
      await cleanup();
    }
  });

  test('the command palette opens from the editor and from the note list', async () => {
    const { window, cleanup } = await launchApp();
    try {
      const editor = await openFirstNote(window);
      const palette = window.getByRole('combobox');
      await editor.click();
      await window.keyboard.press('ControlOrMeta+p');
      await expect(palette).toBeVisible();
      await window.keyboard.press('Escape');
      await expect(palette).toHaveCount(0);

      await editor.blur();
      await window.keyboard.press('ControlOrMeta+p');
      await expect(palette).toBeVisible();
    } finally {
      await cleanup();
    }
  });

  test('a shortcut the editor uses itself does not run the app command', async () => {
    const { window, cleanup } = await launchApp();
    try {
      const editor = await openFirstNote(window);
      await editor.click();
      await window.keyboard.press('ControlOrMeta+a');
      await window.keyboard.insertText('same same');
      await window.keyboard.press('Home');
      await window.keyboard.press('Shift+End');
      await window.keyboard.press('ControlOrMeta+d');
      await window.waitForTimeout(1_000);
      await expect(window.locator('[data-note-list]').getByRole('option')).toHaveCount(1);

      // The same chord still works where the editor is not focused.
      await editor.blur();
      await window.keyboard.press('ControlOrMeta+d');
      await expect(window.locator('[data-note-list]').getByRole('option')).toHaveCount(2);

      // Find next opens the editor's own search, not the graph.
      await editor.click();
      await window.keyboard.press('ControlOrMeta+g');
      await expect(window.locator('.cm-search input[name="search"]')).toBeFocused();
    } finally {
      await cleanup();
    }
  });

  test('Settings lists no shortcut for a command this build lacks', async () => {
    const { app, window, cleanup } = await launchApp();
    try {
      await openFirstNote(window);
      const opened = app.waitForEvent('window');
      await window.keyboard.press('ControlOrMeta+,');
      const settings = await opened;
      await settings.getByRole('button', { name: 'Keybindings' }).click();
      await expect(settings.getByText('Command Palette').first()).toBeVisible();
      await expect(settings.getByText('Open Living Board')).toHaveCount(0);
    } finally {
      await cleanup();
    }
  });
});
