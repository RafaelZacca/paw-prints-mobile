import { TestBed, fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Preferences } from '@capacitor/preferences';
import { NavController, ToastController } from '@ionic/angular/standalone';
import { environment } from '@environments/environment';

import {
  AuthService,
  SESSION_CHECK,
  SESSION_CHECK_TIMEOUT_MS,
  SESSION_ENDED_MESSAGE_KEY,
  SIGN_IN_REJECTED_MESSAGE_KEY,
  isTokenUsable,
  parseSignInCallback,
  readSignInCallback,
} from './auth.service';
import { LoaderService } from './loader.service';
import { RuntimeConfigService } from './runtime-config.service';
import {
  SIGN_IN_NONCE_KEY,
  SIGN_IN_NONCE_TTL_MS,
  SignInNonceService,
  createSignInNonce,
} from './sign-in-nonce.service';
import { expiredJwt, jwtWith, usableJwt } from '../testing/jwt';
import { TRANSLATION_FILES, provideTestTranslations } from '../testing/translate';
import { TRANSLATIONS_PATH } from './translation-loader';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';
import { AppLanguage } from '@shared/utils/app-language.utils';

const nowInSeconds = () => Math.floor(Date.now() / 1000);

/** The toasts as Spanish users read them. */
const SESSION_ENDED_MESSAGE = 'Tu sesión terminó. Inicia sesión de nuevo.';
const SIGN_IN_REJECTED_MESSAGE = 'No pudimos iniciar tu sesión. Inténtalo de nuevo.';

/** Ionic controllers the service uses to end a session, as spies, and the app's text. */
const ionicSpies = (lang: AppLanguage = 'es') => {
  const toast = jasmine.createSpyObj<HTMLIonToastElement>('toast', ['present']);
  toast.present.and.resolveTo();
  const navCtrl = jasmine.createSpyObj<NavController>('NavController', ['navigateRoot']);
  navCtrl.navigateRoot.and.resolveTo(true);
  const toastController = jasmine.createSpyObj<ToastController>('ToastController', ['create']);
  toastController.create.and.resolveTo(toast);
  return {
    toast,
    navCtrl,
    toastController,
    providers: [
      { provide: NavController, useValue: navCtrl },
      { provide: ToastController, useValue: toastController },
      ...provideTestTranslations(lang),
    ],
  };
};

