import { TestBed } from '@angular/core/testing';
import { AuthService } from '@services/auth.service';

import { appConfig } from './app.config';

describe('appConfig', () => {
  it('should start listening for sign-in deep links when the app starts', () => {
    const authService = jasmine.createSpyObj<AuthService>('AuthService', ['listenForDeepLink']);

    TestBed.configureTestingModule({
      providers: [...appConfig.providers, { provide: AuthService, useValue: authService }],
    });
    // Creating the injector runs the app initializers, as bootstrap does.
    TestBed.inject(AuthService);

    expect(authService.listenForDeepLink).toHaveBeenCalledTimes(1);
  });
});
