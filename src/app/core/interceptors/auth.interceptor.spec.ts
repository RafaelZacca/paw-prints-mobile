import { TestBed } from '@angular/core/testing';
import {
  HttpContext,
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { Preferences } from '@capacitor/preferences';
import { AuthService, SESSION_CHECK } from '@services/auth.service';
import { firstValueFrom, of, throwError } from 'rxjs';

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

  let authService: jasmine.SpyObj<AuthService>;

  beforeEach(() => {
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['endSession']);
    authService.endSession.and.resolveTo();
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: authService }],
    });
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

  describe('when the API answers with an error', () => {
    const failWith = (status: number) =>
      jasmine
        .createSpy('next')
        .and.callFake(() => throwError(() => new HttpErrorResponse({ status, url: '/pets' })));

    /** Sends a request whose answer is the given error, and returns what the caller gets. */
    const sendFailing = async (status: number, req = new HttpRequest('GET', '/pets')) => {
      const next = failWith(status);
      try {
        await firstValueFrom(interceptor(req, next));
      } catch (error) {
        return error;
      }
      throw new Error('The request should have failed');
    };

    it('should end the session it sent on a 401 and still pass the error to the caller', async () => {
      localStorage.setItem(storageKey, 'rejected-jwt');

      const error = await sendFailing(401);

      expect(authService.endSession).toHaveBeenCalledOnceWith('rejected-jwt');
      expect(error).toEqual(jasmine.any(HttpErrorResponse));
      expect((error as HttpErrorResponse).status).toBe(401);
    });

    it('should report the token the request was sent with, not the one stored when the 401 arrives', async () => {
      localStorage.setItem(storageKey, 'rejected-jwt');
      const next = jasmine.createSpy('next').and.callFake(() => {
        // A new sign-in stores its token while the old request is still in flight.
        localStorage.setItem(storageKey, 'newer-jwt');
        return throwError(() => new HttpErrorResponse({ status: 401, url: '/pets' }));
      });

      await firstValueFrom(interceptor(new HttpRequest('GET', '/pets'), next)).catch(
        () => undefined,
      );

      expect(authService.endSession).toHaveBeenCalledOnceWith('rejected-jwt');
    });

    it('should report every concurrent 401 (the service ends the session once)', async () => {
      localStorage.setItem(storageKey, 'rejected-jwt');
      const next = failWith(401);

      const send = () =>
        firstValueFrom(interceptor(new HttpRequest('GET', '/pets'), next)).catch(() => undefined);
      await Promise.all([send(), send()]);

      expect(authService.endSession.calls.allArgs()).toEqual([['rejected-jwt'], ['rejected-jwt']]);
    });

    for (const status of [0, 403, 404, 500, 503, 504]) {
      it(`should keep the session and pass the error on for status ${status}`, async () => {
        localStorage.setItem(storageKey, 'kept-jwt');

        const error = await sendFailing(status);

        expect(authService.endSession).not.toHaveBeenCalled();
        expect((error as HttpErrorResponse).status).toBe(status);
      });
    }

    it('should not end anything for a 401 to a request sent without a token', async () => {
      const error = await sendFailing(401);

      expect(authService.endSession).not.toHaveBeenCalled();
      expect((error as HttpErrorResponse).status).toBe(401);
    });

    it('should leave the 401 of the start-up session check to that check', async () => {
      localStorage.setItem(storageKey, 'rejected-jwt');
      const req = new HttpRequest('GET', '/users/me', {
        context: new HttpContext().set(SESSION_CHECK, true),
      });

      const error = await sendFailing(401, req);

      expect(authService.endSession).not.toHaveBeenCalled();
      expect((error as HttpErrorResponse).status).toBe(401);
    });
  });
});
