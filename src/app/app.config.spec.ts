import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { AuthService } from '@services/auth.service';
import { SignInNonceService } from '@services/sign-in-nonce.service';
import { RUNTIME_CONFIG_PATH } from '@services/runtime-config.service';
import { APP_LANGUAGE, TRANSLATIONS_PATH } from '@services/translation-loader';
import { AppLanguage } from '@shared/utils/app-language.utils';

import { appConfig } from './app.config';

describe('appConfig', () => {
  let authService: jasmine.SpyObj<AuthService>;
  let signInNonce: jasmine.SpyObj<SignInNonceService>;
  let httpTesting: HttpTestingController;
  let configRequests: TestRequest[];
  let translationRequests: TestRequest[];
  let initialLang: string;

  const start = (lang: AppLanguage) => {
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
        { provide: APP_LANGUAGE, useValue: lang },
      ],
    });
    // Creating the injector runs the app initializers, as bootstrap does.
    TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);
    configRequests = httpTesting.match(RUNTIME_CONFIG_PATH);
    configRequests.forEach((request) => request.flush({}));
    translationRequests = httpTesting.match((request) => request.url.startsWith(TRANSLATIONS_PATH));
    translationRequests.forEach((request) => request.flush({}));
  };

  beforeEach(() => {
    initialLang = document.documentElement.lang;
  });

  afterEach(() => {
    httpTesting.verify();
    document.documentElement.lang = initialLang;
  });

  describe('in Spanish', () => {
    beforeEach(() => start('es'));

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

    it('should load the Spanish translations once when the app starts', () => {
      expect(translationRequests.map((request) => request.request.url)).toEqual([
        `${TRANSLATIONS_PATH}es.json`,
      ]);
      expect(document.documentElement.lang).toBe('es');
    });

    it('should format dates in es', () => {
      expect(TestBed.inject(LOCALE_ID)).toBe('es');
    });
  });

  describe('in English', () => {
    beforeEach(() => start('en'));

    it('should load the English translations once when the app starts', () => {
      expect(translationRequests.map((request) => request.request.url)).toEqual([
        `${TRANSLATIONS_PATH}en.json`,
      ]);
      expect(document.documentElement.lang).toBe('en');
    });

    it('should format dates in en-US', () => {
      expect(TestBed.inject(LOCALE_ID)).toBe('en-US');
    });
  });
});
