import { useEffect } from 'react';
import { applySignedIn, applySignedOut, useAuthStore, type User } from '../stores/authStore';
import { toast } from '../ui/primitives';

function authVerifyToken(value: unknown): string | null {
  if (typeof value === 'string' && value.length > 0) return value;
  if (!value || typeof value !== 'object') return null;
  const rec = value as { kind?: unknown; token?: unknown };
  if (rec.kind === 'auth-verify' && typeof rec.token === 'string' && rec.token.length > 0) {
    return rec.token;
  }
  return null;
}

function signedInUser(value: unknown): User | null {
  if (!value || typeof value !== 'object') return null;
  const { id, email } = value as { id?: unknown; email?: unknown };
  return typeof id === 'string' && typeof email === 'string' ? { id, email } : null;
}

async function consumeToken(token: string, announce: boolean): Promise<void> {
  const auth = useAuthStore.getState();
  try {
    await auth.verifyToken(token);
    const email = useAuthStore.getState().user?.email;
    if (announce && email) toast.success(`Signed in as ${email}`);
  } catch (error) {
    console.error('Deep link auth verification failed:', error);
    if (announce) toast.error(useAuthStore.getState().error ?? 'Could not sign in');
  }
}

/**
 * Settings is a separate renderer from the main window, so each hears when the
 * other signs in or out. Both can consume a magic link: the main process sends
 * it to one of them. `announce` shows the result as a toast, for a window
 * without a sign-in screen of its own.
 */
export function useAuthSessionEvents(options?: {
  consumeMagicLink?: boolean;
  announce?: boolean;
}): void {
  const consumeMagicLink = options?.consumeMagicLink === true;
  const announce = options?.announce === true;

  useEffect(() => {
    const ipc = window.dripnex?.ipc;
    if (!ipc?.on) return;

    const offSignedOut = ipc.on('auth:signed-out', () => {
      applySignedOut();
    });
    const offSignedIn = ipc.on('auth:signed-in', (...args: unknown[]) => {
      const user = signedInUser(args[0]);
      if (user) applySignedIn(user);
    });

    if (!consumeMagicLink) {
      return () => {
        offSignedOut();
        offSignedIn();
      };
    }

    const offVerify = ipc.on('auth:verify-token', (...args: unknown[]) => {
      const token = authVerifyToken(args[0]);
      if (token) void consumeToken(token, announce);
    });

    const onLocal = (event: Event) => {
      const token = authVerifyToken((event as CustomEvent).detail);
      if (token) void consumeToken(token, announce);
    };
    window.addEventListener('dripnex:open', onLocal);
    window.dripnex.windows?.readyForLinks();

    return () => {
      offSignedOut();
      offSignedIn();
      offVerify();
      window.removeEventListener('dripnex:open', onLocal);
    };
  }, [consumeMagicLink, announce]);
}