describe('AuthService', () => {
  let service: AuthService;
  let spies: ReturnType<typeof ionicSpies>;
  let redirectTo: jasmine.Spy;
  let closeBrowser: jasmine.Spy;

  const storedToken = async () => (await Preferences.get({ key: 'access_token' })).value;
  const pendingEntry = async () => (await Preferences.get({ key: SIGN_IN_NONCE_KEY })).value;
  const startSignIn = () => TestBed.inject(SignInNonceService).start();
  const callbackLink = (token: string, nonce: string) =>
    `pawprints://callback?token=${token}&nonce=${nonce}`;

  /** A fresh service, also used to simulate an app restart over the same storage. */
  const setUp = () => {
    TestBed.resetTestingModule();
    spies = ionicSpies();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), ...spies.providers],
    });
    service = TestBed.inject(AuthService);
    redirectTo = spyOn(service, 'redirectTo');
    closeBrowser = jasmine.createSpy('close').and.resolveTo();
    (service as { browser: unknown }).browser = { close: closeBrowser };
  };

  beforeEach(async () => {
    await Preferences.remove({ key: 'access_token' });
    await Preferences.remove({ key: SIGN_IN_NONCE_KEY });
    setUp();
  });

  afterEach(async () => {
    await Preferences.remove({ key: 'access_token' });
    await Preferences.remove({ key: SIGN_IN_NONCE_KEY });
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should register a single appUrlOpen listener however often it is asked', async () => {
    const handle = { remove: () => Promise.resolve() };
    const addListener = jasmine.createSpy('addListener').and.resolveTo(handle);
    (service as { app: unknown }).app = { addListener };

    await service.listenForDeepLink();
    await service.listenForDeepLink();

    expect(addListener).toHaveBeenCalledTimes(1);
    expect(addListener.calls.mostRecent().args[0] as string).toBe('appUrlOpen');
  });

  it('should pass the opened URL from the listener to the deep-link handler', async () => {
    const addListener = jasmine
      .createSpy('addListener')
      .and.resolveTo({ remove: () => Promise.resolve() });
    (service as { app: unknown }).app = { addListener };
    const nonce = await startSignIn();

    await service.listenForDeepLink();
    const listener = addListener.calls.mostRecent().args[1] as (event: {
      url: string;
    }) => Promise<void>;
    await listener({ url: callbackLink('from-listener', nonce) });

    expect(await storedToken()).toBe('from-listener');
    expect(redirectTo).toHaveBeenCalledOnceWith('/tabs/home');
  });

  it('should store the token, close the browser, load home and use up the nonce for a callback that answers the sign-in', async () => {
    const nonce = await startSignIn();

    await service.handleDeepLink(callbackLink('first', nonce));

    expect(await storedToken()).toBe('first');
    expect(closeBrowser).toHaveBeenCalled();
    expect(redirectTo).toHaveBeenCalledOnceWith('/tabs/home');
    expect(await pendingEntry()).toBeNull();
    expect(spies.toastController.create).not.toHaveBeenCalled();
  });

  it('should accept every sign-in the user starts, not only the first', async () => {
    await service.handleDeepLink(callbackLink('first', await startSignIn()));
    await service.handleDeepLink(callbackLink('second', await startSignIn()));

    expect(await storedToken()).toBe('second');
    expect(redirectTo).toHaveBeenCalledTimes(2);
  });

  it('should still redirect when there is no browser to close', async () => {
    closeBrowser.and.rejectWith(new Error('No active window to close!'));

    await service.handleDeepLink(callbackLink('abc', await startSignIn()));

    expect(await storedToken()).toBe('abc');
    expect(redirectTo).toHaveBeenCalledOnceWith('/tabs/home');
  });

  it('should accept the callback with a trailing slash or an uppercase scheme and host', async () => {
    await service.handleDeepLink(`pawprints://callback/?token=slash&nonce=${await startSignIn()}`);
    expect(await storedToken()).toBe('slash');

    await service.handleDeepLink(`PawPrints://CALLBACK?token=upper&nonce=${await startSignIn()}`);
    expect(await storedToken()).toBe('upper');
    expect(redirectTo).toHaveBeenCalledTimes(2);
  });

  it('should close the sign-in browser for a rejected callback too', async () => {
    spyOn(console, 'warn');
    await startSignIn();

    await service.handleDeepLink('pawprints://callback?token=abc');

    expect(closeBrowser).toHaveBeenCalled();
    expect(redirectTo).not.toHaveBeenCalled();
  });

  it('should accept the real callback after a bad link', async () => {
    spyOn(console, 'warn');
    const nonce = await startSignIn();

    await service.handleDeepLink(callbackLink('forged', createSignInNonce()));
    await service.handleDeepLink(callbackLink('real', nonce));

    expect(await storedToken()).toBe('real');
    expect(redirectTo).toHaveBeenCalledOnceWith('/tabs/home');
    expect(spies.toastController.create).toHaveBeenCalledTimes(1);
  });

  it('should reject the callback when the token cannot be stored', async () => {
    spyOn(console, 'warn');
    const nonce = await startSignIn();
    spyOn(Storage.prototype, 'setItem').and.throwError('storage unavailable');

    await service.handleDeepLink(callbackLink('abc', nonce));

    expect(await storedToken()).toBeNull();
    expect(redirectTo).not.toHaveBeenCalled();
    expect(spies.toastController.create).toHaveBeenCalledTimes(1);
  });

  it('should say that sign-in failed in the app voice', () => {
    expect(SIGN_IN_REJECTED_MESSAGE_KEY).toBe('auth.signInRejected');
  });

  it('should say that sign-in failed in English for an English user', async () => {
    TestBed.resetTestingModule();
    spies = ionicSpies('en');
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), ...spies.providers],
    });
    service = TestBed.inject(AuthService);
    spyOn(console, 'warn');

    await service.acceptSignIn({ token: 'abc', nonce: null });

    expect(spies.toastController.create).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({ message: "We couldn't sign you in. Please try again." }),
    );
  });

  it('should ignore look-alike links that only start like the callback', async () => {
    const nonce = await startSignIn();
    const entry = await pendingEntry();

    await service.handleDeepLink(`pawprints://callbackevil?token=abc&nonce=${nonce}`);
    await service.handleDeepLink(`pawprints://callback.evil.com?token=abc&nonce=${nonce}`);
    await service.handleDeepLink(`pawprints://callback/extra?token=abc&nonce=${nonce}`);
    await service.handleDeepLink(`pawprints:callback?token=abc&nonce=${nonce}`);
    await service.handleDeepLink(`evil://callback?token=abc&nonce=${nonce}`);

    expect(await storedToken()).toBeNull();
    expect(await pendingEntry()).toBe(entry);
    expect(closeBrowser).not.toHaveBeenCalled();
    expect(redirectTo).not.toHaveBeenCalled();
    expect(spies.toastController.create).not.toHaveBeenCalled();
  });

  it('should ignore a malformed link without throwing or logging it', async () => {
    const warn = spyOn(console, 'warn');

    await expectAsync(service.handleDeepLink('pawprints://callback:abc?token=abc')).toBeResolved();
    await expectAsync(service.handleDeepLink('')).toBeResolved();

    expect(await storedToken()).toBeNull();
    expect(redirectTo).not.toHaveBeenCalled();
    for (const args of warn.calls.allArgs()) {
      expect(args.join(' ')).not.toContain('abc');
    }
  });

  it('should ignore links that are not the sign-in callback', async () => {
    await service.handleDeepLink('pawprints://other?token=abc');
    await service.handleDeepLink('https://example.com/?token=abc');

    expect(await storedToken()).toBeNull();
    expect(closeBrowser).not.toHaveBeenCalled();
    expect(redirectTo).not.toHaveBeenCalled();
    expect(spies.toastController.create).not.toHaveBeenCalled();
  });

  it('should replace the login entry in history when it opens home after sign-in', async () => {
    const replace = jasmine.createSpy('replace');
    (service as { pageLocation: unknown }).pageLocation = { replace };
    redirectTo.and.callThrough();

    await service.handleDeepLink(callbackLink('fresh-jwt', await startSignIn()));

    expect(replace).toHaveBeenCalledOnceWith('/tabs/home');
  });

  describe('callbacks that do not answer the pending sign-in', () => {
    const token = 'callback-token';
    const start = Date.UTC(2026, 0, 1);

    let logSpies: jasmine.Spy[];

    const safeStringify = (value: unknown): string => {
      try {
        return JSON.stringify(value) ?? '';
      } catch {
        return '';
      }
    };

    /** Every argument passed to console.log, console.warn or console.error, as text. */
    const loggedText = (): string[] => {
      const texts: string[] = [];
      for (const spy of logSpies) {
        for (const args of spy.calls.allArgs()) {
          for (const arg of args as unknown[]) {
            texts.push(typeof arg === 'string' ? arg : `${safeStringify(arg)} ${String(arg)}`);
          }
        }
      }
      return texts;
    };

    const oneCharOff = (nonce: string) => (nonce[0] === 'A' ? 'B' : 'A') + nonce.slice(1);
    const flippedCase = (nonce: string) =>
      nonce.replace(/[a-z]/i, (c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()));

    /**
     * Each case prepares its situation and returns the link to open.
     * keepsPending: a pending sign-in must survive the rejected link.
     */
    const cases: { name: string; keepsPending: boolean; prepare: () => Promise<string> }[] = [
      {
        name: 'carries no nonce',
        keepsPending: true,
        prepare: async () => {
          await startSignIn();
          return `pawprints://callback?token=${token}`;
        },
      },
      {
        name: 'carries an empty nonce',
        keepsPending: true,
        prepare: async () => {
          await startSignIn();
          return `pawprints://callback?token=${token}&nonce=`;
        },
      },
      {
        name: 'carries a different nonce',
        keepsPending: true,
        prepare: async () => {
          await startSignIn();
          return callbackLink(token, createSignInNonce());
        },
      },
      {
        name: 'carries a nonce one character off',
        keepsPending: true,
        prepare: async () => callbackLink(token, oneCharOff(await startSignIn())),
      },
      {
        name: 'carries a nonce that differs only by case',
        keepsPending: true,
        prepare: async () => callbackLink(token, flippedCase(await startSignIn())),
      },
      {
        name: 'repeats the nonce',
        keepsPending: true,
        prepare: async () => {
          const nonce = await startSignIn();
          return `${callbackLink(token, nonce)}&nonce=${nonce}`;
        },
      },
      {
        name: 'arrives while no sign-in is pending',
        keepsPending: false,
        prepare: async () => callbackLink(token, createSignInNonce()),
      },
      {
        name: 'carries the right nonce but no token',
        keepsPending: true,
        prepare: async () => `pawprints://callback?nonce=${await startSignIn()}`,
      },
      {
        name: 'carries the right nonce and an empty token',
        keepsPending: true,
        prepare: async () => `pawprints://callback?token=&nonce=${await startSignIn()}`,
      },
      {
        name: 'replays a callback that was already accepted',
        keepsPending: false,
        prepare: async () => {
          const link = callbackLink(token, await startSignIn());
          await service.handleDeepLink(link);
          return link;
        },
      },
      {
        name: 'replays an accepted callback after the session ended',
        keepsPending: false,
        prepare: async () => {
          const link = callbackLink(token, await startSignIn());
          await service.handleDeepLink(link);
          await service.endSession(token);
          return link;
        },
      },
      {
        name: 'replays an accepted callback after the app restarted',
        keepsPending: false,
        prepare: async () => {
          const link = callbackLink(token, await startSignIn());
          await service.handleDeepLink(link);
          setUp();
          return link;
        },
      },
      {
        name: 'answers an earlier sign-in after a new one started',
        keepsPending: true,
        prepare: async () => {
          const earlier = await startSignIn();
          await startSignIn();
          return callbackLink(token, earlier);
        },
      },
      {
        name: 'arrives 10 minutes after sign-in started',
        keepsPending: false,
        prepare: async () => {
          const nonce = await startSignIn();
          jasmine.clock().tick(SIGN_IN_NONCE_TTL_MS);
          return callbackLink(token, nonce);
        },
      },
    ];

    beforeEach(() => {
      jasmine.clock().install();
      jasmine.clock().mockDate(new Date(start));
      logSpies = [spyOn(console, 'log'), spyOn(console, 'warn'), spyOn(console, 'error')];
    });

    afterEach(() => {
      jasmine.clock().uninstall();
    });

    for (const signedIn of [false, true]) {
      for (const { name, keepsPending, prepare } of cases) {
        it(`should reject a callback that ${name}${signedIn ? ', keeping the current session' : ''}`, async () => {
          if (signedIn) {
            await Preferences.set({ key: 'access_token', value: usableJwt() });
          }
          const link = await prepare();
          const tokenBefore = await storedToken();
          const entryBefore = await pendingEntry();
          const pendingNonce = entryBefore
            ? (JSON.parse(entryBefore) as { nonce: string }).nonce
            : '';
          redirectTo.calls.reset();
          spies.toastController.create.calls.reset();
          spies.navCtrl.navigateRoot.calls.reset();

          await service.handleDeepLink(link);

          expect(await storedToken()).toBe(tokenBefore);
          expect(redirectTo).not.toHaveBeenCalled();
          expect(spies.navCtrl.navigateRoot).not.toHaveBeenCalled();
          expect(spies.toastController.create).toHaveBeenCalledOnceWith({
            message: SIGN_IN_REJECTED_MESSAGE,
            duration: 3000,
            position: 'bottom',
            color: 'medium',
          });
          if (keepsPending) {
            expect(await pendingEntry()).toBe(entryBefore);
          }
          const secrets = [link, token, ...(pendingNonce ? [pendingNonce] : [])];
          for (const text of loggedText()) {
            for (const secret of secrets) {
              expect(text).not.toContain(secret);
            }
          }
        });
      }
    }

    it('should never log the token, the nonce or the link when it accepts a callback', async () => {
      const nonce = await startSignIn();
      const link = callbackLink(token, nonce);

      await service.handleDeepLink(link);

      expect(await storedToken()).toBe(token);
      for (const text of loggedText()) {
        for (const secret of [link, token, nonce]) {
          expect(text).not.toContain(secret);
        }
      }
    });
  });
});

