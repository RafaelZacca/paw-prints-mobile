import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';

import { routes } from './app.routes';

describe('app routes', () => {
  const storageKey = 'CapacitorStorage.access_token';

  let router: Router;

  beforeEach(() => {
    localStorage.removeItem(storageKey);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideIonicAngular(),
      ],
    });
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    localStorage.removeItem(storageKey);
  });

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
    expect(await router.navigateByUrl('/tabs/home')).toBeTrue();
    expect(router.url).toBe('/tabs/home');
  });

  it('should keep the catch-all route last so it never hides a real route', () => {
    expect(routes[routes.length - 1]).toEqual({ path: '**', redirectTo: '/' });
    expect(routes.filter((route) => route.path === '**').length).toBe(1);
  });
});
