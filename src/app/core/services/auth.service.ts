import { Injectable, inject } from '@angular/core';
import { HttpContext, HttpContextToken, HttpErrorResponse } from '@angular/common/http';
import { NavController, ToastController } from '@ionic/angular/standalone';
import { Browser } from '@capacitor/browser';
import { App } from '@capacitor/app';
import { Preferences } from '@capacitor/preferences';
import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import { TranslateService } from '@ngx-translate/core';
import { firstValueFrom, timeout } from 'rxjs';
import { LoaderService } from './loader.service';
import { RuntimeConfigService } from './runtime-config.service';
import { SignInNonceService } from './sign-in-nonce.service';
import { UserService } from './user.service';

/** How long the start-up session check waits for the API before giving up. */
export const SESSION_CHECK_TIMEOUT_MS = 10_000;

/**
 * Marks the start-up session check's request. restoreSession() handles that
 * request's 401 itself, silently, so the auth interceptor must not also end
 * the session for it.
 */
export const SESSION_CHECK = new HttpContextToken<boolean>(() => false);

/** Shown on the login screen when the API ends a session while the app is in use. */
export const SESSION_ENDED_MESSAGE_KEY = 'auth.sessionEnded';

/**
 * Shown when a sign-in callback doesn't answer the sign-in the user started.
 * Neutral on purpose: the same message covers a forged link and a sign-in
 * that simply took too long.
 */
export const SIGN_IN_REJECTED_MESSAGE_KEY = 'auth.signInRejected';

/** What a sign-in callback carries back from the API. */
export interface SignInCallback {
  token: string | null;
  nonce: string | null;
}

/**
 * `pawprints://callback`, with an optional trailing slash, query and
 * fragment, and nothing else. The scheme and host are matched
 * case-insensitively, as URL schemes and hosts are. Group 1 is the query.
 */