describe('parseSignInCallback', () => {
  it('should read the token from callback links, with no nonce when they carry none', () => {
    const cases: [string, string | null][] = [
      ['pawprints://callback?token=abc', 'abc'],
      ['pawprints://callback/?token=abc', 'abc'],
      ['PawPrints://CALLBACK?token=abc', 'abc'],
      ['pawprints://callback?state=mobile&token=a.b-c_d', 'a.b-c_d'],
      ['pawprints://callback?token=a%2Fb', 'a/b'],
      ['pawprints://callback?token=abc#fragment', 'abc'],
      ['pawprints://callback', null],
      ['pawprints://callback/', null],
      ['pawprints://callback?', null],
      ['pawprints://callback?token=', null],
      ['pawprints://callback?other=1', null],
      // A token after "#" is in the fragment, never the query.
      ['pawprints://callback#token=x', null],
      ['pawprints://callback#?token=x', null],
      ['pawprints://callback?a=1#&token=x', null],
      // Duplicates: the first token wins, even when it is empty.
      ['pawprints://callback?token=a&token=b', 'a'],
      ['pawprints://callback?token=&token=b', null],
    ];

    for (const [url, token] of cases) {
      expect(parseSignInCallback(url)).withContext(url).toEqual({ token, nonce: null });
    }
  });

  it('should read the nonce only when the link carries exactly one, not empty', () => {
    const nonce = 'Abc_123-xyzABC_123-xyz0';
    const cases: [string, string | null, string | null][] = [
      [`pawprints://callback?token=a&nonce=${nonce}`, 'a', nonce],
      [`pawprints://callback?nonce=${nonce}&token=a`, 'a', nonce],
      [`pawprints://callback?nonce=${nonce}`, null, nonce],
      ['pawprints://callback?token=a&nonce=', 'a', null],
      [`pawprints://callback?token=a&nonce=${nonce}&nonce=${nonce}`, 'a', null],
      [`pawprints://callback?token=a&nonce=&nonce=${nonce}`, 'a', null],
      // A nonce after "#" is in the fragment, never the query.
      [`pawprints://callback?token=a#nonce=${nonce}`, 'a', null],
      [`pawprints://callback?token=a#&nonce=${nonce}`, 'a', null],
    ];

    for (const [url, token, expected] of cases) {
      expect(parseSignInCallback(url)).withContext(url).toEqual({ token, nonce: expected });
    }
  });

  it('should read the same rule from any query that offers get and getAll', () => {
    const query = new URLSearchParams('token=t&nonce=n1&nonce=n2');

    expect(readSignInCallback(query)).toEqual({ token: 't', nonce: null });
    expect(readSignInCallback(new URLSearchParams('token=t&nonce=n1'))).toEqual({
      token: 't',
      nonce: 'n1',
    });
  });

  it('should reject look-alike and malformed links', () => {
    const rejected = [
      'pawprints://callbackevil?token=x',
      'pawprints://callback.evil.com?token=x',
      'pawprints://callback/extra?token=x',
      'pawprints://callback:80?token=x',
      'pawprints://callback:abc?token=x',
      'pawprints://user@callback?token=x',
      'pawprints:callback?token=x',
      'pawprints:///callback?token=x',
      'pawprints:/callback?token=x',
      'evil://callback?token=x',
      'xpawprints://callback?token=x',
      ' pawprints://callback?token=x',
      'https://callback?token=x',
      '',
    ];

    for (const url of rejected) {
      expect(parseSignInCallback(url)).withContext(url).toBeNull();
    }
    expect(parseSignInCallback(undefined as unknown as string)).toBeNull();
  });

  it('should not depend on the engine parsing custom-scheme hosts with URL', () => {
    // Chromium < 130 parses pawprints://callback with an empty host, so the
    // parser must not use URL at all.
    const url = spyOn(window, 'URL').and.throwError('URL must not be used');

    expect(parseSignInCallback('pawprints://callback?token=abc')).toEqual({
      token: 'abc',
      nonce: null,
    });
    expect(parseSignInCallback('pawprints://callbackevil?token=abc')).toBeNull();
    expect(url).not.toHaveBeenCalled();
  });
});

