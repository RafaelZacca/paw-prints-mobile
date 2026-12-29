import { TestBed, fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';
import { HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';
import { AppLanguage } from '@shared/utils/app-language.utils';

import {
  APP_LANGUAGE,
  TRANSLATIONS_PATH,
  TRANSLATIONS_TIMEOUT_MS,
  loadTranslations,
} from './translation-loader';

describe('APP_LANGUAGE', () => {
  it('should be chosen once per run, from the device language', () => {
    const languages = spyOnProperty(navigator, 'languages').and.returnValue(['en-US']);

    const first = TestBed.inject(APP_LANGUAGE);
    languages.and.returnValue(['es-ES']);
    const second = TestBed.inject(APP_LANGUAGE);

    expect(first).toBe('en');
    expect(second).toBe('en');
  });

  it('should pick Spanish on a Spanish device', () => {
    spyOnProperty(navigator, 'languages').and.returnValue(['es-AR']);

    expect(TestBed.inject(APP_LANGUAGE)).toBe('es');
  });
});

describe('loadTranslations', () => {
  let httpTesting: HttpTestingController;
  let intercepted: jasmine.Spy;
  let error: jasmine.Spy;
  let initialLang: string;

  const load = () => TestBed.runInInjectionContext(() => loadTranslations());

  const setUp = (lang: AppLanguage) => {
    intercepted = jasmine.createSpy('interceptor');
    const spyInterceptor: HttpInterceptorFn = (request, next) => {
      intercepted(request.url);
      return next(request);
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([spyInterceptor])),
        provideHttpClientTesting(),
        provideTranslateService({
          loader: provideTranslateHttpLoader({
            prefix: TRANSLATIONS_PATH,
            suffix: '.json',
            useHttpBackend: true,
          }),
        }),
        { provide: APP_LANGUAGE, useValue: lang },
      ],
    });
    httpTesting = TestBed.inject(HttpTestingController);
    error = spyOn(console, 'error');
  };

  beforeEach(() => {
    initialLang = document.documentElement.lang;
  });

  afterEach(() => {
    httpTesting.verify();
    document.documentElement.lang = initialLang;
  });

  for (const [lang, text] of [
    ['en', 'Home'],
    ['es', 'Inicio'],
  ] as [AppLanguage, string][]) {
    it(`should load ${lang}.json and set the page language to ${lang}`, async () => {
      setUp(lang);
      const loaded = load();

      const request = httpTesting.expectOne(`${TRANSLATIONS_PATH}${lang}.json`);
      expect(request.request.method).toBe('GET');
      expect(document.documentElement.lang).toBe(lang);
      request.flush({ tabs: { home: text } });
      await loaded;

      const translate = TestBed.inject(TranslateService);
      expect(translate.getCurrentLang()).toBe(lang);
      expect(translate.instant('tabs.home')).toBe(text);
      expect(error).not.toHaveBeenCalled();
    });
  }

  it('should resolve when the file is missing, with the loader reporting it', async () => {
    setUp('en');
    const warn = spyOn(console, 'warn');
    const loaded = load();

    httpTesting
      .expectOne(`${TRANSLATIONS_PATH}en.json`)
      .flush('Not found', { status: 404, statusText: 'Not Found' });
    await expectAsync(loaded).toBeResolved();

    expect(warn).toHaveBeenCalled();
    expect(TestBed.inject(TranslateService).instant('tabs.home')).toBe('tabs.home');
    expect(document.documentElement.lang).toBe('en');
  });

  it('should give up after the timeout so the app still starts', fakeAsync(() => {
    setUp('es');
    let settled = false;
    load().then(() => (settled = true));
    const request = httpTesting.expectOne(`${TRANSLATIONS_PATH}es.json`);

    tick(TRANSLATIONS_TIMEOUT_MS - 1);
    flushMicrotasks();
    expect(settled).toBeFalse();

    tick(1);
    flushMicrotasks();

    expect(settled).toBeTrue();
    expect(error).toHaveBeenCalledOnceWith(
      'Could not load the es translations',
      jasmine.anything(),
    );

    // A file that arrives late is still used.
    request.flush({ tabs: { home: 'Inicio' } });
    expect(TestBed.inject(TranslateService).instant('tabs.home')).toBe('Inicio');
  }));

  it('should skip the interceptors, so no token goes with the request', async () => {
    setUp('en');
    localStorage.setItem('CapacitorStorage.access_token', 'stored-token');
    try {
      const loaded = load();

      const request = httpTesting.expectOne(`${TRANSLATIONS_PATH}en.json`);
      expect(request.request.headers.has('Authorization')).toBeFalse();
      request.flush({});
      await loaded;

      expect(intercepted).not.toHaveBeenCalled();
    } finally {
      localStorage.removeItem('CapacitorStorage.access_token');
    }
  });
});
