import { BrowserWindow } from 'electron';
import { loadDevRenderer, rendererDevBase } from '../devRenderer.js';
import { resolveAppIconPath } from './icons.js';
import { rendererHtmlPath, rendererWebPreferences } from './paths.js';
import { forgetClosable, trackClosable } from './closable.js';
import { frostedWindowOptions, wireFrosted } from './vibrancy.js';

let settingsWindow: BrowserWindow | null = null;

/** `section` picks the page a new Settings window opens on. An open window is only focused. */
export function createSettingsWindow(section?: string): BrowserWindow {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.focus();
    return settingsWindow;
  }

  settingsWindow = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 900,
    minHeight: 620,
    show: false,
    icon: resolveAppIconPath(),
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 8, y: 8 },
    ...frostedWindowOptions(),
    title: 'Settings',
    webPreferences: rendererWebPreferences(),
  });

  wireFrosted(settingsWindow);

  const settingsId = settingsWindow.webContents.id;
  trackClosable(settingsId);

  settingsWindow.on('ready-to-show', () => {
    if (!settingsWindow || settingsWindow.isDestroyed()) return;
    settingsWindow.show();
  });

  settingsWindow.on('closed', () => {
    forgetClosable(settingsId);
    settingsWindow = null;
  });

  const query: Record<string, string> = { view: 'settings', ...(section ? { section } : {}) };
  const devBase = rendererDevBase();
  if (devBase) {
    void loadDevRenderer(settingsWindow, `${devBase}?${new URLSearchParams(query)}`);
  } else {
    void settingsWindow.loadFile(rendererHtmlPath(), {
      query,
    });
  }

  return settingsWindow;
}

export function closeSettingsWindow(): void {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.close();
  }
}