describe('AuthService.hasUsableSession', () => {
  let service: AuthService;
  let httpTesting: HttpTestingController;

  const storedToken = async () => (await Preferences.get({ key: 'access_token' })).value;

  beforeEach(async () => {
    await Preferences.remove({ key: 'access_token' });
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), ...ionicSpies().providers],
    });
    service = TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);
    spyOn(console, 'warn');
  });

  afterEach(async () => {
    // No outcome asks the API.
    httpTesting.verify();
    await Preferences.remove({ key: 'access_token' });
  });

  it('should resolve false when no token is stored', async () => {
    expect(await service.hasUsableSession()).toBeFalse();
  });

  it('should resolve true and keep a token that is a JWT and has not expired', async () => {
    const token = usableJwt();
    await Preferences.set({ key: 'access_token', value: token });

    expect(await service.hasUsableSession()).toBeTrue();
    expect(await storedToken()).toBe(token);
  });

  for (const [kind, token] of [
    ['an expired token', expiredJwt()],
    ['a token that is not a JWT', 'not-a-jwt'],
  ]) {
    it(`should remove ${kind} and resolve false without logging it`, async () => {
      await Preferences.set({ key: 'access_token', value: token });

      expect(await service.hasUsableSession()).toBeFalse();
      expect(await storedToken()).toBeNull();
      expect(console.warn).toHaveBeenCalledOnceWith(
        'Discarding a stored session that is expired or malformed',
      );
    });
  }
});

