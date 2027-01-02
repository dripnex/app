import { describe, it, expect } from 'vitest';
import { INK_ACCENT } from '../../../ui/tokens/palette';
import { DEFAULT_AI, DEFAULT_SETTINGS, SETTINGS_VERSION } from '../schema';
import { migrateSettings, partializeSettings, useSettingsStore } from '../settingsStore';

describe('settingsStore persistence', () => {
  it('partialize keeps the provider and strips the API key', () => {
    const state = {
      ...useSettingsStore.getState(),
      settings: {
        ...DEFAULT_SETTINGS,
        ai: {
          ...DEFAULT_AI,
          provider: 'anthropic' as const,
          apiKey: 'sk-secret-must-not-persist',
        },
      },
    };

    const partial = partializeSettings(state);

    expect(partial.settings.ai.provider).toBe('anthropic');
    expect(partial.settings.ai.apiKey).toBe('');
    expect(JSON.stringify(partial)).not.toContain('sk-secret');
  });

  it('defaults MCP off and keeps integrations through persist', () => {
    expect(DEFAULT_SETTINGS.integrations).toEqual({
      httpApiEnabled: false,
      mcpEnabled: false,
      mcpWrites: false,
    });
    const partial = partializeSettings(useSettingsStore.getState());
    expect(partial.settings.integrations.mcpEnabled).toBe(false);
    expect(partial.settings.integrations.mcpWrites).toBe(false);
  });

  it('defaults next-edit suggestions to manual', () => {
    expect(DEFAULT_SETTINGS.ai.nesMode).toBe('manual');
    expect(DEFAULT_SETTINGS.version).toBe(SETTINGS_VERSION);
  });
});

describe('settings migration to v10', () => {
  const OLD_MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

  function v9(appearance: object, editor: object = {}) {
    return migrateSettings(
      {
        settings: {
          ...DEFAULT_SETTINGS,
          version: 9,
          appearance: { ...DEFAULT_SETTINGS.appearance, ...appearance },
          editor: { ...DEFAULT_SETTINGS.editor, ...editor },
        },
      },
      9
    ).settings;
  }

  it.each(['#5eead4', '#0D8A80', '#0f766e'])('moves the old default accent %s to ink', accent => {
    expect(v9({ accentColor: accent }).appearance.accentColor).toBe(INK_ACCENT);
  });

  it('keeps a picked accent and the accent of a named palette', () => {
    expect(v9({ accentColor: '#f472b6' }).appearance.accentColor).toBe('#f472b6');
    expect(
      v9({ accentColor: '#5eead4', activeThemeId: 'some-palette' }).appearance.accentColor
    ).toBe('#5eead4');
  });

  it('moves the old default editor font and keeps a picked one', () => {
    expect(v9({}, { fontFamily: OLD_MONO }).editor.fontFamily).toBe(
      DEFAULT_SETTINGS.editor.fontFamily
    );
    const picked = "'Fira Code', ui-monospace, monospace";
    expect(v9({}, { fontFamily: picked }).editor.fontFamily).toBe(picked);
  });
});
