import { HttpErrorResponse } from '@angular/common/http';

/**
 * True for an HTTP 401. The session handler has already ended the session, opened the login
 * screen and shown its own message for it, so a screen should not add an error of its own.
 */
export const isUnauthorized = (error: unknown): boolean =>
  error instanceof HttpErrorResponse && error.status === 401;
