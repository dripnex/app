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

function savedAppearance(stored: unknown): { theme?: unknown; zoomLevel?: unknown } {
  const root = stored as { state?: { settings?: { appearance?: object } } } | null;
  return root?.state?.settings?.appearance ?? {};
}

/** The app zooms the body, so the first frame has to as well or its columns jump. */
export function savedZoom(stored: unknown): string {
  const { zoomLevel } = savedAppearance(stored);
  return typeof zoomLevel === 'string' && Number(zoomLevel) > 0 ? zoomLevel : '1.0';
}

export function savedColorScheme(stored: unknown, systemIsDark: boolean): 'light' | 'dark' {
  const { theme } = savedAppearance(stored);
  if (theme === 'light' || theme === 'dark') return theme;
  if (theme === 'system') return systemIsDark ? 'dark' : 'light';
  return 'dark';
}

export function applySavedAppearance(): void {
  const stored = readJson(SETTINGS_KEY);
  const scheme = savedColorScheme(
    stored,
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
  document.documentElement.setAttribute('data-color-scheme', scheme);
  document.documentElement.style.colorScheme = scheme;
  document.body.style.zoom = savedZoom(stored);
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
