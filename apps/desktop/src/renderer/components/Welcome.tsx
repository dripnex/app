/**
 * Welcome — first launch.
 *
 * The first screen is already a sheet of paper. As you write, the margin shows
 * the title, tasks, tags and links Dripnex reads from your words. What you
 * wrote becomes your first note, whichever way you leave.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toggleNthGfmTask } from '@dripnex/markdown';
import { Button, toast } from '../ui/primitives';
import { playMotion } from '../motion/gsapRuntime';
import logo from '../assets/logo.png';
import { modAccel } from '../utils/modAccel';
import { WelcomeSheet, type WelcomeSheetHandle } from './WelcomeSheet';
import styles from './Welcome.module.css';
import {
  readSheet,
  WELCOME_CREATE,
  WELCOME_HEADLINE,
  WELCOME_LEDE,
  WELCOME_PLACEHOLDER,
  WELCOME_SKIP,
  WELCOME_STARTERS,
  WELCOME_STORAGE,
  welcomeHint,
} from './welcomeCopy';

interface WelcomeProps {
  /** Leave the welcome. `content` becomes the first note; null creates nothing. */
  onComplete: (content: string | null) => void;
}

export function Welcome({ onComplete }: WelcomeProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<WelcomeSheetHandle>(null);
  const [text, setText] = useState('');
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const reading = useMemo(() => readSheet(text), [text]);
  const written = text.trim() !== '';

  useLayoutEffect(() => {
    playMotion('welcome-in', panelRef.current);
  }, []);

  const create = useCallback(
    () => onComplete(text.trim() ? text : '# Untitled\n\n'),
    [onComplete, text]
  );
  const leave = useCallback(() => onComplete(text.trim() ? text : null), [onComplete, text]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leave();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [leave]);

  const openSettings = (section: string) => {
    leave();
    void window.dripnex.windows.openSettings(section);
  };

  const importFolder = async () => {
    setImporting(true);
    setImportMessage(null);
    try {
      const result = await window.dripnex.data.import();
      if (result.success && result.noteCount) {
        await queryClient.invalidateQueries();
        toast.success(`Imported ${result.noteCount} ${result.noteCount === 1 ? 'note' : 'notes'}`);
        leave();
      } else if (result.success) {
        setImportMessage('No Markdown notes in that folder. Pick another one.');
      } else if (result.error !== 'Import cancelled') {
        setImportMessage(`Could not import: ${result.error}`);
      }
    } catch {
      setImportMessage('Could not read that folder. Check its permissions and try again.');
    } finally {
      setImporting(false);
    }
  };

  const toggleTask = (index: number) => {
    const next = toggleNthGfmTask(text, index);
    if (next !== null) sheetRef.current?.set(next);
  };

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-heading"
    >
      <div className={styles.dragStrip} />
      <div ref={panelRef} className={styles.container}>
        <header className={styles.intro}>
          <img src={logo} alt="" className={styles.logo} width={40} height={40} />
          <div>
            <h1 id="welcome-heading" className={styles.headline}>
              {WELCOME_HEADLINE}
            </h1>
            <p className={styles.lede}>{WELCOME_LEDE}</p>
          </div>
        </header>

        <div className={styles.desk}>
          <div className={styles.sheet}>
            <WelcomeSheet
              ref={sheetRef}
              label="Your first note"
              placeholderText={WELCOME_PLACEHOLDER}
              onChange={setText}
              onSubmit={create}
            />
          </div>

          <aside className={styles.margin} aria-label="What Dripnex reads in your note">
            <MarginRow
              label="Title"
              hint="Add a title"
              mark="#"
              filled={reading.title !== null}
              onHint={() => sheetRef.current?.insert('# ', true)}
            >
              <span className={styles.title}>{reading.title}</span>
            </MarginRow>

            <MarginRow
              label={
                reading.tasks.length > 0
                  ? `Tasks, ${reading.tasks.filter(t => t.done).length} of ${reading.tasks.length} done`
                  : 'Tasks'
              }
              hint="Add a task"
              mark="- [ ]"
              filled={reading.tasks.length > 0}
              onHint={() => sheetRef.current?.insert('- [ ] ', true)}
            >
              <ul className={styles.tasks}>
                {reading.tasks.map((task, index) => (
                  <li key={index}>
                    <label className={styles.task} data-done={task.done || undefined}>
                      <input
                        type="checkbox"
                        checked={task.done}
                        onChange={() => toggleTask(index)}
                      />
                      <span>{task.text || 'Untitled task'}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </MarginRow>

            <MarginRow
              label="Tags"
              hint="Add a tag"
              mark="#tag"
              filled={reading.tags.length > 0}
              onHint={() => sheetRef.current?.insert('#', false)}
            >
              <span className={styles.chips}>
                {reading.tags.map(tag => (
                  <span key={tag} className={styles.chip}>
                    {tag}
                  </span>
                ))}
              </span>
            </MarginRow>

            <MarginRow
              label="Links to"
              hint="Link another note"
              mark="[[note]]"
              filled={reading.links.length > 0}
              onHint={() => sheetRef.current?.insert('[[', false)}
            >
              <span className={styles.chips}>
                {reading.links.map(link => (
                  <span key={link} className={styles.link}>
                    {link}
                  </span>
                ))}
              </span>
            </MarginRow>
          </aside>
        </div>

        <div className={styles.actions}>
          <Button variant="primary" onClick={create}>
            {WELCOME_CREATE}
          </Button>
          <kbd className={styles.kbd}>{modAccel('Enter')}</kbd>
          {!written && (
            <Button variant="ghost" onClick={leave}>
              {WELCOME_SKIP}
            </Button>
          )}
          <div className={styles.starters} role="group" aria-label="Try an example">
            <span>Try an example:</span>
            {WELCOME_STARTERS.map(starter => (
              <button
                key={starter.label}
                type="button"
                className={styles.starter}
                disabled={written && !WELCOME_STARTERS.some(s => s.text.startsWith(text))}
                onClick={() => sheetRef.current?.write(starter.text)}
              >
                {starter.label}
              </button>
            ))}
          </div>
        </div>

        <nav className={styles.paths} aria-label="Other ways to start">
          <button type="button" disabled={importing} onClick={() => void importFolder()}>
            <strong>{importing ? 'Importing…' : 'Bring notes you have'}</strong>
            <span>A Markdown folder or an Obsidian vault</span>
          </button>
          <button type="button" onClick={() => openSettings('integrations')}>
            <strong>Connect an agent</strong>
            <span>Claude Code, Codex and other MCP apps</span>
          </button>
          <button type="button" onClick={() => openSettings('account')}>
            <strong>Sync another computer</strong>
            <span>The only part that needs an account</span>
          </button>
        </nav>
        {importMessage && (
          <p className={styles.importMessage} role="alert">
            {importMessage}
          </p>
        )}

        <p className={styles.footnote}>
          {WELCOME_STORAGE} {welcomeHint()}
        </p>
      </div>
    </div>
  );
}

interface MarginRowProps {
  label: string;
  hint: string;
  mark: string;
  filled: boolean;
  onHint: () => void;
  children: React.ReactNode;
}

/** One thing Dripnex reads: a button that writes the mark, then what it found. */
function MarginRow({ label, hint, mark, filled, onHint, children }: MarginRowProps) {
  if (!filled) {
    return (
      <button type="button" className={styles.hintRow} onClick={onHint}>
        <span>{hint}</span>
        <code>{mark}</code>
      </button>
    );
  }
  return (
    <section className={styles.foundRow}>
      <h2>{label}</h2>
      {children}
    </section>
  );
}
