import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';

import { routes } from './app.routes';
import { authGuard } from '@guards/auth.guard';
import { guestGuard } from '@guards/guest.guard';
import { environment } from '@environments/environment';
import { expiredJwt, usableJwt } from './core/testing/jwt';
import { provideTestTranslations } from './core/testing/translate';

describe('app routes', () => {
  const storageKey = 'CapacitorStorage.access_token';
  const sessionCheckUrl = `${environment.apiUrl}/users/me`;

  let router: Router;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    localStorage.removeItem(storageKey);
    TestBed.configureTestingModule({
      providers: [
        ...provideTestTranslations(),
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideIonicAngular(),
      ],
    });
    router = TestBed.inject(Router);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    localStorage.removeItem(storageKey);
  });

  // The guard reads the stored session before it sends the check, which can take more than
  // one timer turn. Waits for the request (every 10 ms, for up to a second); if it never
  // comes, fails with expectOne's message.
  const sessionCheck = async (): Promise<TestRequest> => {
    for (let attempt = 0; attempt < 100; attempt++) {
      const requests = httpTesting.match(sessionCheckUrl);
      if (requests.length > 0) {
        expect(requests.length).withContext('session checks sent').toBe(1);
        return requests[0];
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    return httpTesting.expectOne(sessionCheckUrl);
  };

  it('should open the login page at the start URL', async () => {
    expect(await router.navigateByUrl('/')).toBeTrue();
    expect(router.url).toBe('/login');
  });

  for (const url of ['/home', '/tabs/unknown', '/does/not/exist']) {
    it(`should send the unknown URL ${url} to the start page`, async () => {
      expect(await router.navigateByUrl(url)).toBeTrue();
      expect(router.url).toBe('/login');
    });
  }

  it('should keep known URLs such as /tabs/home', async () => {
    localStorage.setItem(storageKey, usableJwt());

    expect(await router.navigateByUrl('/tabs/home')).toBeTrue();
    expect(router.url).toBe('/tabs/home');
  });

  const signedInUrls = [
    '/tabs/home',
    '/tabs/profile',
    '/tabs/info',
    '/pet-details/1',
    '/pet-creation',
    '/pet-details/1/medical-record-creation',
  ];

  for (const url of signedInUrls) {
    it(`should open login instead of ${url} when no session is stored`, async () => {
      spyOn(console, 'warn');

      await router.navigateByUrl(url);

      expect(router.url).toBe('/login');
      httpTesting.verify();
    });
  }

  it('should open login instead of a signed-in screen and remove an expired token', async () => {
    spyOn(console, 'warn');
    localStorage.setItem(storageKey, expiredJwt());

    await router.navigateByUrl('/pet-creation');

    expect(router.url).toBe('/login');
    expect(localStorage.getItem(storageKey)).toBeNull();
    httpTesting.verify();
  });

  for (const url of ['/tabs/home', '/pet-details/1']) {
    it(`should open ${url} with a usable session`, async () => {
      localStorage.setItem(storageKey, usableJwt());

      expect(await router.navigateByUrl(url)).toBeTrue();
      expect(router.url).toBe(url);
    });
  }

  for (const url of ['/', '/login']) {
    it(`should open the home tab instead of login at ${url} when the session is valid`, async () => {
      localStorage.setItem(storageKey, usableJwt());

      const navigation = router.navigateByUrl(url);
      (await sessionCheck()).flush({ id: 1 });
      await navigation;

      expect(router.url).toBe('/tabs/home');
    });
  }

  it('should keep login when the API rejects the stored session', async () => {
    spyOn(console, 'warn');
    localStorage.setItem(storageKey, usableJwt());

    const navigation = router.navigateByUrl('/login');
    (await sessionCheck()).flush(
      { message: 'Unauthorized' },
      { status: 401, statusText: 'Unauthorized' },
    );
    await navigation;

    expect(router.url).toBe('/login');
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('should check the session before login renders', () => {
    const login = routes.find((route) => route.path === 'login');

    expect(login?.canActivate).toEqual([guestGuard]);
  });

  it('should guard every signed-in route', () => {
    for (const path of [
      'tabs',
      'pet-details/:id',
      'pet-creation',
      'pet-details/:id/medical-record-creation',
    ]) {
      const route = routes.find((candidate) => candidate.path === path);
      expect(route?.canActivate).withContext(path).toEqual([authGuard]);
    }
  });

  it('should keep the catch-all route last so it never hides a real route', () => {
    expect(routes[routes.length - 1]).toEqual({ path: '**', redirectTo: '/' });
    expect(routes.filter((route) => route.path === '**').length).toBe(1);
  });
});
