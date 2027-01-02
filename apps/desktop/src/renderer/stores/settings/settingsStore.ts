/**
 * Settings Store
 *
 * Layer 2: State management with Zustand + persist.
 * Handles persistence to localStorage and migrations between versions.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  SettingsSchema,
  SettingsSection,
  GeneralSettings,
  UpdatesSettings,
  AppearanceSettings,
  AiSettings,
  EditorSettings,
  BackupSettings,
  IntegrationsSettings,
  DEFAULT_SETTINGS,
  DEFAULT_GENERAL,
  DEFAULT_UPDATES,
  DEFAULT_APPEARANCE,
  DEFAULT_AI,
  DEFAULT_EDITOR,
  DEFAULT_BACKUP,
  DEFAULT_INTEGRATIONS,
  SETTINGS_VERSION,
} from './schema';

// ============================================================================
// Store Interface
// ============================================================================

interface SettingsStore {
  /** Current settings state */
  settings: SettingsSchema;
  /** Loud error from boot-time safeStorage hydration. Not persisted. */
  aiKeyHydrationError: string | null;

  // Granular update actions (immutable updates)
  updateGeneral: (updates: Partial<GeneralSettings>) => void;
  updateUpdates: (updates: Partial<UpdatesSettings>) => void;
  updateAppearance: (updates: Partial<AppearanceSettings>) => void;
  updateAi: (updates: Partial<AiSettings>) => void;
  updateEditor: (updates: Partial<EditorSettings>) => void;
  updateBackup: (updates: Partial<BackupSettings>) => void;
  updateIntegrations: (updates: Partial<IntegrationsSettings>) => void;

  // Reset actions
  resetSection: (section: SettingsSection) => void;
  resetAll: () => void;
}

// ============================================================================
// Migration Logic
// ============================================================================

/**
 * Migrate settings from older versions to current version.
 * Add cases here when bumping SETTINGS_VERSION.
 */
/**
 * Defaults before v10. A picked Teal looks the same as the old default, so it
 * moves to ink too; Teal is still in Settings.
 */
const OLD_DEFAULT_ACCENTS = ['#5eead4', '#0d8a80', '#0f766e'];
const OLD_DEFAULT_EDITOR_FONT = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

