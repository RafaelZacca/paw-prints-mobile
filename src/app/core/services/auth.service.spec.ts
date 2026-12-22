import { TestBed, fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Preferences } from '@capacitor/preferences';
import { environment } from '@environments/environment';

import {
  AuthService,
  SESSION_CHECK_TIMEOUT_MS,
  isTokenUsable,
  parseSignInCallback,
} from './auth.service';
import { expiredJwt, jwtWith, usableJwt } from '../testing/jwt';

const nowInSeconds = () => Math.floor(Date.now() / 1000);

describe('AuthService', () => {
  let service: AuthService;
  let redirectTo: jasmine.Spy;
  let closeBrowser: jasmine.Spy;

  const storedToken = async () => (await Preferences.get({ key: 'access_token' })).value;

  beforeEach(async () => {
    await Preferences.remove({ key: 'access_token' });
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    redirectTo = spyOn(service, 'redirectTo');
    closeBrowser = jasmine.createSpy('close').and.resolveTo();
    (service as { browser: unknown }).browser = { close: closeBrowser };
  });

  afterEach(async () => {
    await Preferences.remove({ key: 'access_token' });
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

    await service.listenForDeepLink();
    const listener = addListener.calls.mostRecent().args[1] as (event: {
      url: string;
    }) => Promise<void>;
    await listener({ url: 'pawprints://callback?token=from-listener' });

    expect(await storedToken()).toBe('from-listener');
    expect(redirectTo).toHaveBeenCalledOnceWith('/tabs/home');
  });

  it('should store the token, close the browser and load home for a callback link', async () => {
    await service.handleDeepLink('pawprints://callback?token=first');

    expect(await storedToken()).toBe('first');
    expect(closeBrowser).toHaveBeenCalled();
    expect(redirectTo).toHaveBeenCalledOnceWith('/tabs/home');
  });

  it('should handle every callback link, not only the first', async () => {
    await service.handleDeepLink('pawprints://callback?token=first');
    await service.handleDeepLink('pawprints://callback?token=second');

    expect(await storedToken()).toBe('second');
    expect(redirectTo).toHaveBeenCalledTimes(2);
  });

  it('should still redirect when there is no browser to close', async () => {
    closeBrowser.and.rejectWith(new Error('No active window to close!'));

    await service.handleDeepLink('pawprints://callback?token=abc');

    expect(await storedToken()).toBe('abc');
    expect(redirectTo).toHaveBeenCalledOnceWith('/tabs/home');
  });

  it('should leave the session alone for a callback without a token', async () => {
    await service.handleDeepLink('pawprints://callback');
    await service.handleDeepLink('pawprints://callback?token=');

    expect(await storedToken()).toBeNull();
    expect(redirectTo).not.toHaveBeenCalled();
  });

  it('should accept the callback with a trailing slash', async () => {
    await service.handleDeepLink('pawprints://callback/?token=slash');

    expect(await storedToken()).toBe('slash');
    expect(redirectTo).toHaveBeenCalledOnceWith('/tabs/home');
  });

  it('should ignore look-alike links that only start like the callback', async () => {
    await service.handleDeepLink('pawprints://callbackevil?token=abc');
    await service.handleDeepLink('pawprints://callback.evil.com?token=abc');
    await service.handleDeepLink('pawprints://callback/extra?token=abc');
    await service.handleDeepLink('pawprints:callback?token=abc');
    await service.handleDeepLink('evil://callback?token=abc');

    expect(await storedToken()).toBeNull();
    expect(closeBrowser).not.toHaveBeenCalled();
    expect(redirectTo).not.toHaveBeenCalled();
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
  });

  it('should replace the login entry in history when it opens home after sign-in', async () => {
    const replace = jasmine.createSpy('replace');
    (service as { pageLocation: unknown }).pageLocation = { replace };
    redirectTo.and.callThrough();

    await service.handleDeepLink('pawprints://callback?token=fresh-jwt');

    expect(replace).toHaveBeenCalledOnceWith('/tabs/home');
  });
});

describe('parseSignInCallback', () => {
  it('should read the token from callback links', () => {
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
      expect(parseSignInCallback(url)).withContext(url).toEqual({ token });
    }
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

    expect(parseSignInCallback('pawprints://callback?token=abc')).toEqual({ token: 'abc' });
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
      providers: [provideHttpClient(), provideHttpClientTesting()],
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
      providers: [provideHttpClient(), provideHttpClientTesting()],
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
