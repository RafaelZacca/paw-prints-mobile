import { Component } from '@angular/core';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { User } from '@models/user.model';
import { UserService } from '@services/user.service';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  standalone: true,
  imports: [IonIcon, IonContent, CommonModule],
})
export class ProfilePage {
  public user: User | undefined = undefined;
  public defaultAvatar = 'assets/images/default-avatar.png';

  constructor(private userService: UserService) {}

  /** Runs on every entry to the tab, the first included. */
  ionViewWillEnter() {
    this.loadProfile();
  }

  loadProfile() {
    this.userService.getProfile().subscribe({
      next: (user) => {
        this.user = user;
      },
      error: (error) => {
        // A 401 ends the session centrally (auth interceptor); other errors keep it.
        console.error('Failed to load profile', error);
      },
    });
  }
}
