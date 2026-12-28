import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { NavController } from '@ionic/angular/standalone';
import { firstValueFrom } from 'rxjs';
import { AuthService, readSignInCallback } from '@services/auth.service';

@Component({
  selector: 'app-callback',
  templateUrl: './callback.page.html',
  styleUrls: ['./callback.page.scss'],
})
export class CallbackPage implements OnInit {
  constructor(
    private route: ActivatedRoute,
    private navCtrl: NavController,
    private authService: AuthService,
  ) {}

  async ngOnInit() {
    const params = await firstValueFrom(this.route.queryParamMap);

    // The next page becomes the root and replaces the callback entry in
    // history, so back never returns to the callback and its token.
    if (await this.authService.acceptSignIn(readSignInCallback(params))) {
      this.navCtrl.navigateRoot('/tabs/home', { replaceUrl: true });
    } else {
      // The rejection is already explained by a toast. A signed-in user is
      // sent on from login to home by the guest guard.
      this.navCtrl.navigateRoot('/login', { replaceUrl: true });
    }
  }
}