describe('AuthService.restoreSession', () => {
  const usersMe = `${environment.apiUrl}/users/me`;
  const validToken = jwtWith({ sub: '1', exp: nowInSeconds() + 3600 });

  let service: AuthService;
  let httpTesting: HttpTestingController;

  const storedToken = async () => (await Preferences.get({ key: 'access_token' })).value;
  /** Lets restoreSession read storage and send its request. */
  const settle = () => new Promise((resolve) => setTimeout(resolve));

  beforeEach(async () => {
    await Preferences.remove({ key: 'access_token' });
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), ...ionicSpies().providers],
    });
    service = TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);
    spyOn(console, 'warn');
  });

  afterEach(async () => {
    httpTesting.verify();
    await Preferences.remove({ key: 'access_token' });
  });

  it('should resolve false without a request when no token is stored', async () => {
    const result = await service.restoreSession();
    await settle();

    expect(result).toBeFalse();
    httpTesting.expectNone(usersMe);
  });

  it('should resolve true and keep the token when the API accepts it', async () => {
    await Preferences.set({ key: 'access_token', value: validToken });

    const result = service.restoreSession();
    await settle();
    const req = httpTesting.expectOne(usersMe);
    expect(req.request.method).toBe('GET');
    req.flush({ id: 1, email: 'owner@example.test' });

    expect(await result).toBeTrue();
    expect(await storedToken()).toBe(validToken);
  });

  it('should mark its request so a 401 to it does not also end the session', async () => {
    await Preferences.set({ key: 'access_token', value: validToken });

    const result = service.restoreSession();
    await settle();
    const req = httpTesting.expectOne(usersMe);
    expect(req.request.context.get(SESSION_CHECK)).toBeTrue();
    req.flush({ id: 1 });

    expect(await result).toBeTrue();
  });

  it('should drop an expired token without asking the API', async () => {
    await Preferences.set({
      key: 'access_token',
      value: jwtWith({ sub: '1', exp: nowInSeconds() - 60 }),
    });

    const result = await service.restoreSession();
    await settle();

    expect(result).toBeFalse();
    expect(await storedToken()).toBeNull();
    httpTesting.expectNone(usersMe);
  });

  it('should drop a malformed token without asking the API', async () => {
    await Preferences.set({ key: 'access_token', value: 'not-a-jwt' });

    const result = await service.restoreSession();
    await settle();

    expect(result).toBeFalse();
    expect(await storedToken()).toBeNull();
    httpTesting.expectNone(usersMe);
  });

  it('should drop the token when the API rejects it with 401', async () => {
    await Preferences.set({ key: 'access_token', value: validToken });

    const result = service.restoreSession();
    await settle();
    httpTesting
      .expectOne(usersMe)
      .flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    expect(await result).toBeFalse();
    expect(await storedToken()).toBeNull();
  });

  it('should keep the token and resolve true when the API cannot be reached', async () => {
    await Preferences.set({ key: 'access_token', value: validToken });

    const result = service.restoreSession();
    await settle();
    httpTesting.expectOne(usersMe).error(new ProgressEvent('error'));

    expect(await result).toBeTrue();
    expect(await storedToken()).toBe(validToken);
  });

  it('should keep the token and resolve true on a server error', async () => {
    await Preferences.set({ key: 'access_token', value: validToken });

    const result = service.restoreSession();
    await settle();
    httpTesting
      .expectOne(usersMe)
      .flush({ message: 'Oops' }, { status: 500, statusText: 'Internal Server Error' });

    expect(await result).toBeTrue();
    expect(await storedToken()).toBe(validToken);
  });

  it('should give up after the timeout, keep the token and cancel the request', fakeAsync(() => {
    localStorage.setItem('CapacitorStorage.access_token', validToken);
    let result: boolean | undefined;

    service.restoreSession().then((value) => (result = value));
    flushMicrotasks();
    const req = httpTesting.expectOne(usersMe);

    tick(SESSION_CHECK_TIMEOUT_MS - 1);
    flushMicrotasks();
    expect(result).toBeUndefined();

    tick(1);
    flushMicrotasks();
    expect(result).toBeTrue();
    expect(req.cancelled).toBeTrue();
    expect(localStorage.getItem('CapacitorStorage.access_token')).toBe(validToken);
  }));

  describe('logging', () => {
    const expired = jwtWith({ sub: '1', exp: nowInSeconds() - 60 });
    const outcomes: {
      when: string;
      token: string;
      respond?: (req: TestRequest) => void;
    }[] = [
      { when: 'the token is expired', token: expired },
      { when: 'the token is malformed', token: 'not-a-jwt-but-secret' },
      { when: 'the API accepts it', token: validToken, respond: (req) => req.flush({ id: 1 }) },
      {
        when: 'the API rejects it with 401',
        token: validToken,
        respond: (req) =>
          req.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' }),
      },
      {
        when: 'the API cannot be reached',
        token: validToken,
        respond: (req) => req.error(new ProgressEvent('error')),
      },
      {
        when: 'the API fails with 500',
        token: validToken,
        respond: (req) =>
          req.flush({ message: 'Oops' }, { status: 500, statusText: 'Internal Server Error' }),
      },
    ];

    /** Every argument passed to console.log, console.warn or console.error, as text. */
    const loggedText = (spies: jasmine.Spy[]): string[] => {
      const texts: string[] = [];
      for (const spy of spies) {
        for (const args of spy.calls.allArgs()) {
          for (const arg of args as unknown[]) {
            texts.push(typeof arg === 'string' ? arg : `${safeStringify(arg)} ${String(arg)}`);
          }
        }
      }
      return texts;
    };

    const safeStringify = (value: unknown): string => {
      try {
        return JSON.stringify(value) ?? '';
      } catch {
        return '';
      }
    };

    for (const { when, token, respond } of outcomes) {
      it(`should never log the token when ${when}`, async () => {
        const spies = [spyOn(console, 'log'), console.warn as jasmine.Spy, spyOn(console, 'error')];
        await Preferences.set({ key: 'access_token', value: token });

        const result = service.restoreSession();
        await settle();
        if (respond) {
          respond(httpTesting.expectOne(usersMe));
        }
        await result;

        for (const text of loggedText(spies)) {
          expect(text).not.toContain(token);
        }
      });
    }
  });
});