export function migrateSettings(persisted: unknown, version: number): { settings: SettingsSchema } {
  // Type guard for persisted state
  const state = persisted as { settings?: Partial<SettingsSchema> } | undefined;

  // If no persisted state or no settings, return defaults
  if (!state?.settings) {
    return { settings: DEFAULT_SETTINGS };
  }

  let settings = state.settings as SettingsSchema;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let mutable = settings as any;

  // Migration: v0 (or undefined) -> v1
  if (version < 1) {
    mutable = {
      ...DEFAULT_SETTINGS,
      ...mutable,
      version: 1,
      // Ensure all sections exist with defaults
      general: { ...DEFAULT_GENERAL, ...mutable.general },
      updates: { ...DEFAULT_UPDATES, ...mutable.updates },
      appearance: { ...DEFAULT_APPEARANCE, ...mutable.appearance },
      editor: { ...DEFAULT_EDITOR, ...mutable.editor },
      backup: { ...DEFAULT_BACKUP, ...mutable.backup },
    };
  }

  // Migration: v1 -> v2 (add AI settings)
  if (version < 2) {
    mutable = {
      ...mutable,
      version: 2,
      ai: { ...DEFAULT_AI, ...mutable.ai },
    };
  }

  // Migration: v2 -> v3 (add provider field to AI settings)
  if (version < 3) {
    mutable = {
      ...mutable,
      version: 3,
      ai: { provider: 'anthropic', ...mutable.ai },
    };
  }

  // Migration: v3 -> v4 (embed provider/model for the local index)
  if (version < 4) {
    mutable = {
      ...mutable,
      version: 4,
      ai: {
        ...DEFAULT_AI,
        ...mutable.ai,
        embedProvider: mutable.ai?.embedProvider ?? DEFAULT_AI.embedProvider,
        embedModel: mutable.ai?.embedModel ?? DEFAULT_AI.embedModel,
      },
    };
  }

  // Migration: v4 -> v5 (Development Mode / Inspect Element)
  if (version < 5) {
    mutable = {
      ...mutable,
      version: 5,
      general: {
        ...DEFAULT_GENERAL,
        ...mutable.general,
        developmentMode: mutable.general?.developmentMode ?? false,
      },
    };
  }

  // Migration: v5 -> v6 (MCP / local HTTP in Integrations)
  if (version < 6) {
    mutable = {
      ...mutable,
      version: 6,
      integrations: { ...DEFAULT_INTEGRATIONS, ...mutable.integrations },
    };
  }

  // Migration: v6 -> v7 (next-edit suggestions)
  if (version < 7) {
    mutable = {
      ...mutable,
      version: 7,
      ai: {
        ...DEFAULT_AI,
        ...mutable.ai,
        nesMode: mutable.ai?.nesMode ?? DEFAULT_AI.nesMode,
      },
    };
  }

  // Migration: v7 -> v8 (persisted glass / blur mode)
  if (version < 8) {
    mutable = {
      ...mutable,
      version: 8,
      appearance: {
        ...DEFAULT_APPEARANCE,
        ...mutable.appearance,
        performanceMode: mutable.appearance?.performanceMode ?? DEFAULT_APPEARANCE.performanceMode,
      },
    };
  }

  // Migration: v8 -> v9 (frosted palette transparency)
  if (version < 9) {
    mutable = {
      ...mutable,
      version: 9,
      appearance: {
        ...DEFAULT_APPEARANCE,
        ...mutable.appearance,
        frostTransparency:
          mutable.appearance?.frostTransparency ?? DEFAULT_APPEARANCE.frostTransparency,
      },
    };
  }

  // Migration: v9 -> v10 (ink accent and Atkinson Hyperlegible Mono as defaults)
  if (version < 10) {
    const appearance = { ...DEFAULT_APPEARANCE, ...mutable.appearance };
    const editor = { ...DEFAULT_EDITOR, ...mutable.editor };
    const usesOldAccent =
      !appearance.activeThemeId &&
      OLD_DEFAULT_ACCENTS.includes(String(appearance.accentColor).toLowerCase());
    mutable = {
      ...mutable,
      version: 10,
      appearance: usesOldAccent
        ? { ...appearance, accentColor: DEFAULT_APPEARANCE.accentColor }
        : appearance,
      editor:
        editor.fontFamily === OLD_DEFAULT_EDITOR_FONT
          ? { ...editor, fontFamily: DEFAULT_EDITOR.fontFamily }
          : editor,
    };
  }

  settings = mutable as SettingsSchema;
  return { settings };
}

/** Persist shape: provider stays, the secret never hits localStorage. */
export function partializeSettings(state: SettingsStore): { settings: SettingsSchema } {
  return {
    settings: {
      ...state.settings,
      ai: { ...state.settings.ai, apiKey: '' },
    },
  };
}

// ============================================================================
// Store Implementation
// ============================================================================

