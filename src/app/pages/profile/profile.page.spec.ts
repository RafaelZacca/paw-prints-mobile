import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { of, throwError } from 'rxjs';
import { User } from '@models/user.model';
import { UserService } from '@services/user.service';

import { ProfilePage } from './profile.page';

describe('ProfilePage', () => {
  let component: ProfilePage;
  let fixture: ComponentFixture<ProfilePage>;
  let userService: jasmine.SpyObj<UserService>;
  let logoutSpy: jasmine.Spy;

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
    // The real logout() sets window.location.href, which would reload the Karma page.
    logoutSpy = spyOn(ProfilePage.prototype, 'logout').and.resolveTo();

    TestBed.configureTestingModule({
      imports: [ProfilePage],
      providers: [provideIonicAngular(), { provide: UserService, useValue: userService }],
    });

    fixture = TestBed.createComponent(ProfilePage);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();

    expect(component).toBeTruthy();
  });

  it('should log out when the profile request fails with 401', () => {
    spyOn(console, 'error');
    userService.getProfile.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 401, statusText: 'Unauthorized' })),
    );

    fixture.detectChanges();

    expect(logoutSpy).toHaveBeenCalledTimes(1);
    expect(component.user).toBeUndefined();
  });

  it('should show the user and stay signed in when the profile loads', () => {
    fixture.detectChanges();

    expect(logoutSpy).not.toHaveBeenCalled();
    expect(component.user).toEqual(user);
  });
});