describe('AuthService.endSession', () => {
  let service: AuthService;
  let spies: ReturnType<typeof ionicSpies>;
  let hideLoader: jasmine.Spy;

  const storedToken = async () => (await Preferences.get({ key: 'access_token' })).value;

  beforeEach(async () => {
    await Preferences.remove({ key: 'access_token' });
    spies = ionicSpies();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), ...spies.providers],
    });
    service = TestBed.inject(AuthService);
    hideLoader = spyOn(TestBed.inject(LoaderService), 'hide');
    spyOn(console, 'warn');
  });

  afterEach(async () => {
    await Preferences.remove({ key: 'access_token' });
  });

  it('should remove the token, open login as the only page, hide the loader and say so', async () => {
    const token = usableJwt();
    await Preferences.set({ key: 'access_token', value: token });

    await service.endSession(token);

    expect(await storedToken()).toBeNull();
    expect(spies.navCtrl.navigateRoot).toHaveBeenCalledOnceWith('/login', { replaceUrl: true });
    expect(hideLoader).toHaveBeenCalled();
    expect(spies.toastController.create).toHaveBeenCalledOnceWith({
      message: SESSION_ENDED_MESSAGE,
      duration: 3000,
      position: 'bottom',
      color: 'medium',
    });
    expect(spies.toast.present).toHaveBeenCalledTimes(1);
  });

  it('should say that the session ended in the app voice', () => {
    expect(SESSION_ENDED_MESSAGE_KEY).toBe('auth.sessionEnded');
  });

  it('should say that the session ended in English for an English user', async () => {
    TestBed.resetTestingModule();
    spies = ionicSpies('en');
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), ...spies.providers],
    });
    service = TestBed.inject(AuthService);
    const token = usableJwt();
    await Preferences.set({ key: 'access_token', value: token });

    await service.endSession(token);

    expect(spies.toastController.create).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({ message: 'Your session has ended. Please sign in again.' }),
    );
  });

  it('should end the session once when several rejected requests report it at once', async () => {
    const token = usableJwt();
    await Preferences.set({ key: 'access_token', value: token });

    await Promise.all([
      service.endSession(token),
      service.endSession(token),
      service.endSession(token),
    ]);

    expect(console.warn).toHaveBeenCalledOnceWith(
      'Ending the session: the API rejected the stored token',
    );
    expect(await storedToken()).toBeNull();
    expect(spies.navCtrl.navigateRoot).toHaveBeenCalledTimes(1);
    expect(spies.toastController.create).toHaveBeenCalledTimes(1);
  });

  it('should ignore a late report for a session that already ended', async () => {
    const token = usableJwt();
    await Preferences.set({ key: 'access_token', value: token });

    await service.endSession(token);
    await service.endSession(token);

    expect(spies.navCtrl.navigateRoot).toHaveBeenCalledTimes(1);
    expect(spies.toastController.create).toHaveBeenCalledTimes(1);
  });

  it('should do nothing when no token is stored any more', async () => {
    await service.endSession(usableJwt());

    expect(spies.navCtrl.navigateRoot).not.toHaveBeenCalled();
    expect(spies.toastController.create).not.toHaveBeenCalled();
    expect(hideLoader).not.toHaveBeenCalled();
  });

  it('should keep a newer session when an old token is reported', async () => {
    const newToken = jwtWith({ sub: '1', exp: nowInSeconds() + 7200 });
    await Preferences.set({ key: 'access_token', value: newToken });

    await service.endSession(usableJwt());

    expect(await storedToken()).toBe(newToken);
    expect(spies.navCtrl.navigateRoot).not.toHaveBeenCalled();
    expect(spies.toastController.create).not.toHaveBeenCalled();
  });

  it('should end a later session too when the API rejects it', async () => {
    const first = jwtWith({ sub: '1', exp: nowInSeconds() + 3600 });
    const second = jwtWith({ sub: '1', exp: nowInSeconds() + 7200 });
    await Preferences.set({ key: 'access_token', value: first });
    await service.endSession(first);

    await Preferences.set({ key: 'access_token', value: second });
    await service.endSession(second);

    expect(await storedToken()).toBeNull();
    expect(spies.navCtrl.navigateRoot).toHaveBeenCalledTimes(2);
  });

  it('should still end the session when the toast cannot be shown', async () => {
    const error = spyOn(console, 'error');
    spies.toastController.create.and.rejectWith(new Error('no toast'));
    const token = usableJwt();
    await Preferences.set({ key: 'access_token', value: token });

    await service.endSession(token);
    await new Promise((resolve) => setTimeout(resolve));

    expect(await storedToken()).toBeNull();
    expect(spies.navCtrl.navigateRoot).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith('Error showing a toast', jasmine.any(Error));
  });

  it('should hide the loader and say so even when opening login fails', async () => {
    const error = spyOn(console, 'error');
    spies.navCtrl.navigateRoot.and.rejectWith(new Error('navigation failed'));
    const token = usableJwt();
    await Preferences.set({ key: 'access_token', value: token });

    await service.endSession(token);

    expect(await storedToken()).toBeNull();
    expect(hideLoader).toHaveBeenCalled();
    expect(spies.toast.present).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith(
      'Error opening the login screen after the session ended',
      jasmine.any(Error),
    );
  });

  for (const step of ['getItem', 'removeItem'] as const) {
    it(`should let a later 401 end the session when ${step} fails the first time`, async () => {
      const error = spyOn(console, 'error');
      const token = usableJwt();
      await Preferences.set({ key: 'access_token', value: token });
      const storage = spyOn(Storage.prototype, step).and.throwError('storage unavailable');

      await service.endSession(token);

      expect(error).toHaveBeenCalledWith('Error removing the rejected session', jasmine.any(Error));
      expect(spies.navCtrl.navigateRoot).not.toHaveBeenCalled();

      storage.and.callThrough();
      await service.endSession(token);

      expect(await storedToken()).toBeNull();
      expect(spies.navCtrl.navigateRoot).toHaveBeenCalledOnceWith('/login', { replaceUrl: true });
      expect(spies.toastController.create).toHaveBeenCalledTimes(1);
    });
  }

  for (const toastFails of [false, true]) {
    it(`should never log the token${toastFails ? ' when the toast fails' : ''}`, async () => {
      const logSpies = [
        spyOn(console, 'log'),
        console.warn as jasmine.Spy,
        spyOn(console, 'error'),
      ];
      if (toastFails) {
        spies.toastController.create.and.rejectWith(new Error('no toast'));
      }
      const token = usableJwt();
      await Preferences.set({ key: 'access_token', value: token });

      await service.endSession(token);
      await new Promise((resolve) => setTimeout(resolve));

      for (const spy of logSpies) {
        for (const args of spy.calls.allArgs()) {
          for (const arg of args as unknown[]) {
            expect(`${String(arg)} ${JSON.stringify(arg) ?? ''}`).not.toContain(token);
          }
        }
      }
    });
  }
});

