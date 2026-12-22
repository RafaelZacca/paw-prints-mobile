import { Component } from '@angular/core';
import { IonContent, IonButton, NavController } from '@ionic/angular/standalone';
import { AuthService } from '@services/auth.service';
import { LoaderService } from '@services/loader.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: true,
  imports: [IonButton, IonContent],
})
export class LoginPage {
  constructor(
    private authService: AuthService,
    private loaderService: LoaderService,
    private navCtrl: NavController,
  ) {
    this.checkLoggedIn();
  }

  async login() {
    this.loaderService.show();

    try {
      await this.authService.loginWithGoogle();
      // No need to manually check success here - login result will be caught via deep link listener
    } catch (error) {
      console.error('Google login error:', error);
    } finally {
      this.loaderService.hide();
    }
  }

  /**
   * Opens the home tab when a stored session is still valid. Home becomes the
   * root and replaces the login entry in history, so back never returns here.
   */
  async checkLoggedIn() {
    if (await this.authService.restoreSession()) {
      await this.navCtrl.navigateRoot('/tabs/home', { replaceUrl: true });
    }
  }
}
