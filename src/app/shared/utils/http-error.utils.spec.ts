import { HttpErrorResponse } from '@angular/common/http';
import { isUnauthorized } from './http-error.utils';

describe('isUnauthorized', () => {
  it('should be true for an HTTP 401', () => {
    expect(isUnauthorized(new HttpErrorResponse({ status: 401 }))).toBeTrue();
  });

  for (const status of [400, 403, 404, 500, 0]) {
    it(`should be false for an HTTP ${status}`, () => {
      expect(isUnauthorized(new HttpErrorResponse({ status }))).toBeFalse();
    });
  }

  const others: { name: string; error: unknown }[] = [
    { name: 'a plain Error', error: new Error('Unauthorized') },
    { name: 'null', error: null },
    { name: 'an object that only looks like a 401', error: { status: 401 } },
  ];

  for (const { name, error } of others) {
    it(`should be false for ${name}`, () => {
      expect(isUnauthorized(error)).toBeFalse();
    });
  }
});
