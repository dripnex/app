import { expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { launchApp, openFirstNote } from './fixtures.js';

/**
 * Sign-in with the server replaced in the main process: the emails and tokens
 * are made up, and nothing leaves the computer. The link itself takes the real
 * path, from the system to whichever window should have it.
 */
type Reply = { success: boolean; error?: string; user?: { id: string; email: string } };

async function stubServer(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ ipcMain, BrowserWindow }) => {
    const state = globalThis as unknown as { requestReply: Reply };
    state.requestReply = { success: true };
    ipcMain.removeHandler('auth:requestMagicLink');
    ipcMain.handle('auth:requestMagicLink', () => state.requestReply);
    ipcMain.removeHandler('auth:verify');
    ipcMain.handle('auth:verify', (_event, token: string): Reply => {
      if (token !== 'good') return { success: false, error: 'Token expired' };
      const user = { id: 'u1', email: 'ana@example.com' };
      for (const win of BrowserWindow.getAllWindows()) {
        win.webContents.send('auth:signed-in', user);
      }
      return { success: true, user };
    });
  });
}

const openLink = (app: ElectronApplication, token: string) =>
  app.evaluate(({ app: electron }, url) => {
    electron.emit('second-instance', {}, [url]);
  }, `dripnex://auth/verify?token=${token}`);

async function openSignIn(app: ElectronApplication, window: Page): Promise<Page> {
  const opened = app.waitForEvent('window');
  await window.evaluate(() =>
    (
      globalThis as unknown as {
        dripnex: { windows: { openSettings: (section: string) => Promise<unknown> } };
      }
    ).dripnex.windows.openSettings('account')
  );
  const settings = await opened;
  await settings.getByRole('button', { name: 'Sign In' }).click();
  await expect(settings.getByLabel('Email')).toBeFocused();
  return settings;
}

test.describe('sign-in', () => {
  let app: ElectronApplication;
  let window: Page;
  let cleanup: () => Promise<void>;

  test.beforeEach(async () => {
    ({ app, window, cleanup } = await launchApp());
    await openFirstNote(window);
    await stubServer(app);
  });

  test.afterEach(async () => {
    await cleanup();
  });

  test('the link signs in the window that asked for it', async () => {
    const settings = await openSignIn(app, window);
    await settings.getByLabel('Email').fill('ana@example.com');
    await settings.keyboard.press('Enter');
    await expect(
      settings.getByRole('heading', { name: 'Open the link on this computer' })
    ).toBeFocused();
    await expect(settings.getByRole('button', { name: /Send it again in/ })).toBeDisabled();

    await openLink(app, 'good');
    await expect(settings.getByRole('dialog')).toHaveCount(0);
    await expect(settings.getByText('Signed in as')).toBeVisible();
    await expect(settings.getByText('ana@example.com')).toBeVisible();
  });

  test('a bad link says so and offers a new one', async () => {
    const settings = await openSignIn(app, window);
    await settings.getByLabel('Email').fill('ana@example.com');
    await settings.keyboard.press('Enter');
    await openLink(app, 'old');
    await expect(settings.getByRole('heading', { name: 'That link didn’t work' })).toBeVisible();
    await settings.getByRole('button', { name: 'Send a new link' }).click();
    await expect(
      settings.getByRole('heading', { name: 'Open the link on this computer' })
    ).toBeVisible();
  });

  test('a failed request keeps the email', async () => {
    await app.evaluate(() => {
      (globalThis as unknown as { requestReply: Reply }).requestReply = {
        success: false,
        error: 'Could not reach the sign-in service.',
      };
    });
    const settings = await openSignIn(app, window);
    await settings.getByLabel('Email').fill('ana@example.com');
    await settings.keyboard.press('Enter');
    await expect(settings.getByRole('alert')).toContainText('Could not reach');
    await expect(settings.getByLabel('Email')).toHaveValue('ana@example.com');
  });

  test('the example follows the words, and Escape only leaves sign-in', async () => {
    const settings = await openSignIn(app, window);
    await settings.getByLabel('This computer').fill('Hello there');
    await expect(settings.getByText('Hello there')).toHaveCount(2);
    await settings.keyboard.press('Escape');
    await expect(settings.getByRole('dialog')).toHaveCount(0);
    await expect(settings.getByRole('button', { name: 'Sign In' })).toBeVisible();
  });

  test('with Settings closed, the main window takes the link', async () => {
    await openLink(app, 'good');
    await expect(window.getByText('Signed in as ana@example.com')).toBeVisible();
  });

  test('a bad link is announced when Settings is on another section', async () => {
    const settings = await openSignIn(app, window);
    await settings.keyboard.press('Escape');
    await settings.getByRole('button', { name: 'General', exact: true }).click();
    await openLink(app, 'old');
    await expect(settings.getByText(/This link has expired or is invalid/)).toBeVisible();
  });

  test('with only a note window left, the link opens the main window again', async () => {
    // Closing every window would quit the app on Windows and Linux.
    const noteOpened = app.waitForEvent('window');
    await window.evaluate(async () => {
      const { dripnex } = globalThis as unknown as {
        dripnex: {
          notes: { list: () => Promise<Array<{ id: string }>> };
          windows: { openNote: (id: string, title: string) => Promise<unknown> };
        };
      };
      const [note] = await dripnex.notes.list();
      if (!note) throw new Error('No note to open');
      await dripnex.windows.openNote(note.id, 'Note');
    });
    const noteWindow = await noteOpened;
    await expect(noteWindow.locator('.cm-content')).toBeVisible();
    await window.close();

    const reopened = app.waitForEvent('window');
    await openLink(app, 'good');
    await expect((await reopened).getByText('Signed in as ana@example.com')).toBeVisible();
    expect(noteWindow.isClosed()).toBe(false);
  });
});
