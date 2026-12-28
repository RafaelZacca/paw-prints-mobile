import { Injectable } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

/** Storage key of the pending sign-in, kept apart from `access_token`. */
export const SIGN_IN_NONCE_KEY = 'sign_in_nonce';

/**
 * How long a started sign-in can be answered. Equals the lifetime of the
 * API's sign-in state: after it the API refuses the callback anyway.
 */
export const SIGN_IN_NONCE_TTL_MS = 10 * 60 * 1000;

/** What is stored under SIGN_IN_NONCE_KEY while a sign-in is pending. */
interface PendingSignIn {
  nonce: string;
  createdAt: number;
}

/**
 * A new random sign-in nonce: 32 bytes from the platform's secure random
 * source, as base64url without padding (43 characters, within the API's
 * `^[A-Za-z0-9_-]{22,128}$`). It throws when no secure source is available
 * rather than fall back to a predictable one.
 */
export function createSignInNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** Reads a stored pending sign-in, or null when it is missing or unreadable. */
function readPendingSignIn(value: string | null): PendingSignIn | null {
  if (!value) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(value);
    if (typeof parsed !== 'object' || parsed === null) {
      return null;
    }

    const { nonce, createdAt } = parsed as { nonce?: unknown; createdAt?: unknown };
    if (typeof nonce !== 'string' || !nonce || typeof createdAt !== 'number') {
      return null;
    }
    return { nonce, createdAt };
  } catch {
    return null;
  }
}

/** True while a pending sign-in is younger than its lifetime and not dated in the future. */
function isFresh({ createdAt }: PendingSignIn, now: number): boolean {
  const age = now - createdAt;
  return age >= 0 && age < SIGN_IN_NONCE_TTL_MS;
}

/**
 * Keeps the nonce of the sign-in the user started, so the app only accepts a
 * sign-in callback that answers it: once, and within SIGN_IN_NONCE_TTL_MS.
 *
 * It lives in Preferences (localStorage on web), so it survives the web
 * redirect to Google and back, and an app restart on native. Operations run
 * one at a time, so two copies of the same callback can't both use it.
 */
@Injectable({
  providedIn: 'root',
})
export class SignInNonceService {
  private queue: Promise<unknown> = Promise.resolve();

  /** Creates and stores a new pending nonce, replacing any earlier one, and returns it. */
  start(): Promise<string> {
    return this.enqueue(async () => {
      const nonce = createSignInNonce();
      const pending: PendingSignIn = { nonce, createdAt: Date.now() };
      await Preferences.set({ key: SIGN_IN_NONCE_KEY, value: JSON.stringify(pending) });
      return nonce;
    });
  }

  /**
   * True only when `nonce` is exactly the pending one and the sign-in is
   * still fresh; the pending nonce is then removed, so it is used once.
   * A different value leaves the pending nonce in place, so an unrelated
   * link can't cancel the user's sign-in. An expired, future-dated or
   * unreadable entry is removed.
   */
  consume(nonce: string): Promise<boolean> {
    return this.enqueue(async () => {
      const pending = await this.read();
      if (!pending) {
        return false;
      }

      if (!isFresh(pending, Date.now())) {
        await this.clear();
        return false;
      }

      if (pending.nonce !== nonce) {
        return false;
      }

      await this.clear();
      return true;
    });
  }

  /** Removes a pending nonce that has expired or can't be read; keeps a fresh one. */
  discardExpired(): Promise<void> {
    return this.enqueue(async () => {
      const { value } = await Preferences.get({ key: SIGN_IN_NONCE_KEY });
      if (value === null) {
        return;
      }

      const pending = readPendingSignIn(value);
      if (!pending || !isFresh(pending, Date.now())) {
        await this.clear();
      }
    });
  }

  /** The pending sign-in; an unreadable entry is removed and gives null. */
  private async read(): Promise<PendingSignIn | null> {
    const { value } = await Preferences.get({ key: SIGN_IN_NONCE_KEY });
    const pending = readPendingSignIn(value);
    if (!pending && value !== null) {
      await this.clear();
    }
    return pending;
  }

  private async clear(): Promise<void> {
    await Preferences.remove({ key: SIGN_IN_NONCE_KEY });
  }

  /** Runs `task` after every earlier operation has finished, whatever their outcome. */
  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task, task);
    this.queue = result.catch(() => undefined);
    return result;
  }
}
