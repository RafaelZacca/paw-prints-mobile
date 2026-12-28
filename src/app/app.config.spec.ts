import { TestBed } from '@angular/core/testing';
import { AuthService } from '@services/auth.service';
import { SignInNonceService } from '@services/sign-in-nonce.service';

import { appConfig } from './app.config';

describe('appConfig', () => {
  let authService: jasmine.SpyObj<AuthService>;
  let signInNonce: jasmine.SpyObj<SignInNonceService>;

  beforeEach(() => {
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['listenForDeepLink']);
    signInNonce = jasmine.createSpyObj<SignInNonceService>('SignInNonceService', [
      'discardExpired',
    ]);
    signInNonce.discardExpired.and.resolveTo();

    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        { provide: AuthService, useValue: authService },
        { provide: SignInNonceService, useValue: signInNonce },
      ],
    });
    // Creating the injector runs the app initializers, as bootstrap does.
    TestBed.inject(AuthService);
  });

  it('should start listening for sign-in deep links when the app starts', () => {
    expect(authService.listenForDeepLink).toHaveBeenCalledTimes(1);
  });

  it('should discard an expired pending sign-in when the app starts', () => {
    expect(signInNonce.discardExpired).toHaveBeenCalledTimes(1);
  });
});