const SIGN_IN_CALLBACK = /^pawprints:\/\/callback\/?(?:\?([^#]*))?(?:#.*)?$/i;

/**
 * Reads a sign-in callback's query. `token` is its first value, null when
 * missing or empty. `nonce` is its value only when the query has exactly one
 * non-empty `nonce`; a missing, empty or repeated nonce gives null. Takes
 * URLSearchParams as well as Angular's ParamMap.
 */
export function readSignInCallback(query: {
  get(name: string): string | null;
  getAll(name: string): string[];
}): SignInCallback {
  const nonces = query.getAll('nonce');
  return {
    token: query.get('token') || null,
    nonce: nonces.length === 1 && nonces[0] ? nonces[0] : null,
  };
}

/**
 * Parses a sign-in callback link, `pawprints://callback?token=…&nonce=…`,
 * and returns its token and nonce as readSignInCallback reads them, or null
 * when the link isn't the callback. Look-alikes such as `pawprints://callbackevil`,
 * `pawprints://callback/extra` or `pawprints:///callback` aren't callbacks.
 *
 * It matches the raw string instead of using `new URL()`: how URL parses the
 * host of a custom (non-special) scheme depends on the engine. Chromium only
 * reports `callback` as the host from version 130; older Android System
 * WebViews give an empty host and the path `//callback`, and Android 6/7
 * devices (minSdk 23) can't update past them. The query is decoded with
 * URLSearchParams, which behaves the same on every supported engine.
 * Nothing here throws.
 */
export function parseSignInCallback(url: string): SignInCallback | null {
  const match = typeof url === 'string' ? SIGN_IN_CALLBACK.exec(url) : null;
  if (!match) {
    return null;
  }

  return readSignInCallback(new URLSearchParams(match[1] ?? ''));
}

/**
 * Tells whether a stored token is still worth sending to the API: it must be
 * a JWT (three dot-separated parts) whose payload is base64url-encoded JSON,
 * and its `exp`, when present, must be in the future. A token without `exp`
 * is left for the API to judge. The signature isn't checked here; only the
 * API can do that. Nothing here throws.
 */
export function isTokenUsable(token: string, now: number = Date.now()): boolean {
  const parts = typeof token === 'string' ? token.split('.') : [];
  if (parts.length !== 3 || !parts[1]) {
    return false;
  }

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const payload: unknown = JSON.parse(atob(padded));
    if (typeof payload !== 'object' || payload === null) {
      return false;
    }

    const { exp } = payload as { exp?: unknown };
    return typeof exp !== 'number' || exp * 1000 > now;
  } catch {
    return false;
  }
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  /** Capacitor plugin proxies, held as fields so specs can substitute them. */
  readonly app: Pick<typeof App, 'addListener'> = App;
  readonly browser: Pick<typeof Browser, 'open' | 'close'> = Browser;
  readonly capacitor: Pick<typeof Capacitor, 'isNativePlatform'> = Capacitor;
  /** The page's location, held as a field so specs can substitute it. */
  readonly pageLocation: Pick<Location, 'replace' | 'assign'> = window.location;

  private userService = inject(UserService);
  private navCtrl = inject(NavController);
  private toastController = inject(ToastController);
  private loaderService = inject(LoaderService);
  private signInNonce = inject(SignInNonceService);
  private runtimeConfig = inject(RuntimeConfigService);
  private translate = inject(TranslateService);
  private deepLinkListener?: Promise<PluginListenerHandle>;
  /** The last token endSession() was asked to end, so it ends each session once. */
  private endedSessionToken: string | null = null;
  /** The sign-out under way, if any, so calls made meanwhile share it. */
  private signOutInProgress: Promise<void> | null = null;

  /**
   * Tells, without asking the API, whether the stored session is worth
   * opening a signed-in screen for.
   *
   * - No token: false.
   * - Token that isn't a JWT or has expired: removed, false.
   * - Otherwise true. The API still has the last word: a 401 to any later
   *   request ends the session.
   */
  async hasUsableSession(): Promise<boolean> {
    const { value: token } = await Preferences.get({ key: 'access_token' });
    if (!token) {
      return false;
    }

    if (!isTokenUsable(token)) {
      // Never log the token itself.
      console.warn('Discarding a stored session that is expired or malformed');
      await this.clearSession();
      return false;
    }

    return true;
  }

  /**
   * Decides at start-up whether the stored session can open the app.
   *
   * - No usable token (see hasUsableSession): false, without a request.
   * - Otherwise `GET /users/me` decides: 200 gives true; 401 removes the
   *   token and gives false. Any other failure (offline, server down, 5xx,
   *   no answer within SESSION_CHECK_TIMEOUT_MS) doesn't prove the session
   *   is bad, so the token is kept and the result is true.
   */
  async restoreSession(): Promise<boolean> {
    if (!(await this.hasUsableSession())) {
      return false;
    }

    try {
      const context = new HttpContext().set(SESSION_CHECK, true);
      await firstValueFrom(
        this.userService.getProfile(context).pipe(timeout(SESSION_CHECK_TIMEOUT_MS)),
      );
      return true;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        console.warn('Discarding a stored session the API rejected');
        await this.clearSession();
        return false;
      }

      console.warn('Could not verify the stored session; keeping it');
      return true;
    }
  }

  /**
   * Ends the session the API rejected while the app is in use: removes the
   * token, opens login as the only page (in place of the current history
   * entry), hides the loader and says that the session has ended.
   *
   * Several requests can be rejected at once, so it acts once per token and
   * only while that token is still the stored one: a late 401 for a session
   * that already ended, or for a token replaced by a new sign-in, does nothing.
   * It also does nothing while a sign-out (see signOut) is under way.
   */
  async endSession(rejectedToken: string): Promise<void> {
    // A deliberate sign-out is not an ended session: its late 401s stay silent.
    if (this.signOutInProgress) {
      return;
    }
    // Set before the first await, so calls made at the same time see it.
    if (this.endedSessionToken === rejectedToken) {
      return;
    }
    this.endedSessionToken = rejectedToken;

    try {
      const { value: storedToken } = await Preferences.get({ key: 'access_token' });
      if (storedToken !== rejectedToken) {
        return;
      }
      await this.clearSession();
    } catch (error) {
      console.error('Error removing the rejected session', error);
      // The token may still be stored: let the next 401 try again.
      this.endedSessionToken = null;
      return;
    }

    // Never log the token itself.
    console.warn('Ending the session: the API rejected the stored token');

    try {
      await this.navCtrl.navigateRoot('/login', { replaceUrl: true });
    } catch (error) {
      console.error('Error opening the login screen after the session ended', error);
    }

    this.loaderService.hide();
    void this.presentToast(SESSION_ENDED_MESSAGE_KEY);
  }

  /**
   * Signs out on purpose: removes the token and opens login as the only page
   * (in place of the current history entry), without a message. Calls made
   * while one runs share it, so a double tap signs out once. Requests still in
   * flight with the old token stay silent if they come back 401 (see
   * endSession). If the token can't be removed, the user stays signed in on
   * the same screen.
   */
  signOut(): Promise<void> {
    this.signOutInProgress ??= this.endSessionOnPurpose().finally(() => {
      this.signOutInProgress = null;
    });
    return this.signOutInProgress;
  }

  private async endSessionOnPurpose(): Promise<void> {
    try {
      await this.clearSession();
    } catch (error) {
      console.error('Error removing the session on sign-out', error);
      return;
    }

    try {
      await this.navCtrl.navigateRoot('/login', { replaceUrl: true });
    } catch (error) {
      console.error('Error opening the login screen after signing out', error);
    }

    this.loaderService.hide();
  }

  /**
   * Signs in with a callback's token, but only when the callback answers the
   * sign-in the user started: it must carry a token and the pending nonce,
   * within its lifetime (see SignInNonceService). Resolves true once the
   * token is stored.
   *
   * Anything else is rejected: nothing is stored, the current session (if
   * any) stays as it is, and a short message says that sign-in failed.
   * A callback without a token doesn't use up the pending nonce.
   */
  async acceptSignIn({ token, nonce }: SignInCallback): Promise<boolean> {
    if (!token || !nonce) {
      return this.rejectSignIn();
    }

    try {
      if (!(await this.signInNonce.consume(nonce))) {
        return this.rejectSignIn();
      }
      await Preferences.set({ key: 'access_token', value: token });
      return true;
    } catch {
      return this.rejectSignIn();
    }
  }

  private rejectSignIn(): false {
    // Never log the URL, the token or the nonce.
    console.warn('Rejecting a sign-in callback that does not answer the pending sign-in');
    void this.presentToast(SIGN_IN_REJECTED_MESSAGE_KEY);
    return false;
  }

  /**
   * Shows a short message, in the app language, at the bottom of the screen. Never throws.
   * Waits for the language file: a sign-in link that opens the app can be handled while it is
   * still loading.
   */
  private async presentToast(messageKey: string): Promise<void> {
    try {
      const toast = await this.toastController.create({
        message: await this.translate.getAsync(messageKey),
        duration: 3000,
        position: 'bottom',
        color: 'medium',
      });
      await toast.present();
    } catch (error) {
      console.error('Error showing a toast', error);
    }
  }

  private async clearSession(): Promise<void> {
    await Preferences.remove({ key: 'access_token' });
  }

  /**
   * Starts handling sign-in deep links for the lifetime of the app. Called
   * once at startup (see app.config.ts), so every `pawprints://callback` link is
   * handled whatever page is showing, not only while the login page exists.
   * Repeated calls keep the single listener.
   */
  listenForDeepLink(): Promise<PluginListenerHandle> {
    this.deepLinkListener ??= this.app.addListener('appUrlOpen', (event) =>
      this.handleDeepLink(event.url),
    );
    return this.deepLinkListener;
  }

  async handleDeepLink(url: string): Promise<void> {
    const callback = parseSignInCallback(url);
    if (!callback) {
      // Never log the URL itself: it may carry a token.
      console.warn('Ignoring a deep link that is not the sign-in callback');
      return;
    }

    console.log('Sign-in deep link received');

    // Close the sign-in browser, whether the callback is accepted or not, so
    // it doesn't cover the result. There is none when the link was opened
    // from elsewhere, and that's fine.
    await this.browser.close().catch(() => undefined);

    if (await this.acceptSignIn(callback)) {
      this.redirectTo('/tabs/home');
    }
  }

  /**
   * Full page load so every page and service starts over with the new
   * session. The path is absolute, so it works from any route. The load
   * replaces the current history entry (the login page) instead of adding
   * one, so back from the new page never returns to it.
   */
  redirectTo(path: string): void {
    this.pageLocation.replace(path);
  }

  /**
   * Starts Google sign-in through the API. A fresh nonce is stored before
   * the app leaves for the sign-in page and sent along; the API returns it
   * with the callback, which is only accepted when it matches.
   */
  async loginWithGoogle() {
    try {
      const nonce = await this.signInNonce.start();
      const loginUrl = `${this.runtimeConfig.apiUrl}/auth/google`;

      if (this.capacitor.isNativePlatform()) {
        await this.browser.open({ url: `${loginUrl}?state=mobile&nonce=${nonce}` });
      } else {
        this.pageLocation.assign(`${loginUrl}?state=web&nonce=${nonce}`);
      }
    } catch (error) {
      console.error('Google login error:', error);
    }
  }
}