export const useSettingsStore = create<SettingsStore>()(
  persist(
    set => ({
      settings: DEFAULT_SETTINGS,
      aiKeyHydrationError: null,

      // Update general settings
      updateGeneral: updates =>
        set(state => ({
          settings: {
            ...state.settings,
            general: { ...state.settings.general, ...updates },
          },
        })),

      // Update updates settings
      updateUpdates: updates =>
        set(state => ({
          settings: {
            ...state.settings,
            updates: { ...state.settings.updates, ...updates },
          },
        })),

      // Update appearance settings
      updateAppearance: updates =>
        set(state => ({
          settings: {
            ...state.settings,
            appearance: { ...state.settings.appearance, ...updates },
          },
        })),

      // Update AI settings
      updateAi: updates =>
        set(state => ({
          settings: {
            ...state.settings,
            ai: { ...state.settings.ai, ...updates },
          },
        })),

      // Update editor settings
      updateEditor: updates =>
        set(state => ({
          settings: {
            ...state.settings,
            editor: { ...state.settings.editor, ...updates },
          },
        })),

      // Update backup settings
      updateBackup: updates =>
        set(state => ({
          settings: {
            ...state.settings,
            backup: { ...state.settings.backup, ...updates },
          },
        })),

      updateIntegrations: updates =>
        set(state => ({
          settings: {
            ...state.settings,
            integrations: {
              ...DEFAULT_INTEGRATIONS,
              ...state.settings.integrations,
              ...updates,
            },
          },
        })),

      // Reset a specific section to defaults
      resetSection: section =>
        set(state => {
          const defaults: Record<SettingsSection, unknown> = {
            general: DEFAULT_GENERAL,
            updates: DEFAULT_UPDATES,
            appearance: DEFAULT_APPEARANCE,
            ai: DEFAULT_AI,
            editor: DEFAULT_EDITOR,
            backup: DEFAULT_BACKUP,
            integrations: DEFAULT_INTEGRATIONS,
          };
          return {
            settings: {
              ...state.settings,
              [section]: defaults[section],
            },
          };
        }),

      // Reset all settings to defaults
      resetAll: () => set({ settings: DEFAULT_SETTINGS }),
    }),
    {
      name: 'dripnex-settings',
      version: SETTINGS_VERSION,
      migrate: migrateSettings,
      // SECURITY: never persist the AI API key to localStorage. The key is
      // stored encrypted via Electron safeStorage (OS keychain) and rehydrated
      // into memory on demand (see AiPanel/AiSection). Writing it here would
      // leave it in cleartext on disk, defeating safeStorage.
      partialize: partializeSettings,
    }
  )
);

// ============================================================================
// Selectors (for convenience)
// ============================================================================

export const selectSettings = (state: SettingsStore) => state.settings;
export const selectGeneral = (state: SettingsStore) => state.settings.general;
export const selectUpdates = (state: SettingsStore) => state.settings.updates;
export const selectAppearance = (state: SettingsStore) => state.settings.appearance;
export const selectAi = (state: SettingsStore) => state.settings.ai;
export const selectAiKeyHydrationError = (state: SettingsStore) => state.aiKeyHydrationError;
export const selectEditor = (state: SettingsStore) => state.settings.editor;
export const selectBackup = (state: SettingsStore) => state.settings.backup;
export const selectIntegrations = (state: SettingsStore) => state.settings.integrations;

// Individual editor settings selectors (for CodeMirror integration)
export const selectFontSize = (state: SettingsStore) => state.settings.editor.fontSize;
export const selectFontFamily = (state: SettingsStore) => state.settings.editor.fontFamily;
export const selectLineHeight = (state: SettingsStore) => state.settings.editor.lineHeight;
export const selectLineNumbers = (state: SettingsStore) => state.settings.editor.lineNumbers;
export const selectHighlightActiveLine = (state: SettingsStore) =>
  state.settings.editor.highlightActiveLine;
export const selectLineWrapping = (state: SettingsStore) => state.settings.editor.lineWrapping;
export const selectInlineImages = (state: SettingsStore) => state.settings.editor.inlineImages;
export const selectScrollPastEnd = (state: SettingsStore) => state.settings.editor.scrollPastEnd;
export const selectTabSize = (state: SettingsStore) => state.settings.editor.tabSize;
export const selectIndentWithTabs = (state: SettingsStore) => state.settings.editor.indentWithTabs;
export const selectSpellCheck = (state: SettingsStore) => state.settings.editor.spellCheck;

// ============================================================================
// One-time migration: scrub a previously-persisted API key
// ============================================================================

