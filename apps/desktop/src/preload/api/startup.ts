import { ipcRenderer } from 'electron';
import type { StartupProblemInfo } from '../../shared/startupProblem';

/** Only answered while the startup problem window is open. */
export interface StartupAPI {
  problem: () => Promise<StartupProblemInfo>;
  retry: () => Promise<void>;
  showLibrary: () => Promise<void>;
  quit: () => Promise<void>;
}

export function createStartupApi(): StartupAPI {
  return {
    problem: () => ipcRenderer.invoke('startup:problem'),
    retry: () => ipcRenderer.invoke('startup:retry'),
    showLibrary: () => ipcRenderer.invoke('startup:showLibrary'),
    quit: () => ipcRenderer.invoke('startup:quit'),
  };
}
