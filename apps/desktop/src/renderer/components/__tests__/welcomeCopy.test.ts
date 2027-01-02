import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toggleNthGfmTask } from '@dripnex/markdown';
import { describe, expect, it } from 'vitest';
import {
  readSheet,
  WELCOME_CREATE,
  WELCOME_HEADLINE,
  WELCOME_LEDE,
  WELCOME_SKIP,
  WELCOME_STARTERS,
  WELCOME_STORAGE,
  welcomeHint,
} from '../welcomeCopy';

const here = dirname(fileURLToPath(import.meta.url));
const welcomeSrc = readFileSync(join(here, '../Welcome.tsx'), 'utf8');
const welcomeCss = readFileSync(join(here, '../Welcome.module.css'), 'utf8');

/** Split so a repo grep of the dead slogans stays clean. */
const KILLED = [
  ['Standard', '.md under the hood'].join(' '),
  ['No account to', 'open a file'].join(' '),
  ['Your notes remain', 'files'].join(' '),
  ['Markdown', '-first, ', 'offline', '-forever'].join(''),
  ['careful', 'software'].join(' '),
  ['ship', 'less'].join(' '),
  ['Your Markdown.', 'Your Machine'].join(' '),
];

describe('welcome copy', () => {
  const blob = [WELCOME_HEADLINE, WELCOME_LEDE, WELCOME_STORAGE, welcomeHint()].join('\n');

  it('states the hackable AI note taker identity', () => {
    expect(WELCOME_HEADLINE).toBe('The hackable AI note taker');
    expect(WELCOME_LEDE.toLowerCase()).toContain('messy input');
    expect(blob).toMatch(/SQLite/);
    expect(blob).toMatch(/without an account/);
  });

  it('does not use killed files-first manifesto lines', () => {
    for (const line of KILLED) {
      expect(blob.includes(line), line).toBe(false);
    }
  });

  it('keeps the CTA dry and uses a real accelerator', () => {
    expect(WELCOME_CREATE.toLowerCase()).not.toMatch(/first/);
    expect(WELCOME_SKIP).toBe('Skip');
    expect(welcomeHint()).toMatch(/⌘P|Ctrl\+P/);
    expect(welcomeHint().toLowerCase()).not.toContain('pro tip');
  });

  it('plays GSAP welcome-in instead of a 400ms CSS stagger', () => {
    expect(welcomeSrc).toContain("playMotion('welcome-in'");
    expect(welcomeCss).not.toMatch(/@keyframes/);
  });
});

describe('readSheet', () => {
  it('reads the title, tasks, tags and links', () => {
    expect(readSheet('# Plan\n\n- [x] one\n- [ ] two\n\n#work [[Other]] [[Other]]')).toEqual({
      title: 'Plan',
      tasks: [
        { text: 'one', done: true },
        { text: 'two', done: false },
      ],
      tags: ['work'],
      links: ['Other'],
    });
  });

  it('finds nothing in plain words or in code', () => {
    const nothing = { title: null, tasks: [], tags: [], links: [] };
    expect(readSheet('just words')).toEqual(nothing);
    expect(readSheet('```\n- [ ] not a task\n```').tasks).toEqual([]);
  });

  it('numbers tasks the way the toggle does', () => {
    const text = '```\n- [ ] code\n```\n- [ ] one\n* [ ] two';
    const toggled = toggleNthGfmTask(text, 1) ?? '';
    expect(readSheet(toggled).tasks.map(t => t.done)).toEqual([false, true]);
  });

  it('has starters that fill every row between them', () => {
    const all = WELCOME_STARTERS.map(s => readSheet(s.text));
    expect(all.every(r => r.title && r.tasks.length && r.tags.length)).toBe(true);
    expect(all.some(r => r.links.length)).toBe(true);
  });
});
