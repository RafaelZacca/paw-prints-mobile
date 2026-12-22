import { Injectable } from '@angular/core';
import { environment } from '@environments/environment';
import { Browser } from '@capacitor/browser';
import { App } from '@capacitor/app';
import { Preferences } from '@capacitor/preferences';
import { Capacitor, PluginListenerHandle } from '@capacitor/core';

/**
 * `pawprints://callback`, with an optional trailing slash, query and
 * fragment, and nothing else. The scheme and host are matched
 * case-insensitively, as URL schemes and hosts are. Group 1 is the query.
 */
const SIGN_IN_CALLBACK = /^pawprints:\/\/callback\/?(?:\?([^#]*))?(?:#.*)?$/i;

/**
 * Parses a sign-in callback link, `pawprints://callback?token=…`, and
 * returns its token (null when missing or empty), or null when the link
 * isn't the callback. Look-alikes such as `pawprints://callbackevil`,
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
export function parseSignInCallback(url: string): { token: string | null } | null {
  const match = typeof url === 'string' ? SIGN_IN_CALLBACK.exec(url) : null;
  if (!match) {
    return null;
  }

  const token = new URLSearchParams(match[1] ?? '').get('token');
  return { token: token || null };
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  /** Capacitor plugin proxies, held as fields so specs can substitute them. */
  readonly app: Pick<typeof App, 'addListener'> = App;
  readonly browser: Pick<typeof Browser, 'close'> = Browser;

  private deepLinkListener?: Promise<PluginListenerHandle>;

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
    const { token } = callback;

    if (token) {
      await Preferences.set({ key: 'access_token', value: token });
    }

    // Close the sign-in browser. There is none when the link was opened from
    // elsewhere, and that's fine.
    await this.browser.close().catch(() => undefined);

    if (token) {
      this.redirectTo('/tabs/home');
    }
  }

  /**
   * Full page load so every page and service starts over with the new
   * session. The path is absolute, so it works from any route.
   */
  redirectTo(path: string): void {
    window.location.assign(path);
  }

  async loginWithGoogle() {
    try {
      let loginUrl = `${environment.apiUrl}/auth/google`;

      if (Capacitor.isNativePlatform()) {
        loginUrl += '?state=mobile';
        await Browser.open({ url: loginUrl });
      } else {
        loginUrl += '?state=web';
        window.location.href = loginUrl;
      }
    } catch (error) {
      console.error('Google login error:', error);
    }
  }
}