describe('AuthService.signOut', () => {
  let service: AuthService;
  let spies: ReturnType<typeof ionicSpies>;
  let hideLoader: jasmine.Spy;

  const storedToken = async () => (await Preferences.get({ key: 'access_token' })).value;

  beforeEach(async () => {
    await Preferences.remove({ key: 'access_token' });
    spies = ionicSpies();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), ...spies.providers],
    });
    service = TestBed.inject(AuthService);
    hideLoader = spyOn(TestBed.inject(LoaderService), 'hide');
    spyOn(console, 'warn');
  });

  afterEach(async () => {
    await Preferences.remove({ key: 'access_token' });
  });

  it('should remove the token, open login as the only page and hide the loader, without a message', async () => {
    await Preferences.set({ key: 'access_token', value: usableJwt() });

    await service.signOut();

    expect(await storedToken()).toBeNull();
    expect(spies.navCtrl.navigateRoot).toHaveBeenCalledOnceWith('/login', { replaceUrl: true });
    expect(hideLoader).toHaveBeenCalled();
    expect(spies.toastController.create).not.toHaveBeenCalled();
  });

  it('should sign out once when it is asked twice at the same time', async () => {
    await Preferences.set({ key: 'access_token', value: usableJwt() });

    await Promise.all([service.signOut(), service.signOut()]);

    expect(await storedToken()).toBeNull();
    expect(spies.navCtrl.navigateRoot).toHaveBeenCalledTimes(1);
    expect(spies.toastController.create).not.toHaveBeenCalled();
  });

  it('should keep a late 401 for the signed-out session silent', async () => {
    const token = usableJwt();
    await Preferences.set({ key: 'access_token', value: token });

    const signingOut = service.signOut();
    await service.endSession(token);
    await signingOut;
    await service.endSession(token);

    expect(await storedToken()).toBeNull();
    expect(spies.navCtrl.navigateRoot).toHaveBeenCalledTimes(1);
    expect(spies.toastController.create).not.toHaveBeenCalled();
  });

  it('should keep a 401 silent when it arrives while the token is still being removed', async () => {
    const token = usableJwt();
    await Preferences.set({ key: 'access_token', value: token });
    // Hold the token removal open, so the 401 is reported while the token is still stored.
    let releaseRemoval!: () => void;
    const held = new Promise<void>((resolve) => (releaseRemoval = resolve));
    const removal = held.then(() => Preferences.remove({ key: 'access_token' }));
    spyOn(
      service as unknown as { clearSession: () => Promise<void> },
      'clearSession',
    ).and.returnValue(removal);

    const signingOut = service.signOut();
    const ending = service.endSession(token);
    releaseRemoval();
    await Promise.all([signingOut, ending]);

    expect(await storedToken()).toBeNull();
    expect(spies.navCtrl.navigateRoot).toHaveBeenCalledTimes(1);
    expect(spies.toastController.create).not.toHaveBeenCalled();
  });

  it('should still end a later session the API rejects, and say so once', async () => {
    await Preferences.set({ key: 'access_token', value: usableJwt() });
    await service.signOut();

    const newToken = jwtWith({ sub: '2', exp: nowInSeconds() + 7200 });
    await Preferences.set({ key: 'access_token', value: newToken });
    await service.endSession(newToken);

    expect(await storedToken()).toBeNull();
    expect(spies.navCtrl.navigateRoot).toHaveBeenCalledTimes(2);
    expect(spies.toastController.create).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({ message: SESSION_ENDED_MESSAGE }),
    );
  });

  it('should stay on the same screen when the token cannot be removed, and let a later sign-out work', async () => {
    const error = spyOn(console, 'error');
    const token = usableJwt();
    await Preferences.set({ key: 'access_token', value: token });
    const storage = spyOn(Storage.prototype, 'removeItem').and.throwError('storage unavailable');

    await service.signOut();

    expect(error).toHaveBeenCalledWith(
      'Error removing the session on sign-out',
      jasmine.any(Error),
    );
    expect(await storedToken()).toBe(token);
    expect(spies.navCtrl.navigateRoot).not.toHaveBeenCalled();
    expect(spies.toastController.create).not.toHaveBeenCalled();

    // Restored before the spec ends, or the afterEach clean-up throws.
    storage.and.callThrough();
    await service.signOut();

    expect(await storedToken()).toBeNull();
    expect(spies.navCtrl.navigateRoot).toHaveBeenCalledOnceWith('/login', { replaceUrl: true });
  });

  it('should still hide the loader when opening login fails', async () => {
    const error = spyOn(console, 'error');
    spies.navCtrl.navigateRoot.and.rejectWith(new Error('navigation failed'));
    await Preferences.set({ key: 'access_token', value: usableJwt() });

    await service.signOut();

    expect(await storedToken()).toBeNull();
    expect(hideLoader).toHaveBeenCalled();
    expect(spies.toastController.create).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(
      'Error opening the login screen after signing out',
      jasmine.any(Error),
    );
  });

  it('should never log the token', async () => {
    const logSpies = [spyOn(console, 'log'), console.warn as jasmine.Spy, spyOn(console, 'error')];
    spies.navCtrl.navigateRoot.and.rejectWith(new Error('navigation failed'));
    const token = usableJwt();
    await Preferences.set({ key: 'access_token', value: token });

    await service.signOut();
    await service.endSession(token);

    for (const spy of logSpies) {
      for (const args of spy.calls.allArgs()) {
        for (const arg of args as unknown[]) {
          expect(`${String(arg)} ${JSON.stringify(arg) ?? ''}`).not.toContain(token);
        }
      }
    }
  });
});

