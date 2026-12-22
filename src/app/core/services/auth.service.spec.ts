import { TestBed } from '@angular/core/testing';
import { Preferences } from '@capacitor/preferences';

import { AuthService, parseSignInCallback } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let redirectTo: jasmine.Spy;
  let closeBrowser: jasmine.Spy;

  const storedToken = async () => (await Preferences.get({ key: 'access_token' })).value;

  beforeEach(async () => {
    await Preferences.remove({ key: 'access_token' });
    TestBed.configureTestingModule({});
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
