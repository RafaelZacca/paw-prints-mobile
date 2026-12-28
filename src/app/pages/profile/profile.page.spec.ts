import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { of, throwError } from 'rxjs';
import { User } from '@models/user.model';
import { UserService } from '@services/user.service';

import { ProfilePage } from './profile.page';

describe('ProfilePage', () => {
  const storageKey = 'CapacitorStorage.access_token';

  let component: ProfilePage;
  let fixture: ComponentFixture<ProfilePage>;
  let userService: jasmine.SpyObj<UserService>;

  const user: User = {
    id: '1',
    email: 'owner@example.com',
    name: 'Owner',
    createdAt: '2026-12-21T10:30:00.000Z',
    petQuantity: 1,
  };

  beforeEach(() => {
    userService = jasmine.createSpyObj<UserService>('UserService', ['getProfile']);
    userService.getProfile.and.returnValue(of(user));

    TestBed.configureTestingModule({
      imports: [ProfilePage],
      providers: [provideIonicAngular(), { provide: UserService, useValue: userService }],
    });

    fixture = TestBed.createComponent(ProfilePage);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    localStorage.removeItem(storageKey);
  });

  it('should create', () => {
    fixture.detectChanges();

    expect(component).toBeTruthy();
  });

  for (const status of [401, 500, 0]) {
    it(`should keep the stored token when the profile request fails with status ${status}`, async () => {
      localStorage.setItem(storageKey, 'stored-token');
      spyOn(console, 'error');
      userService.getProfile.and.returnValue(throwError(() => new HttpErrorResponse({ status })));

      expect(() => fixture.detectChanges()).not.toThrow();
      // Let any asynchronous storage change happen before checking.
      await new Promise((resolve) => setTimeout(resolve));

      // Only the auth interceptor ends a session, and only on a 401.
      expect(localStorage.getItem(storageKey)).toBe('stored-token');
      expect(component.user).toBeUndefined();
      expect(console.error).toHaveBeenCalled();
    });
  }

  it('should show the user and stay signed in when the profile loads', () => {
    fixture.detectChanges();

    expect(component.user).toEqual(user);
  });

  it('should show the default avatar, which loads, when the profile has no image', async () => {
    fixture.detectChanges();
    const img: HTMLImageElement = fixture.nativeElement.querySelector('.profile-picture img');

    expect(img.getAttribute('src')).toBe('assets/images/default-avatar.png');

    if (!img.complete) {
      await new Promise((resolve, reject) => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', reject, { once: true });
      });
    }
    expect(img.naturalWidth).toBeGreaterThan(0);
  });

  it("should show the user's own image when the profile has one", () => {
    const image = 'https://example.test/me.png';
    userService.getProfile.and.returnValue(of({ ...user, image }));

    fixture.detectChanges();
    const img: HTMLImageElement = fixture.nativeElement.querySelector('.profile-picture img');

    expect(img.getAttribute('src')).toBe(image);
  });
});
