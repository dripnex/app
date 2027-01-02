/**
 * What signing in does, shown with the person's own words: the note is
 * readable on their computers and not on the server in between.
 */

import { useState } from 'react';
import { scramble } from './scramble';
import styles from './SyncDemo.module.css';

const SAMPLE = 'Letter to Ana\nThe fix is ready. It goes out on Monday.';

export function SyncDemo() {
  const [text, setText] = useState(SAMPLE);

  return (
    <section className={styles.demo} aria-label="How sync treats a note">
      <label className={styles.label} htmlFor="sync-demo-note">
        This computer
      </label>
      <textarea
        id="sync-demo-note"
        className={styles.sheet}
        value={text}
        maxLength={160}
        rows={4}
        spellCheck={false}
        onChange={event => setText(event.target.value)}
      />

      <p className={styles.label}>What our server keeps</p>
      <p className={styles.server} aria-hidden="true">
        {scramble(text)}
      </p>
      <p className="visually-hidden">Encrypted text that only your computers can read.</p>

      <p className={styles.label}>Your other computer</p>
      <p className={styles.sheet} data-copy>
        {text}
      </p>

      <p className={styles.hint}>
        Change the first note. This is only an example, so nothing you type here is saved or sent.
      </p>
    </section>
  );
}
