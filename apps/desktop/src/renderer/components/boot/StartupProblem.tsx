/** Shown in its own window when the app could not start. */

import { useEffect, useState } from 'react';
import type { StartupProblemInfo } from '../../../shared/startupProblem';
import { Button } from '../../ui/primitives';
import { startupCopy } from './startupCopy';
import styles from './StartupProblem.module.css';

export function StartupProblem() {
  const [problem, setProblem] = useState<StartupProblemInfo | null>(null);

  useEffect(() => {
    void window.dripnex.startup.problem().then(setProblem);
  }, []);

  if (!problem) return null;
  const { title, body } = startupCopy(problem);

  return (
    <main className={styles.screen}>
      <div className={styles.sheet}>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.body}>{body}</p>
        {problem.libraryPath && <p className={styles.path}>{problem.libraryPath}</p>}
        <div className={styles.actions}>
          <Button variant="primary" autoFocus onClick={() => void window.dripnex.startup.retry()}>
            Try again
          </Button>
          {problem.libraryPath && (
            <Button onClick={() => void window.dripnex.startup.showLibrary()}>
              {problem.libraryExists ? 'Show the file' : 'Show the folder'}
            </Button>
          )}
          <Button variant="ghost" onClick={() => void window.dripnex.startup.quit()}>
            Quit
          </Button>
        </div>
        <h2 className={styles.label}>What the system said</h2>
        <pre className={styles.detail}>{problem.detail}</pre>
      </div>
    </main>
  );
}
