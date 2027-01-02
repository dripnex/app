/**
 * Settings Schema
 *
 * Layer 1: Data model with versioning.
 * This file defines the structure of all settings and their defaults.
 *
 * IMPORTANT: When adding new settings:
 * 1. Add the type to the appropriate interface
 * 2. Add the default value to DEFAULT_SETTINGS
 * 3. Bump SETTINGS_VERSION and add migration logic in settingsStore.ts
 */

import { DEFAULT_MODEL } from '@dripnex/ai-core';
import { INK_ACCENT } from '../../ui/tokens/palette';

// ============================================================================
// Version
// ============================================================================

export const SETTINGS_VERSION = 10;

// ============================================================================
// Section Types
// ============================================================================

/** General application settings */
export interface GeneralSettings {
  /** Default notebook for new notes */
  defaultNotebookId: string;
  /** Remember window position and size on startup */
  rememberWindowPosition: boolean;
  /** Right-click Inspect Element and Toggle Developer Tools */
  developmentMode: boolean;
}

/** Update checker settings (stateful, not just a boolean) */
export interface UpdatesSettings {
  /** Auto-check for updates on startup */
  autoCheck: boolean;
  /** Timestamp of last check (null if never checked) */
  lastCheckedAt: number | null;
}

/** Appearance and theme settings */
export interface AppearanceSettings {
  /** Color theme: dark, light, or follow system */
  theme: 'dark' | 'light' | 'system';
  /** Accent color for highlights (hex) */
  accentColor: string;
  /** Zoom level for the interface */
  zoomLevel: string;
  /** @deprecated No longer used - kept for schema compatibility */
  acrylicBackground: boolean;
  /** Active plugin theme ID (null = use base dark/light) */
  activeThemeId: string | null;
  /** Glass blur. Auto follows hardware / reduced-motion. */
  performanceMode: 'auto' | 'high' | 'medium' | 'low';
  /** How much desktop shows through frosted palettes. 0 = theme default, 100 = very clear. */
  frostTransparency: number;
}

/** Backup settings */
export interface BackupSettings {
  /** Enable automatic backups */
  autoBackup: boolean;
  /** Backup interval in days */
  backupIntervalDays: number;
  /** Timestamp of last backup (null if never) */
  lastBackupAt: number | null;
}

/** AI Assistant settings */
export interface AiSettings {
  /** LLM provider id */
  provider: 'dripnex' | 'anthropic' | 'openai' | 'grok' | 'ollama';
  /** API key (provider-specific) */
  apiKey: string;
  /** Model id */
  model: string;
  /** Maximum number of notes to include as context */
  maxContextNotes: number;
  /** Ollama (or compatible) base URL. Empty = default localhost:11434 */
  baseUrl?: string;
  /** Local index embed provider */
  embedProvider: 'ollama' | 'openai';
  /** Embedding model id (must match the provider) */
  embedModel: string;
  /**
   * Next-edit suggestions (Inkdrop NES).
   * Manual = Alt+\\, automatic = after idle, disabled = off.
   */
  nesMode: 'manual' | 'automatic' | 'disabled';
}

/** Local integrations (MCP / local HTTP). */
export interface IntegrationsSettings {
  /** Start the local HTTP API (notes/books/tags) on loopback. */
  httpApiEnabled: boolean;
  /** Start the local HTTP API and show MCP connection snippets. */
  mcpEnabled: boolean;
  /** Allow MCP create/update/trash. Written to mcp.json next to the DB. */
  mcpWrites: boolean;
}

/** Editor settings for CodeMirror */
export interface EditorSettings {
  /** Font size in pixels */
  fontSize: number;
  /** Font family for editor text */
  fontFamily: string;
  /** Line height multiplier */
  lineHeight: number;
  /** Show line numbers gutter */
  lineNumbers: boolean;
  /** Highlight the current line */
  highlightActiveLine: boolean;
  /** Wrap long lines */
  lineWrapping: boolean;
  /** Show inline image previews */
  inlineImages: boolean;
  /** Allow scrolling past the end of document */
  scrollPastEnd: boolean;
  /** Tab size in spaces */
  tabSize: number;
  /** Use tabs instead of spaces for indentation */
  indentWithTabs: boolean;
  /** Enable spell check in editor */
  spellCheck: boolean;
  /** Cap editor and preview width so lines stay readable */
  readableLineLength: boolean;
}

