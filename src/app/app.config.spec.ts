import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { AuthService } from '@services/auth.service';
import { SignInNonceService } from '@services/sign-in-nonce.service';
import { RUNTIME_CONFIG_PATH } from '@services/runtime-config.service';

import { appConfig } from './app.config';

describe('appConfig', () => {
  let authService: jasmine.SpyObj<AuthService>;
  let signInNonce: jasmine.SpyObj<SignInNonceService>;
  let httpTesting: HttpTestingController;
  let configRequests: TestRequest[];

  beforeEach(() => {
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['listenForDeepLink']);
    signInNonce = jasmine.createSpyObj<SignInNonceService>('SignInNonceService', [
      'discardExpired',
    ]);
    signInNonce.discardExpired.and.resolveTo();

    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        provideHttpClientTesting(),
        { provide: AuthService, useValue: authService },
        { provide: SignInNonceService, useValue: signInNonce },
      ],
    });
    // Creating the injector runs the app initializers, as bootstrap does.
    TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);
    configRequests = httpTesting.match(RUNTIME_CONFIG_PATH);
    configRequests.forEach((request) => request.flush({}));
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should load the runtime configuration when the app starts', () => {
    expect(configRequests.length).toBe(1);
    expect(configRequests[0].request.method).toBe('GET');
  });

  it('should start listening for sign-in deep links when the app starts', () => {
    expect(authService.listenForDeepLink).toHaveBeenCalledTimes(1);
  });

  it('should discard an expired pending sign-in when the app starts', () => {
    expect(signInNonce.discardExpired).toHaveBeenCalledTimes(1);
  });
});
