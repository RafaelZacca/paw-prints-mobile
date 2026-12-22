import { TestBed } from '@angular/core/testing';
import { HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { Preferences } from '@capacitor/preferences';
import { firstValueFrom, of } from 'rxjs';

import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  const storageKey = 'CapacitorStorage.access_token';

  const interceptor: HttpInterceptorFn = (req, next) =>
    TestBed.runInInjectionContext(() => authInterceptor(req, next));

  const sendThroughInterceptor = async (): Promise<HttpRequest<unknown>> => {
    let sentRequest: HttpRequest<unknown> | undefined;
    const next = jasmine.createSpy('next').and.callFake((req: HttpRequest<unknown>) => {
      sentRequest = req;
      return of(new HttpResponse());
    });

    await firstValueFrom(interceptor(new HttpRequest('GET', '/users/me'), next));

    expect(next).toHaveBeenCalledTimes(1);
    return sentRequest!;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({});
    localStorage.removeItem(storageKey);
  });

  afterEach(() => {
    localStorage.removeItem(storageKey);
  });

  it('should be created', () => {
    expect(interceptor).toBeTruthy();
  });

  it('should add the bearer header from a token written under the legacy storage key', async () => {
    localStorage.setItem(storageKey, 'legacy-jwt');

    const req = await sendThroughInterceptor();

    expect(req.headers.get('Authorization')).toBe('Bearer legacy-jwt');
  });

  it('should store tokens set with Preferences under the same key and send them', async () => {
    await Preferences.set({ key: 'access_token', value: 'new-jwt' });

    expect(localStorage.getItem(storageKey)).toBe('new-jwt');
    const req = await sendThroughInterceptor();
    expect(req.headers.get('Authorization')).toBe('Bearer new-jwt');
  });

  it('should not add an Authorization header when no token is stored', async () => {
    const req = await sendThroughInterceptor();

    expect(req.headers.has('Authorization')).toBeFalse();
  });
});
