import { BrowserWindow, ipcMain, type WebContents } from 'electron';
import { parseDripnexUrl, type DripnexDeepLink } from './deepLink.js';

export { parseDripnexUrl } from './deepLink.js';
export type { DripnexDeepLink } from './deepLink.js';

let pending: DripnexDeepLink | null = null;
let mainWindow: BrowserWindow | null = null;
let reopenMainWindow: (() => void) | null = null;

/** The window that opens notes. Links go here unless another window fits better. */
export function setDeepLinkWindow(win: BrowserWindow, reopen: () => void): void {
  mainWindow = win;
  reopenMainWindow = reopen;
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });
}

export function parseAuthVerifyToken(url: string): string | null {
  const parsed = parseDripnexUrl(url);
  return parsed?.kind === 'auth-verify' ? parsed.token : null;
}

export function queueAuthToken(token: string): void {
  pending = { kind: 'auth-verify', token };
}

export function queueDeepLink(link: DripnexDeepLink): void {
  pending = link;
}

export function takePendingAuthToken(): string | null {
  if (pending?.kind !== 'auth-verify') return null;
  const token = pending.token;
  pending = null;
  return token;
}

/** Windows whose interface is mounted and listening. A loaded page is not enough. */
const listening = new WeakSet<WebContents>();

function isReady(win: BrowserWindow): boolean {
  return !win.isDestroyed() && !win.webContents.isDestroyed() && listening.has(win.webContents);
}

/** A window says when it can take links, and gets the one that was waiting. */
export function registerDeepLinkListeners(): void {
  ipcMain.on('app:links-ready', event => {
    const { sender } = event;
    if (!listening.has(sender)) {
      listening.add(sender);
      sender.once('did-navigate', () => listening.delete(sender));
    }
    const link = pending;
    if (!link) return;
    pending = null;
    deliverDeepLink(link);
  });
}

/**
 * Sign-in starts in Settings, so its link returns there while it is open.
 * Only Settings and the main window say they are ready.
 */
function targetWindow(link: DripnexDeepLink): BrowserWindow | undefined {
  const settings =
    link.kind === 'auth-verify'
      ? BrowserWindow.getAllWindows().find(win => win !== mainWindow && isReady(win))
      : undefined;
  if (settings) return settings;
  return mainWindow && isReady(mainWindow) ? mainWindow : undefined;
}

function sendDeepLink(win: BrowserWindow, link: DripnexDeepLink): void {
  if (link.kind === 'auth-verify') {
    win.webContents.send('auth:verify-token', link.token);
  }
  win.webContents.send('app:deep-link', link);
  win.show();
  win.focus();
}

export function deliverAuthToken(token: string): void {
  deliverDeepLink({ kind: 'auth-verify', token });
}

export function deliverDeepLink(link: DripnexDeepLink): void {
  const mainWin = targetWindow(link);
  if (mainWin && !mainWin.webContents.isDestroyed()) {
    sendDeepLink(mainWin, link);
    return;
  }
  queueDeepLink(link);
  // Closed earlier: open it again, and it picks the link up when it loads.
  if (!mainWindow) reopenMainWindow?.();
}

export function deliverDripnexUrl(url: string): boolean {
  const parsed = parseDripnexUrl(url);
  if (!parsed) return false;
  deliverDeepLink(parsed);
  return true;
}
