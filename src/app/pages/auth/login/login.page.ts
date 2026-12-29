import { Component } from '@angular/core';
import { IonContent, IonButton } from '@ionic/angular/standalone';
import { AuthService } from '@services/auth.service';
import { LoaderService } from '@services/loader.service';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: true,
  imports: [IonButton, IonContent, TranslatePipe],
})
export class LoginPage {
  constructor(
    private authService: AuthService,
    private loaderService: LoaderService,
  ) {}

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
}
