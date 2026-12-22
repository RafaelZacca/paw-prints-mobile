import { inject } from '@angular/core';
import { CanActivateFn, RedirectCommand, Router } from '@angular/router';
import { NavController } from '@ionic/angular/standalone';
import { AuthService } from '@services/auth.service';

/**
 * Keeps signed-in users off the login screen. It runs the start-up session
 * check (AuthService.restoreSession) before login renders, so a valid
 * session opens the home tab directly: as the only page in the stack and in
 * place of the login URL in history. Without one, or if the stored session
 * can't be read, login renders.
 */
export const guestGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const navCtrl = inject(NavController);

  if (!(await restoreSession(authService))) {
    return true;
  }

  // The redirect goes through the router, not NavController, so tell Ionic's
  // outlet that home becomes the root, without a transition.
  navCtrl.setDirection('root', false);
  return new RedirectCommand(router.parseUrl('/tabs/home'), { replaceUrl: true });
};

async function restoreSession(authService: AuthService): Promise<boolean> {
  try {
    return await authService.restoreSession();
  } catch (error) {
    // Never log the token itself: only the storage error is logged.
    console.error('Could not read the stored session; showing login', error);
    return false;
  }
}
