import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

export const authGuard: CanActivateFn = async (route, state) => {
  const router = inject(Router);

  const tokenResult = await Preferences.get({ key: 'access_token' });
  const token = tokenResult.value;

  if (token) {
    return true;
  } else {
    return router.parseUrl('/login');
  }
};
