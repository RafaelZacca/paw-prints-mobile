import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { of, throwError } from 'rxjs';
import { User } from '@models/user.model';
import { UserService } from '@services/user.service';
import { AuthService } from '@services/auth.service';
import { AppLanguage } from '@shared/utils/app-language.utils';

import { ProfilePage } from './profile.page';
import { provideTestTranslations } from '../../core/testing/translate';

describe('ProfilePage', () => {
  const storageKey = 'CapacitorStorage.access_token';

  let component: ProfilePage;
  let fixture: ComponentFixture<ProfilePage>;
  let userService: jasmine.SpyObj<UserService>;
  let authService: jasmine.SpyObj<AuthService>;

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
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['signOut']);
    authService.signOut.and.resolveTo();

    TestBed.configureTestingModule({
      imports: [ProfilePage],
      providers: [
        ...provideTestTranslations(),
        provideIonicAngular(),
        { provide: UserService, useValue: userService },
        { provide: AuthService, useValue: authService },
      ],
    });

    fixture = TestBed.createComponent(ProfilePage);
    component = fixture.componentInstance;
  });

  /** Enters the tab as Ionic does. Karma doesn't fire Ionic lifecycle hooks. */
  const enter = () => {
    component.ionViewWillEnter();
    fixture.detectChanges();
  };

  const text = (): string => fixture.nativeElement.textContent;
  const petCount = (): string | undefined =>
    fixture.nativeElement.querySelector('.info-item:last-child span')?.textContent.trim();
  const signOutButton = (): HTMLElement | null =>
    fixture.nativeElement.querySelector('ion-button.sign-out-button');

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

      expect(() => enter()).not.toThrow();
      // Let any asynchronous storage change happen before checking.
      await new Promise((resolve) => setTimeout(resolve));

      // Only the auth interceptor ends a session, and only on a 401.
      expect(localStorage.getItem(storageKey)).toBe('stored-token');
      expect(component.user).toBeUndefined();
      expect(console.error).toHaveBeenCalled();
    });
  }

  it('should show the user and stay signed in when the profile loads', () => {
    enter();

    expect(component.user).toEqual(user);
  });

  it('should show the default avatar, which loads, when the profile has no image', async () => {
    enter();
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

    enter();
    const img: HTMLImageElement = fixture.nativeElement.querySelector('.profile-picture img');

    expect(img.getAttribute('src')).toBe(image);
  });

  it('should load the profile again on every entry and show the new pet count', () => {
    userService.getProfile.and.returnValues(of(user), of({ ...user, petQuantity: 3 }));

    enter();
    expect(petCount()).toBe('1');

    enter();

    expect(userService.getProfile).toHaveBeenCalledTimes(2);
    expect(petCount()).toBe('3');
  });

  it('should keep the shown profile when a refresh on entry fails', () => {
    spyOn(console, 'error');
    userService.getProfile.and.returnValues(
      of(user),
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );

    enter();
    enter();

    expect(userService.getProfile).toHaveBeenCalledTimes(2);
    expect(component.user).toEqual(user);
    expect(text()).toContain(user.email);
    expect(console.error).toHaveBeenCalledWith(
      'Failed to load profile',
      jasmine.any(HttpErrorResponse),
    );
  });

  it('should offer "Cerrar sesión" once the profile has loaded, and sign out when tapped', () => {
    enter();

    expect(signOutButton()?.textContent?.trim()).toBe('Cerrar sesión');

    signOutButton()?.click();

    expect(authService.signOut).toHaveBeenCalledTimes(1);
  });

  for (const status of [500, 0]) {
    it(`should still offer "Cerrar sesión" when the profile fails with status ${status}`, () => {
      spyOn(console, 'error');
      userService.getProfile.and.returnValue(throwError(() => new HttpErrorResponse({ status })));

      enter();

      expect(component.user).toBeUndefined();
      expect(signOutButton()?.textContent?.trim()).toBe('Cerrar sesión');

      signOutButton()?.click();

      expect(authService.signOut).toHaveBeenCalledTimes(1);
    });
  }
});

describe('ProfilePage text', () => {
  const user: User = {
    id: '1',
    email: 'owner@example.com',
    name: 'Owner',
    // Local noon, so the day is 5 March in every time zone.
    createdAt: new Date(2026, 2, 5, 12).toISOString(),
    petQuantity: 1,
  };

  const render = (lang: AppLanguage, profile: User = user): HTMLElement => {
    const userService = jasmine.createSpyObj<UserService>('UserService', ['getProfile']);
    userService.getProfile.and.returnValue(of(profile));
    TestBed.configureTestingModule({
      imports: [ProfilePage],
      providers: [
        ...provideTestTranslations(lang),
        provideIonicAngular(),
        { provide: UserService, useValue: userService },
        { provide: AuthService, useValue: jasmine.createSpyObj<AuthService>(['signOut']) },
      ],
    });
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.componentInstance.ionViewWillEnter();
    fixture.detectChanges();
    return fixture.nativeElement;
  };

  const lines = (host: HTMLElement) =>
    Array.from(host.querySelectorAll('.info-item span')).map((span) => span.textContent?.trim());

  it('should show the screen and the sign-up date in Spanish', () => {
    const host = render('es');

    expect(host.querySelector('h1')?.textContent).toBe('Perfil');
    expect(lines(host)).toContain('Desde 5 de marzo de 2026');
    expect(host.querySelector('.sign-out-button')?.textContent?.trim()).toBe('Cerrar sesión');
    expect(host.querySelector('.profile-picture img')?.getAttribute('alt')).toBe('Foto de perfil');
  });

  it('should show the screen and the sign-up date in English', () => {
    const host = render('en');

    expect(host.querySelector('h1')?.textContent).toBe('Profile');
    expect(lines(host)).toContain('Since March 5, 2026');
    expect(host.querySelector('.sign-out-button')?.textContent?.trim()).toBe('Sign out');
    expect(host.querySelector('.profile-picture img')?.getAttribute('alt')).toBe('Profile picture');
    // User data is shown as typed.
    expect(lines(host)).toContain('Owner');
  });

  it('should show a dash when there is no sign-up date', () => {
    const host = render('en', { ...user, createdAt: undefined } as unknown as User);

    expect(lines(host)[1]).toBe('-');
  });
});
