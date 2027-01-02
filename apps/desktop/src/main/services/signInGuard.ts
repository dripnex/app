/**
 * Any web page can open a `dripnex://` sign-in link, including one for somebody
 * else's account. A link only signs in by itself when it is for the address
 * this app just asked about. Otherwise the person decides, seeing the account.
 */

const REQUEST_LIFETIME_MS = 60 * 60 * 1000;

export interface SignInGuard {
  /** A link was requested here for this address. */
  requested: (email: string) => void;
  /** Whether to sign in as this address. Uses up the request. */
  allows: (email: string) => Promise<boolean>;
}

export function createSignInGuard(
  confirm: (email: string) => Promise<boolean>,
  now: () => number = Date.now
): SignInGuard {
  let request: { email: string; at: number } | null = null;
  const normalize = (email: string) => email.trim().toLowerCase();

  return {
    requested: email => {
      request = { email: normalize(email), at: now() };
    },
    allows: async email => {
      const expected =
        request !== null &&
        request.email === normalize(email) &&
        now() - request.at < REQUEST_LIFETIME_MS;
      if (expected) {
        request = null;
        return true;
      }
      return confirm(email);
    },
  };
}