// Builds before the `partialize` fix wrote `ai.apiKey` to localStorage in
// cleartext. `partialize` stops FUTURE writes, but an already-stored key would
// linger until the next persist. Proactively strip it from the stored blob on
// startup. The in-memory value (rehydrated from this same blob) is then
// re-sourced from safeStorage by AiPanel/AiSection.
if (typeof window !== 'undefined') {
  try {
    const STORAGE_KEY = 'dripnex-settings';
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.state?.settings?.ai?.apiKey) {
        parsed.state.settings.ai.apiKey = '';
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      }
    }
  } catch {
    // Malformed/absent storage — nothing to scrub.
  }

  const hydrateFromSafeStorage = () => {
    const api = window.dripnex?.ai;
    if (!api?.getKey) return;
    const provider = useSettingsStore.getState().settings.ai.provider;
    if (!provider || provider === 'ollama') return;
    void api
      .getKey(provider)
      .then(key => {
        if (key) useSettingsStore.getState().updateAi({ apiKey: key });
        useSettingsStore.setState({ aiKeyHydrationError: null });
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : 'Failed to load AI API key';
        console.error('[settings] failed to hydrate AI key from safeStorage', err);
        useSettingsStore.setState({ aiKeyHydrationError: message });
      });
  };

  // Persist rehydrates async from localStorage (apiKey always ''). If we
  // load safeStorage first, that write gets clobbered. Wait until persist
  // has finished, then overlay the key.
  type PersistApi = {
    hasHydrated: () => boolean;
    onFinishHydration: (fn: () => void) => void;
  };
  const persistApi = (useSettingsStore as { persist?: PersistApi }).persist;
  if (persistApi?.hasHydrated()) {
    hydrateFromSafeStorage();
  } else if (persistApi?.onFinishHydration) {
    persistApi.onFinishHydration(hydrateFromSafeStorage);
  } else {
    hydrateFromSafeStorage();
  }
}

// ============================================================================
// Cross-Window Sync via IPC
// ============================================================================

// Anti-loop flag: prevents re-emitting when receiving sync from another window
let isRemoteUpdate = false;

// Setup sync listeners (only in browser environment with preload API available)
if (typeof window !== 'undefined' && window.dripnex?.settings) {
  // Listen for settings sync from other windows
  window.dripnex.settings.onSync((incoming: unknown) => {
    // Only accept full settings objects (must have version + all sections)
    const data = incoming as Record<string, unknown> | null;
    if (!data || typeof data !== 'object' || !data.version || !data.editor) return;

    // Cast through unknown to satisfy TS
    const s = data as unknown as Partial<SettingsSchema>;

    // The API key is intentionally stripped from the broadcast (see below), so
    // incoming sync always carries apiKey=''. Preserve THIS window's in-memory
    // key instead of clobbering it — each window hydrates its own key from
    // safeStorage and must not lose it when another window changes a setting.
    // BUT if the sync also switches the provider, the in-memory key belongs to
    // the OLD provider — drop it and let AiPanel rehydrate the new provider's
    // key from safeStorage, so we never carry provider A's key into provider B.
    const currentAi = useSettingsStore.getState().settings.ai;
    const incomingProvider = s.ai?.provider ?? currentAi.provider;
    const preservedApiKey = incomingProvider === currentAi.provider ? currentAi.apiKey : '';

    // Merge with defaults to ensure no section is undefined
    const merged: SettingsSchema = {
      ...DEFAULT_SETTINGS,
      ...s,
      general: { ...DEFAULT_GENERAL, ...s.general },
      updates: { ...DEFAULT_UPDATES, ...s.updates },
      appearance: { ...DEFAULT_APPEARANCE, ...s.appearance },
      ai: { ...DEFAULT_AI, ...s.ai, apiKey: preservedApiKey },
      editor: { ...DEFAULT_EDITOR, ...s.editor },
      backup: { ...DEFAULT_BACKUP, ...s.backup },
      integrations: { ...DEFAULT_INTEGRATIONS, ...s.integrations },
    };

    isRemoteUpdate = true;
    useSettingsStore.setState({ settings: merged });
    isRemoteUpdate = false;
  });

  // Emit changes to other windows when settings change locally
  let prevSettings = useSettingsStore.getState().settings;
  useSettingsStore.subscribe(state => {
    if (!isRemoteUpdate && state.settings !== prevSettings) {
      // SECURITY: strip the API key before broadcasting across windows. Each
      // window rehydrates the key from safeStorage on its own; it must never
      // travel over the cross-window IPC channel in cleartext.
      const safeSettings = {
        ...state.settings,
        ai: { ...state.settings.ai, apiKey: '' },
      };
      window.dripnex.settings.broadcast(safeSettings as unknown as Record<string, unknown>);
    }
    prevSettings = state.settings;
  });
}
