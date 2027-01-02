import { describe, expect, it } from 'vitest';
import { panesFrom, savedColorScheme, savedZoom } from '../bootState';
import { startupCopy } from '../startupCopy';

const stored = (theme: string) => ({ state: { settings: { appearance: { theme } } } });

describe('savedColorScheme', () => {
  it('follows the saved choice over the system', () => {
    expect(savedColorScheme(stored('light'), true)).toBe('light');
    expect(savedColorScheme(stored('dark'), false)).toBe('dark');
  });

  it('follows the system only when asked to', () => {
    expect(savedColorScheme(stored('system'), false)).toBe('light');
    expect(savedColorScheme(null, false)).toBe('dark');
  });
});

describe('savedZoom', () => {
  const zoom = (zoomLevel: unknown) => ({ state: { settings: { appearance: { zoomLevel } } } });

  it('uses the saved zoom, and 100% when it is missing or broken', () => {
    expect(savedZoom(zoom('1.3'))).toBe('1.3');
    expect(savedZoom(zoom('big'))).toBe('1.0');
    expect(savedZoom(null)).toBe('1.0');
  });
});

describe('panesFrom', () => {
  it('uses the saved widths, and the defaults for bad ones', () => {
    expect(panesFrom('', true, { sidebarWidth: 260, notelistWidth: 'x' })).toEqual({
      sidebar: 260,
      list: 280,
    });
  });

  it('hides what the person had hidden', () => {
    expect(panesFrom('', true, { sidebarCollapsed: true })).toEqual({ sidebar: 0, list: 280 });
    expect(panesFrom('', true, { distractionFree: true })).toEqual({ sidebar: 0, list: 0 });
  });

  it('draws no columns where the window has none', () => {
    expect(panesFrom('?view=settings', true, null)).toBeNull();
    expect(panesFrom('?noteWindow=1', true, null)).toBeNull();
    expect(panesFrom('', false, null)).toBeNull();
  });
});

describe('startupCopy', () => {
  const problem = { detail: '', libraryPath: '/x/dripnex.db', libraryExists: true };

  it('tells an unreadable library from a missing one and from another failure', () => {
    expect(startupCopy({ ...problem, libraryOpen: false }).title).toBe('Your notes didn’t open');
    expect(startupCopy({ ...problem, libraryOpen: false, libraryExists: false }).title).toMatch(
      /couldn’t create/
    );
    expect(startupCopy({ ...problem, libraryOpen: true }).title).toBe('Dripnex didn’t start');
  });
});
