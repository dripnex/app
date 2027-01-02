import { existsSync } from 'fs';
import { dirname } from 'path';
import { app, BrowserWindow, ipcMain, nativeTheme, shell } from 'electron';
import type { StartupProblemInfo } from '../../shared/startupProblem.js';
import { rendererDevBase } from '../devRenderer.js';
import { resolveAppIconPath } from './icons.js';
import { rendererHtmlPath, rendererWebPreferences } from './paths.js';

interface StartupProblem {
  error: unknown;
  libraryPath: string | null;
  /** False when the notes themselves could not be opened. */
  libraryOpen: boolean;
}

/**
 * The app could not start. Say so in a window instead of quitting in silence.
 * Nothing else is registered at this point, so this brings its own handlers.
 */
export function showStartupProblem({ error, libraryPath, libraryOpen }: StartupProblem): void {
  const info: StartupProblemInfo = {
    detail: error instanceof Error ? error.message : String(error),
    libraryPath,
    libraryExists: libraryPath !== null && existsSync(libraryPath),
    libraryOpen,
  };

  ipcMain.handle('startup:problem', () => info);
  ipcMain.handle('startup:retry', () => {
    app.relaunch();
    app.exit(0);
  });
  ipcMain.handle('startup:showLibrary', async () => {
    if (!libraryPath) return;
    if (existsSync(libraryPath)) shell.showItemInFolder(libraryPath);
    else await shell.openPath(dirname(libraryPath));
  });
  ipcMain.handle('startup:quit', () => app.exit(1));

  const window = new BrowserWindow({
    width: 620,
    height: 460,
    minWidth: 520,
    minHeight: 400,
    show: false,
    title: 'Dripnex',
    icon: resolveAppIconPath(),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1b2023' : '#dde3e3',
    webPreferences: rendererWebPreferences(),
  });
  window.on('ready-to-show', () => window.show());
  window.on('closed', () => app.exit(1));

  const query = { view: 'startup-problem' };
  const devBase = rendererDevBase();
  if (devBase) void window.loadURL(`${devBase}?${new URLSearchParams(query)}`);
  else void window.loadFile(rendererHtmlPath(), { query });
}
