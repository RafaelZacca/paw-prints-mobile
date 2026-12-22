import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { from, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { Preferences } from '@capacitor/preferences';
import { AuthService, SESSION_CHECK } from '@services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);

  return from(Preferences.get({ key: 'access_token' })).pipe(
    switchMap((tokenResult) => {
      const token = tokenResult.value;

      const sentRequest = token
        ? req.clone({
            setHeaders: {
              Authorization: `Bearer ${token}`,
            },
          })
        : req;

      return next(sentRequest).pipe(
        catchError((error: unknown) => {
          // A 401 ends the session this request was sent with. Passing that token,
          // not whatever is stored now, keeps a late 401 from ending a newer session.
          if (
            token &&
            error instanceof HttpErrorResponse &&
            error.status === 401 &&
            !req.context.get(SESSION_CHECK)
          ) {
            void authService.endSession(token);
          }
          return throwError(() => error);
        }),
      );
    }),
  );
};
