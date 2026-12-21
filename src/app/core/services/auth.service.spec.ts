import { TestBed } from '@angular/core/testing';
import { Preferences } from '@capacitor/preferences';

import { AuthService } from './auth.service';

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

    expect(await storedToken()).toBeNull();
    expect(redirectTo).not.toHaveBeenCalled();
  });

  it('should ignore links that are not the sign-in callback', async () => {
    await service.handleDeepLink('pawprints://other?token=abc');
    await service.handleDeepLink('https://example.com/?token=abc');

    expect(await storedToken()).toBeNull();
    expect(closeBrowser).not.toHaveBeenCalled();
    expect(redirectTo).not.toHaveBeenCalled();
  });
});
