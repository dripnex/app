/**
 * The window before the app is ready: already in its own colors and columns, so
 * notes arrive into place. The mark and the words only show if it takes longer.
 */

import type { BootPanes } from './bootState';
import styles from './BootScreen.module.css';

export function BootScreen({ panes }: { panes: BootPanes | null }) {
  return (
    <div className={styles.screen} role="status">
      {panes && (
        <>
          <div style={{ width: panes.sidebar }} />
          <div className={styles.list} style={{ width: panes.list }} hidden={panes.list === 0} />
        </>
      )}
      <div className={panes ? styles.editor : styles.plain}>
        <svg className={styles.mark} viewBox="379 239 268 547" aria-hidden="true">
          <path d="M446 399L647 592 446 786 379 721 513 592 379 463z" />
          <path className={styles.landing} d="M446 239L647 432 580 497 379 304z" />
        </svg>
        <p className={styles.words}>Opening Dripnex…</p>
      </div>
    </div>
  );
}