describe('AuthService.loginWithGoogle', () => {
  const signInUrl = `${environment.apiUrl}/auth/google`;
  /** The shape the API accepts for a sign-in nonce. */
  const apiNonce = /^[A-Za-z0-9_-]{22,128}$/;

  let service: AuthService;
  let open: jasmine.Spy;
  let assign: jasmine.Spy;
  let isNative: boolean;

  const pendingNonce = async () => {
    const { value } = await Preferences.get({ key: SIGN_IN_NONCE_KEY });
    return value ? (JSON.parse(value) as { nonce: string }).nonce : null;
  };
  const nonceIn = (url: string) => new URLSearchParams(url.split('?')[1]).get('nonce') ?? '';

  beforeEach(async () => {
    await Preferences.remove({ key: SIGN_IN_NONCE_KEY });
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), ...ionicSpies().providers],
    });
    service = TestBed.inject(AuthService);
    isNative = true;
    open = jasmine.createSpy('open').and.resolveTo();
    assign = jasmine.createSpy('assign');
    (service as { browser: unknown }).browser = { open, close: () => Promise.resolve() };
    (service as { capacitor: unknown }).capacitor = { isNativePlatform: () => isNative };
    (service as { pageLocation: unknown }).pageLocation = { assign, replace: () => undefined };
  });

  afterEach(async () => {
    await Preferences.remove({ key: SIGN_IN_NONCE_KEY });
  });

  it('should open the mobile sign-in with a fresh nonce on native, stored before leaving', async () => {
    let storedWhenOpened = null as string | null;
    open.and.callFake(async () => {
      storedWhenOpened = await pendingNonce();
    });

    await service.loginWithGoogle();

    expect(open).toHaveBeenCalledTimes(1);
    const { url } = open.calls.mostRecent().args[0] as { url: string };
    const nonce = nonceIn(url);
    expect(url).toBe(`${signInUrl}?state=mobile&nonce=${nonce}`);
    expect(nonce).toMatch(apiNonce);
    expect(storedWhenOpened).toBe(nonce);
    expect(assign).not.toHaveBeenCalled();
  });

  it('should load the web sign-in with a fresh nonce on the web, stored before leaving', async () => {
    isNative = false;
    let storedWhenLeaving = null as string | null;
    assign.and.callFake(() => {
      storedWhenLeaving = localStorage.getItem(`CapacitorStorage.${SIGN_IN_NONCE_KEY}`);
    });

    await service.loginWithGoogle();

    expect(assign).toHaveBeenCalledTimes(1);
    const url = assign.calls.mostRecent().args[0] as string;
    const nonce = nonceIn(url);
    expect(url).toBe(`${signInUrl}?state=web&nonce=${nonce}`);
    expect(nonce).toMatch(apiNonce);
    expect(JSON.parse(storedWhenLeaving ?? '{}').nonce).toBe(nonce);
    expect(open).not.toHaveBeenCalled();
  });

  it('should load the web sign-in from the API URL in the runtime config', async () => {
    isNative = false;
    TestBed.inject(RuntimeConfigService).apply({ apiUrl: 'http://other:9000/' });

    await service.loginWithGoogle();

    const url = assign.calls.mostRecent().args[0] as string;
    expect(url).toBe(`http://other:9000/auth/google?state=web&nonce=${nonceIn(url)}`);
  });

  it('should send a different nonce on every start', async () => {
    await service.loginWithGoogle();
    await service.loginWithGoogle();

    const [first, second] = open.calls
      .allArgs()
      .map(([options]) => nonceIn((options as { url: string }).url));
    expect(first).not.toBe(second);
    expect(await pendingNonce()).toBe(second);
  });

  it('should not leave the app when the nonce cannot be stored', async () => {
    const error = spyOn(console, 'error');
    spyOn(TestBed.inject(SignInNonceService), 'start').and.rejectWith(new Error('no storage'));

    await service.loginWithGoogle();

    expect(open).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith('Google login error:', jasmine.any(Error));
  });

  it('should never log the sign-in URL or the nonce', async () => {
    const spies = [spyOn(console, 'log'), spyOn(console, 'warn'), spyOn(console, 'error')];

    await service.loginWithGoogle();
    const nonce = (await pendingNonce()) as string;

    for (const spy of spies) {
      for (const args of spy.calls.allArgs()) {
        for (const arg of args as unknown[]) {
          expect(String(arg)).not.toContain(nonce);
          expect(String(arg)).not.toContain(signInUrl);
        }
      }
    }
  });
});

describe('isTokenUsable', () => {
  const now = Date.UTC(2026, 0, 1);
  const nowSeconds = now / 1000;

  it('should accept a token whose exp is in the future', () => {
    expect(isTokenUsable(jwtWith({ exp: nowSeconds + 1 }), now)).toBeTrue();
  });

  it('should reject a token whose exp has passed or is now', () => {
    expect(isTokenUsable(jwtWith({ exp: nowSeconds - 1 }), now)).toBeFalse();
    expect(isTokenUsable(jwtWith({ exp: nowSeconds }), now)).toBeFalse();
  });

  it('should leave a token without a numeric exp to the API', () => {
    expect(isTokenUsable(jwtWith({ sub: '1' }), now)).toBeTrue();
    expect(isTokenUsable(jwtWith({ exp: 'soon' }), now)).toBeTrue();
  });

  it('should decode base64url payloads', () => {
    const token = jwtWith({ note: '???>>>~~~', exp: nowSeconds + 60 });

    // The payload uses the URL-safe alphabet and has no padding.
    expect(token.split('.')[1]).toMatch(/[-_]/);
    expect(isTokenUsable(token, now)).toBeTrue();
  });

  it('should reject tokens that are not JWTs', () => {
    const rejected = [
      'not-a-jwt',
      '',
      'a.b',
      'a.b.c.d',
      'header..sig',
      'header.%%%.sig',
      `header.${btoa('not json')}.sig`,
      `header.${btoa('42')}.sig`,
      `header.${btoa('null')}.sig`,
    ];

    for (const token of rejected) {
      expect(isTokenUsable(token, now)).withContext(token).toBeFalse();
    }
    expect(isTokenUsable(undefined as unknown as string, now)).toBeFalse();
  });

  it('should use the current time by default', () => {
    expect(isTokenUsable(jwtWith({ exp: nowInSeconds() + 60 }))).toBeTrue();
    expect(isTokenUsable(jwtWith({ exp: nowInSeconds() - 60 }))).toBeFalse();
  });
});

describe('AuthService toasts while the language file is loading', () => {
  let httpTesting: HttpTestingController;
  let spies: ReturnType<typeof ionicSpies>;

  beforeEach(() => {
    spies = ionicSpies();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: NavController, useValue: spies.navCtrl },
        { provide: ToastController, useValue: spies.toastController },
        // The app's loader, not the synchronous one the other specs use.
        provideTranslateService({
          loader: provideTranslateHttpLoader({
            prefix: TRANSLATIONS_PATH,
            suffix: '.json',
            useHttpBackend: true,
          }),
        }),
      ],
    });
    httpTesting = TestBed.inject(HttpTestingController);
    spyOn(console, 'warn');
  });

  afterEach(() => httpTesting.verify());

  it('should wait for the file before saying that sign-in failed, never showing the key', async () => {
    // Start-up has asked for the Spanish file, which has not arrived yet.
    TestBed.inject(TranslateService).use('es').subscribe();
    const request = httpTesting.expectOne(`${TRANSLATIONS_PATH}es.json`);

    // A sign-in link that opened the app is rejected meanwhile.
    await TestBed.inject(AuthService).acceptSignIn({ token: 'abc', nonce: null });
    await new Promise((resolve) => setTimeout(resolve));
    expect(spies.toastController.create).not.toHaveBeenCalled();

    request.flush(TRANSLATION_FILES.es);
    await new Promise((resolve) => setTimeout(resolve));

    expect(spies.toastController.create).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({ message: SIGN_IN_REJECTED_MESSAGE }),
    );
    expect(spies.toast.present).toHaveBeenCalledTimes(1);
  });
});
