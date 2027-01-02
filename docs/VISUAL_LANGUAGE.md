# Desktop visual language

Rules for Dripnex desktop chrome. This file is the decision log so later
polish does not invent a second system.

**Source of truth (in this order):**

1. `apps/desktop/src/renderer/ui/tokens/tokens.css` — shipped type, space, color
2. This file — AuthGate / list / editor / empty-state rules
3. Existing desktop CSS modules and primitives (`Button`, `Input`)
4. [`docs/BRAND.md`](./BRAND.md) — voice and anti-values, not a new palette

AuthGate is the first window: [`docs/adr/002-authgate-stays.md`](./adr/002-authgate-stays.md).

---

## Not a source of truth

Do **not** copy these. They are not the product.

| Surface                                                                 | What it is (22 Aug 2026)       | Do not take                           |
| ----------------------------------------------------------------------- | ------------------------------ | ------------------------------------- |
| [dripnex.app](https://dripnex.app)                                      | GoDaddy parking page           | Black CTA, pale-blue tiles, Helvetica |
| [dripnex.github.io/readide](https://dripnex.github.io/readide)          | 404                            | Nothing                               |
| `docs/archived/plans-2026/2026-02-18-marketing-site-redesign-design.md` | Unshipped violet/Raycast draft | Gradients, Inter 800, indigo accent   |

If the public site later becomes real product chrome, still prefer this
file + `tokens.css` until Tomás says the site is canonical.

---

## How to decide

1. Use a token. Do not hardcode color, type, space, or radius in a module.
2. Hierarchy is size, weight, and space. Color underlines. It does not
   steer (no accent timestamps, no accent title-on-focus).
3. If a change would “grab attention”, it is probably wrong.
4. If it is a brand call (accent hue, logo, mesh vs still wash), ask
   Tomás. Do not guess a palette.

---

## Tokens

Canonical names are in `tokens.css`. Both dark and light define the same
set. Aliases exist for older modules (`--color-*`, `--bg-primary`).

Prefer:

| Role        | Token                                         |
| ----------- | --------------------------------------------- |
| Page        | `--bg-base`                                   |
| Pane        | `--bg-inset` (list), `--bg-elevated` (editor) |
| Row hover   | `--bg-hover`                                  |
| Raised card | `--glass-bg` + `--border`                     |
| Body text   | `--text-primary`                              |
| Secondary   | `--text-secondary`                            |
| Meta        | `--text-muted`                                |
| Icon empty  | `--text-faint`                                |
| Focus ring  | `--accent` + `--accent-muted` glow            |
| Danger      | `--danger`                                    |

Accent (`--accent`) is for focus, selection underline, links, active
toggles, and the `Button` primary fill. It is ink by default. Do not invent a second primary
(no pale-blue tile).

**AuthGate primary action** matches `Button` primary: `--accent` fill,
`--text-on-accent` label, `--accent-hover` on hover. Secondary (“Request a new
link”) matches `Button` secondary (border, no fill).

---

## Type

```
--text-xs    12px   meta, chips, list footer
--text-sm    13px   hints, search, toolbar labels
--text-base  13px   chrome controls
--text-lg    15px   list titles, empty titles, editor title
--text-xl    17px   reserved
--text-2xl   22px   AuthGate heading
```

Weights: 400 body, 500 chrome titles, 600 AuthGate heading only.
Letter-spacing `--tracking-tight` on titles. Line-height
`--leading-normal` (1.5) in chrome, `--leading-relaxed` (1.65) on
AuthGate copy.

`body` is 14px. Do not invent a sixth size in a module.

Font: `--font-sans` is Atkinson Hyperlegible Next. Editor body: user
preference, default Atkinson Hyperlegible Mono (`--font-mono`). The files and
their OFL licenses are in `src/renderer/assets/fonts`. Do not set Helvetica as the
first family to mimic the parking page. If a font “speaks”, it is wrong.
Replacing the stack is a Tomás call.

---

## Space

4px scale: `--space-1` … `--space-10`.

| Surface        | Rule                                      |
| -------------- | ----------------------------------------- |
| Chrome headers | `--chrome-header-height` 44px, pad 8×10   |
| List rows      | 10×14, 2px between title / meta / preview |
| Empty states   | `--space-8` × `--space-6`, centered       |
| AuthGate card  | `--space-6` sides, `--space-8` bottom     |
| Forms          | `--space-2` between fields                |

Radii: `--radius-sm` 4, `--radius-md` 5 (controls, rows),
`--radius-lg` and `--radius-xl` 8 (menus, cards). The note sheet has none. AuthGate card is `--radius-xl`. Do not use 16px.

---

## Color (shipped vs brand vs site)

Ink and pencil. You write in ink; an agent writes in pencil.

| Role                         | Light     | Dark      |
| ---------------------------- | --------- | --------- |
| Desk, sidebar `--bg-surface` | `#dde3e3` | `#1b2023` |
| Panel, list `--bg-inset`     | `#e9edec` | `#22282b` |
| Sheet, note `--bg-elevated`  | `#ffffff` | `#2b3235` |
| Ink `--text-primary`         | `#20272a` | `#ecf0ef` |
| Pencil `--pencil-ink`        | `#0f5c75` | `#a9dfef` |
| Red `--danger`               | `#ad2e2c` | `#f5a69e` |

- The default accent is ink: `--accent` points at `--text-primary`, so it
  follows light, dark and named palettes. People can pick another in Settings.
- Text on an accent fill is always `--text-on-accent`. Never `white` or
  `--bg-base`: ink is near-white in dark.
- `--pencil`, `--pencil-wash` and `--pencil-ink` mean an agent wrote,
  suggested or is running this. Do not use them, or any blue, for anything else
  in the chrome. Tag and note-kind colors are the person's own.

---

## Empty-state voice

Empty states explain what is missing. They do not cheer, sparkle, or
sell.

**Shape:** faint 28px icon → 14/500 title → 12px muted hint.
Center in the pane (`flex: 1`), not a 200px stub.

**Copy:**

| State        | Title          | Hint                                 |
| ------------ | -------------- | ------------------------------------ |
| No notes     | No notes yet   | Press {mod}+N. Messy input is enough |
| Pinned empty | Nothing pinned | Pin a note to keep it here           |
| Trash empty  | Trash is empty | Deleted notes appear here            |
| Search empty | No matches     | Try a different search               |
| Editor empty | Select a note  | Or press {mod}+N to create one       |

Shortcuts use `modAccel()` (`⌘` on Apple, `Ctrl+` elsewhere).
No Sparkles. No “found”. No “your first”. Nested lists (notebooks,
tags) stay text-only.

---

## Welcome

First launch is a sheet, not a pitch. `Welcome.tsx` puts a small Markdown editor
on the desk. The margin lists what Dripnex reads from it (title, tasks, tags,
links); an empty row is a button that writes its mark. Whatever is written
becomes the first note, whichever way the person leaves.

## Sign-in

Optional, and only for sync (ADR 007). `MagicLinkFlow.tsx` covers the Settings
window: the form on paper, and beside it a note that stays readable on both
computers and not on the server between them. One emailed link signs in or
creates the account. Errors stay next to what caused them and keep the email.

## Opening

The first frame has the saved light or dark colors and the saved column widths
(`components/boot`). The mark appears after 300ms and words after 2s, so a
normal start shows neither. No spinners. If the app cannot start,
`StartupProblem.tsx` says what failed and where the notes are. Never claim more
than is known about the file.

## AuthGate

Not mounted since ADR 007. These rules apply only if it returns.

AuthGate is the first window. Sign in / Sign up tabs, magic-link email.
No guest skip. See ADR 002.

Visual rules:

- Screen fills `--bg-base`. Card is glass + `--radius-xl`.
- Backdrop may move, but colors come from surface tokens (no blue
  wash). `prefers-reduced-motion` freezes the mesh.
- Follows `data-color-scheme` like the rest of the app.
- Tabs sit on `--bg-inset`; active tab is `--bg-elevated`.
- Input focus matches the Input primitive (accent border + muted ring).
- Primary button matches `Button` primary (`--accent` fill).

Whether the mesh stays at all is a Tomás call (brand says no
gradients). Polish may quiet it; do not remove the gate.

---

## Note list chrome

- Pane: `--bg-inset`. Header matches `--chrome-header-*`.
- Title in the header is `--text-lg` / 500, same weight as rows.
- Rows: hover `--bg-surface`. Selected: 8% `--text-primary` wash +
  2px inset accent bar (accent underlines).
- Timestamp is `--text-muted`, not accent.
- Preview: two lines, `--text-sm`, `--text-muted`.
- Staggered enter is allowed; honor `prefers-reduced-motion`.
- Search field: 28px, `--text-sm`, accent focus ring.

---

## Editor chrome

- Pane: `--bg-elevated`. Header same 44px chrome as the list.
- Title field: `--text-lg` / 500. Focus keeps `--text-primary`.
- Formatting toolbar: 28×28, `--radius-md`, hover `--bg-hover`.
  Active toggle: `--accent-subtle` fill + `--accent` icon.
- CodeMirror: transparent editor, tokenized gutters
  (`--cm-gutter-*`). Cursor and selection may use accent.
- Do not persist AST. Do not restyle the user’s markdown.

---

## Motion

150–200ms, `--transition-fast` / `--transition-normal`.
No bounce. No scale-on-press except existing 0.95 presses already in
chrome. Always respect `prefers-reduced-motion`.
