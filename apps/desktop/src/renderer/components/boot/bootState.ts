/**
 * What the first frame needs to know, read straight from localStorage. The
 * stores that own these values load with the app, which is what we wait for.
 */

const SETTINGS_KEY = 'dripnex-settings';
const LAYOUT_KEY = 'dripnex:layout';
const ONBOARDING_KEY = 'dripnex-onboarding-done';

export interface BootPanes {
  sidebar: number;
  list: number;
}

function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

export function savedColorScheme(stored: unknown, systemIsDark: boolean): 'light' | 'dark' {
  const theme = (stored as { state?: { settings?: { appearance?: { theme?: unknown } } } } | null)
    ?.state?.settings?.appearance?.theme;
  if (theme === 'light' || theme === 'dark') return theme;
  if (theme === 'system') return systemIsDark ? 'dark' : 'light';
  return 'dark';
}

export function applySavedColorScheme(): void {
  const scheme = savedColorScheme(
    readJson(SETTINGS_KEY),
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
  document.documentElement.setAttribute('data-color-scheme', scheme);
  document.documentElement.style.colorScheme = scheme;
}

/** Column widths for the main window. Null where the window has no columns. */
export function panesFrom(search: string, onboarded: boolean, layout: unknown): BootPanes | null {
  const params = new URLSearchParams(search);
  if (params.has('view') || params.has('noteWindow') || !onboarded) return null;

  const saved = (layout ?? {}) as Record<string, unknown>;
  const width = (value: unknown, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  const focused = saved.distractionFree === true;
  return {
    sidebar: focused || saved.sidebarCollapsed === true ? 0 : width(saved.sidebarWidth, 220),
    list: focused ? 0 : width(saved.notelistWidth, 280),
  };
}

export function bootPanes(search: string): BootPanes | null {
  return panesFrom(search, localStorage.getItem(ONBOARDING_KEY) !== null, readJson(LAYOUT_KEY));
}
