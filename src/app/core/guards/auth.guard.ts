import { inject } from '@angular/core';
import { CanActivateFn, RedirectCommand, Router } from '@angular/router';
import { NavController } from '@ionic/angular/standalone';
import { AuthService } from '@services/auth.service';

/**
 * Guards the signed-in screens. Without a usable stored session (see
 * AuthService.hasUsableSession) it opens the login screen instead, as the
 * only page in the stack and in place of the refused URL in history, so back
 * never returns to the refused screen. No request is sent. If the stored
 * session can't be read, the user is treated as signed out.
 */
export const authGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const navCtrl = inject(NavController);

  if (await hasUsableSession(authService)) {
    return true;
  }

  // The redirect goes through the router, not NavController, so tell Ionic's
  // outlet that login becomes the root, without a transition.
  navCtrl.setDirection('root', false);
  return new RedirectCommand(router.parseUrl('/login'), { replaceUrl: true });
};

async function hasUsableSession(authService: AuthService): Promise<boolean> {
  try {
    return await authService.hasUsableSession();
  } catch (error) {
    // Never log the token itself: only the storage error is logged.
    console.error('Could not read the stored session; opening login', error);
    return false;
  }
}