// ============================================================================
// Full Schema (Versioned)
// ============================================================================

export interface SettingsSchemaV1 {
  version: 1;
  general: GeneralSettings;
  updates: UpdatesSettings;
  appearance: AppearanceSettings;
  editor: EditorSettings;
  backup: BackupSettings;
}

export interface SettingsSchemaV2 extends Omit<SettingsSchemaV1, 'version'> {
  version: 2;
  ai: AiSettings;
}

export interface SettingsSchemaV3 extends Omit<SettingsSchemaV2, 'version'> {
  version: 3;
}

export interface SettingsSchemaV4 extends Omit<SettingsSchemaV3, 'version'> {
  version: 4;
}

export interface SettingsSchemaV5 extends Omit<SettingsSchemaV4, 'version'> {
  version: 5;
}

export interface SettingsSchemaV6 extends Omit<SettingsSchemaV5, 'version'> {
  version: 6;
  integrations: IntegrationsSettings;
}

export interface SettingsSchemaV7 extends Omit<SettingsSchemaV6, 'version'> {
  version: 7;
}

export interface SettingsSchemaV8 extends Omit<SettingsSchemaV7, 'version'> {
  version: 8;
}

export interface SettingsSchemaV9 extends Omit<SettingsSchemaV8, 'version'> {
  version: 9;
}

/** V10: ink accent and Atkinson Hyperlegible Mono became the defaults. Same shape. */
export interface SettingsSchemaV10 extends Omit<SettingsSchemaV9, 'version'> {
  version: 10;
}

/** Current settings schema type */
export type SettingsSchema = SettingsSchemaV10;

/** Section keys (excluding version) */
export type SettingsSection = keyof Omit<SettingsSchema, 'version'>;

// ============================================================================
// Default Values
// ============================================================================

export const DEFAULT_GENERAL: GeneralSettings = {
  defaultNotebookId: 'inbox',
  rememberWindowPosition: true,
  developmentMode: false,
};

export const DEFAULT_UPDATES: UpdatesSettings = {
  autoCheck: true,
  lastCheckedAt: null,
};

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  theme: 'dark',
  accentColor: INK_ACCENT,
  zoomLevel: '1.0',
  acrylicBackground: false,
  activeThemeId: null,
  performanceMode: 'auto',
  frostTransparency: 40,
};

export const DEFAULT_AI: AiSettings = {
  provider: 'dripnex',
  apiKey: '',
  model: DEFAULT_MODEL,
  maxContextNotes: 5,
  baseUrl: '',
  embedProvider: 'ollama',
  embedModel: 'nomic-embed-text',
  nesMode: 'manual',
};

export const DEFAULT_EDITOR: EditorSettings = {
  fontSize: 14,
  fontFamily: "'Atkinson Hyperlegible Mono', ui-monospace, monospace",
  lineHeight: 1.6,
  lineNumbers: false,
  highlightActiveLine: false,
  lineWrapping: true,
  inlineImages: true,
  scrollPastEnd: true,
  tabSize: 2,
  indentWithTabs: false,
  spellCheck: true,
  readableLineLength: false,
};

export const DEFAULT_BACKUP: BackupSettings = {
  autoBackup: false,
  backupIntervalDays: 7,
  lastBackupAt: null,
};

export const DEFAULT_INTEGRATIONS: IntegrationsSettings = {
  httpApiEnabled: false,
  mcpEnabled: false,
  mcpWrites: false,
};

/** Complete default settings */
export const DEFAULT_SETTINGS: SettingsSchema = {
  version: SETTINGS_VERSION,
  general: DEFAULT_GENERAL,
  updates: DEFAULT_UPDATES,
  appearance: DEFAULT_APPEARANCE,
  ai: DEFAULT_AI,
  editor: DEFAULT_EDITOR,
  backup: DEFAULT_BACKUP,
  integrations: DEFAULT_INTEGRATIONS,
};
