/**
 * Sign-in, over the whole Settings window.
 *
 * There is no password and no separate sign-up: one emailed link does both.
 * The link comes back to this window, which then closes the screen by itself.
 */

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Button, Input } from '../../ui/primitives';
import {
  useAuthStore,
  selectError,
  selectIsAuthenticated,
  selectIsLoading,
} from '../../stores/authStore';
import logo from '../../assets/logo.png';
import { SyncDemo } from './SyncDemo';
import styles from './MagicLinkFlow.module.css';

export interface MagicLinkFlowProps {
  onSuccess: () => void;
  onCancel: () => void;
}

const RESEND_SECONDS = 60;

export function MagicLinkFlow({ onSuccess, onCancel }: MagicLinkFlowProps) {
  const requestMagicLink = useAuthStore(state => state.requestMagicLink);
  const clearError = useAuthStore(state => state.clearError);
  const isAuthenticated = useAuthStore(selectIsAuthenticated);
  const storeLoading = useAuthStore(selectIsLoading);
  const error = useAuthStore(selectError);

  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  /** Whether the last error came from asking for a link, not from opening one. */
  const [requestFailed, setRequestFailed] = useState(false);
  const [wait, setWait] = useState(0);
  const emailRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // An error from before this screen opened is not about this attempt.
  useEffect(() => clearError(), [clearError]);

  useEffect(() => {
    if (isAuthenticated) onSuccess();
  }, [isAuthenticated, onSuccess]);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const linkFailed = sent && !sending && !requestFailed && error !== null;
  const signingIn = sent && !sending && storeLoading;

  // The form is gone once the link is sent, so move focus to what replaced it.
  useEffect(() => {
    if (sent) headingRef.current?.focus();
    else emailRef.current?.focus();
  }, [sent, linkFailed]);

  const send = useCallback(async () => {
    setSending(true);
    setRequestFailed(false);
    try {
      await requestMagicLink(email.trim());
      setSent(true);
      setWait(RESEND_SECONDS);
    } catch {
      // The store already holds a message written for people.
      setRequestFailed(true);
    } finally {
      setSending(false);
    }
  }, [email, requestMagicLink]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void send();
  };

  const startOver = () => {
    clearError();
    setRequestFailed(false);
    setSent(false);
  };

  const cancel = () => {
    clearError();
    onCancel();
  };

  const requestError =
    requestFailed && error ? (
      <p id="settings-auth-error" className={styles.error} role="alert">
        {error}
      </p>
    ) : null;

  return (
    <Dialog.Root open onOpenChange={open => !open && cancel()}>
      <Dialog.Portal>
        <Dialog.Popup className={styles.screen} data-auth-gate="magic-link" initialFocus={emailRef}>
          <div className={styles.dragStrip} />
          <div className={styles.form}>
            <img src={logo} alt="" width={40} height={40} className={styles.logo} />

            {!sent ? (
              <form onSubmit={submit} className={styles.step}>
                <Dialog.Title className={styles.title}>Sync your notes</Dialog.Title>
                <Dialog.Description className={styles.description}>
                  We’ll email you a link. If you’re new, the same link creates your account.
                </Dialog.Description>
                <label className={styles.label} htmlFor="settings-auth-email">
                  Email
                </label>
                <Input
                  ref={emailRef}
                  id="settings-auth-email"
                  className={styles.input}
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                  readOnly={sending}
                  value={email}
                  invalid={requestError !== null}
                  aria-describedby={requestError ? 'settings-auth-error' : undefined}
                  onChange={event => setEmail(event.target.value)}
                />
                {requestError}
                <Button type="submit" variant="primary" className={styles.wide} loading={sending}>
                  {sending ? 'Sending…' : 'Email me a link'}
                </Button>
              </form>
            ) : (
              <div className={styles.step}>
                <Dialog.Title ref={headingRef} tabIndex={-1} className={styles.title}>
                  {signingIn
                    ? 'Signing you in…'
                    : linkFailed
                      ? 'That link didn’t work'
                      : 'Open the link on this computer'}
                </Dialog.Title>
                <Dialog.Description className={styles.description}>
                  {linkFailed ? (
                    <>{error} Your notes are still on this computer.</>
                  ) : (
                    <>
                      We sent it to <strong>{email.trim()}</strong>. This window continues by
                      itself.
                    </>
                  )}
                </Dialog.Description>
                {requestError}
                <Button
                  variant={linkFailed ? 'primary' : 'secondary'}
                  className={styles.wide}
                  loading={sending}
                  disabled={signingIn || (wait > 0 && !linkFailed)}
                  onClick={() => void send()}
                >
                  {linkFailed
                    ? 'Send a new link'
                    : wait > 0
                      ? `Send it again in ${wait}s`
                      : 'Send it again'}
                </Button>
                <Button
                  variant="ghost"
                  className={styles.wide}
                  disabled={sending}
                  onClick={startOver}
                >
                  Use a different email
                </Button>
              </div>
            )}

            <button type="button" className={styles.leave} onClick={cancel}>
              Keep writing without an account
            </button>
          </div>

          <div className={styles.desk}>
            <SyncDemo />
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
