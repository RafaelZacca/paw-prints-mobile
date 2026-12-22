import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { NavController } from '@ionic/angular/standalone';
import { Preferences } from '@capacitor/preferences';

@Component({
  selector: 'app-callback',
  templateUrl: './callback.page.html',
  styleUrls: ['./callback.page.scss'],
})
export class CallbackPage implements OnInit {
  constructor(
    private route: ActivatedRoute,
    private navCtrl: NavController,
  ) {}

  async ngOnInit() {
    this.route.queryParams.subscribe(async (params) => {
      const token = params['token'];

      if (token) {
        await Preferences.set({ key: 'access_token', value: token });

        // Home becomes the root and replaces the callback entry in history,
        // so back from home never returns to the callback.
        this.navCtrl.navigateRoot('/tabs/home', { replaceUrl: true });
      } else {
        console.error('No token found in callback');
        this.navCtrl.navigateRoot('/login', { replaceUrl: true });
      }
    });
  }
}
