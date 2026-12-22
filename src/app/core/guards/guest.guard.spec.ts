import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  GuardResult,
  RedirectCommand,
  Router,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { NavController } from '@ionic/angular/standalone';
import { AuthService } from '@services/auth.service';

import { guestGuard } from './guest.guard';

describe('guestGuard', () => {
  let router: Router;
  let authService: jasmine.SpyObj<AuthService>;
  let navCtrl: jasmine.SpyObj<NavController>;

  const runGuard = () =>
    TestBed.runInInjectionContext(() =>
      guestGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as Promise<GuardResult>;

  beforeEach(() => {
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['restoreSession']);
    navCtrl = jasmine.createSpyObj<NavController>('NavController', ['setDirection']);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authService },
        { provide: NavController, useValue: navCtrl },
      ],
    });
    router = TestBed.inject(Router);
  });

  it('should open the home tab in place of login when the session is restored', async () => {
    authService.restoreSession.and.resolveTo(true);

    const result = await runGuard();

    expect(result).toEqual(jasmine.any(RedirectCommand));
    const redirect = result as RedirectCommand;
    expect(router.serializeUrl(redirect.redirectTo)).toBe('/tabs/home');
    expect(redirect.navigationBehaviorOptions?.replaceUrl).toBeTrue();
    expect(authService.restoreSession).toHaveBeenCalledTimes(1);
  });

  it('should make home the root of the stack without a transition when it redirects', async () => {
    authService.restoreSession.and.resolveTo(true);

    await runGuard();

    expect(navCtrl.setDirection).toHaveBeenCalledOnceWith('root', false);
  });

  it('should let login render when there is no valid session', async () => {
    authService.restoreSession.and.resolveTo(false);

    expect(await runGuard()).toBeTrue();
    expect(authService.restoreSession).toHaveBeenCalledTimes(1);
    expect(navCtrl.setDirection).not.toHaveBeenCalled();
  });

  it('should let login render when the stored session cannot be read', async () => {
    const error = spyOn(console, 'error');
    authService.restoreSession.and.rejectWith(new Error('storage unavailable'));

    expect(await runGuard()).toBeTrue();
    expect(navCtrl.setDirection).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledOnceWith(
      'Could not read the stored session; showing login',
      jasmine.any(Error),
    );
  });
});
