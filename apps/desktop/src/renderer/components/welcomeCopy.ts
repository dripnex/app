import { scanMarkdown } from '@dripnex/markdown';
import { modAccel } from '../utils/modAccel';

export const WELCOME_HEADLINE = 'The hackable AI note taker';
export const WELCOME_LEDE =
  'Write messy input on the sheet. The margin shows what Dripnex makes of it.';
export const WELCOME_PLACEHOLDER = 'What is on your mind?';
export const WELCOME_CREATE = 'Create a note';
export const WELCOME_SKIP = 'Skip';
export const WELCOME_STORAGE =
  'Notes live in a SQLite database on this computer. They open without an account.';

export function welcomeHint(): string {
  return `${modAccel('P')} finds every command later.`;
}

/** Ready-made messy notes, so the margin has something to read. */
export const WELCOME_STARTERS = [
  {
    label: 'Meeting',
    text: '# Weekly sync\n\nAna wants the export by Friday. Budget is still open.\n\n- [ ] Send Ana the draft\n- [ ] Ask about the budget\n\nSee [[Export plan]] #work #meeting',
  },
  {
    label: 'Bug',
    text: '# Search drops accents\n\n"cafe" does not find "café". Only in long notes.\n\n- [x] Reproduce it\n- [ ] Check the index\n\nLooks like [[Search index]] #bug',
  },
  {
    label: 'To-do',
    text: '# Saturday\n\n- [ ] Groceries\n- [ ] Call the landlord\n- [ ] Fix the bike\n\n#home',
  },
] as const;

export interface SheetTask {
  text: string;
  done: boolean;
}

export interface SheetReading {
  title: string | null;
  tasks: SheetTask[];
  tags: string[];
  links: string[];
}

/** Same lines `toggleNthGfmTask` counts, so an index means the same task in both. */
const TASK = /^[ \t]*[-*]\s+\[(.)\]\s*(.*)$/;

/** What the margin shows for the text on the sheet. */
export function readSheet(text: string): SheetReading {
  const scan = scanMarkdown(text);
  const tasks: SheetTask[] = [];
  let fenced = false;
  for (const line of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const match = fenced ? null : TASK.exec(line);
    if (match) tasks.push({ done: match[1]?.toLowerCase() === 'x', text: (match[2] ?? '').trim() });
  }
  return {
    title: scan.headings[0]?.text.trim() || null,
    tasks,
    tags: scan.tags,
    links: [...new Set(scan.wikilinks.map(link => link.target))],
  };
}
