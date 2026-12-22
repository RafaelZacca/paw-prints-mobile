import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import {
  ActivatedRouteSnapshot,
  GuardResult,
  RedirectCommand,
  Router,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { NavController } from '@ionic/angular/standalone';

import { authGuard } from './auth.guard';
import { expiredJwt, usableJwt } from '../testing/jwt';

describe('authGuard', () => {
  const storageKey = 'CapacitorStorage.access_token';

  let router: Router;
  let httpTesting: HttpTestingController;
  let navCtrl: jasmine.SpyObj<NavController>;

  const runGuard = () =>
    TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as Promise<GuardResult>;

  const expectRedirectToLogin = (result: GuardResult) => {
    expect(result).toEqual(jasmine.any(RedirectCommand));
    const redirect = result as RedirectCommand;
    expect(router.serializeUrl(redirect.redirectTo)).toBe('/login');
    expect(redirect.navigationBehaviorOptions?.replaceUrl).toBeTrue();
  };

  beforeEach(() => {
    localStorage.removeItem(storageKey);
    navCtrl = jasmine.createSpyObj<NavController>('NavController', ['setDirection']);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: NavController, useValue: navCtrl },
      ],
    });
    router = TestBed.inject(Router);
    httpTesting = TestBed.inject(HttpTestingController);
    spyOn(console, 'warn');
  });

  afterEach(() => {
    // The guard never asks the API.
    httpTesting.verify();
    localStorage.removeItem(storageKey);
  });

  it('should send a user without a stored token to login', async () => {
    expectRedirectToLogin(await runGuard());
  });

  for (const [kind, token] of [
    ['an expired token', expiredJwt()],
    ['a token that is not a JWT', 'not-a-jwt'],
  ]) {
    it(`should remove ${kind} and send the user to login`, async () => {
      localStorage.setItem(storageKey, token);

      expectRedirectToLogin(await runGuard());
      expect(localStorage.getItem(storageKey)).toBeNull();
    });

    it(`should never log ${kind}`, async () => {
      const spies = [spyOn(console, 'log'), console.warn as jasmine.Spy, spyOn(console, 'error')];
      localStorage.setItem(storageKey, token);

      await runGuard();

      for (const spy of spies) {
        for (const args of spy.calls.allArgs()) {
          expect(args.join(' ')).not.toContain(token);
        }
      }
    });
  }

  it('should make login the root of the stack without a transition when it redirects', async () => {
    await runGuard();

    expect(navCtrl.setDirection).toHaveBeenCalledOnceWith('root', false);
  });

  it('should let a usable session through and keep its token', async () => {
    const token = usableJwt();
    localStorage.setItem(storageKey, token);

    expect(await runGuard()).toBeTrue();
    expect(localStorage.getItem(storageKey)).toBe(token);
    expect(navCtrl.setDirection).not.toHaveBeenCalled();
  });
});
