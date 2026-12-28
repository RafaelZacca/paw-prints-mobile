import { TestBed, fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';
import {
  HttpClient,
  HttpInterceptorFn,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '@environments/environment';

import {
  RUNTIME_CONFIG_PATH,
  RUNTIME_CONFIG_TIMEOUT_MS,
  RuntimeConfigService,
  loadRuntimeConfig,
  normalizeApiUrl,
} from './runtime-config.service';

describe('normalizeApiUrl', () => {
  it('should keep a plain http(s) URL', () => {
    expect(normalizeApiUrl('http://localhost:3000')).toBe('http://localhost:3000');
    expect(normalizeApiUrl('https://api.example.com')).toBe('https://api.example.com');
  });

  it('should trim surrounding spaces', () => {
    expect(normalizeApiUrl('  http://x:3000  ')).toBe('http://x:3000');
  });

  it('should remove trailing slashes and keep a path prefix', () => {
    expect(normalizeApiUrl('http://x:3000/')).toBe('http://x:3000');
    expect(normalizeApiUrl('http://x:3000//')).toBe('http://x:3000');
    expect(normalizeApiUrl('http://x/api/')).toBe('http://x/api');
  });

  const unusable: [string, unknown][] = [
    ['a javascript: URL', 'javascript:alert(1)'],
    ['another scheme', 'ftp://x'],
    ['an empty string', ''],
    ['blank text', '   '],
    ['a number', 123],
    ['null', null],
    ['a URL without a scheme', 'localhost:3000'],
    ['text that is not a URL', 'not a url'],
    ['a URL with a query', 'http://x/?a=1'],
    ['a URL with a fragment', 'http://x/#a'],
    ['a URL with credentials', 'http://u:p@x'],
  ];

  for (const [description, value] of unusable) {
    it(`should refuse ${description}`, () => {
      expect(normalizeApiUrl(value)).toBeNull();
    });
  }
});

describe('RuntimeConfigService', () => {
  let service: RuntimeConfigService;
  let warn: jasmine.Spy;

  beforeEach(() => {
    service = TestBed.inject(RuntimeConfigService);
    warn = spyOn(console, 'warn');
  });

  it('should use the environment API URL before anything is applied', () => {
    expect(service.apiUrl).toBe(environment.apiUrl);
  });

  it('should use a valid apiUrl without its trailing slash', () => {
    service.apply({ apiUrl: 'http://other:9000/' });

    expect(service.apiUrl).toBe('http://other:9000');
    expect(warn).not.toHaveBeenCalled();
  });

  for (const config of [{}, null, 'http://other:9000', 42, undefined]) {
    it(`should change nothing and stay quiet for ${JSON.stringify(config)}`, () => {
      service.apply(config);

      expect(service.apiUrl).toBe(environment.apiUrl);
      expect(warn).not.toHaveBeenCalled();
    });
  }

  for (const apiUrl of [
    'javascript:alert(1)',
    'ftp://x',
    '',
    '   ',
    123,
    null,
    'localhost:3000',
    'http://x/?a=1',
    'http://x/#a',
    'http://u:p@x',
  ]) {
    it(`should keep the current URL and warn once for apiUrl ${JSON.stringify(apiUrl)}`, () => {
      service.apply({ apiUrl });

      expect(service.apiUrl).toBe(environment.apiUrl);
      expect(warn).toHaveBeenCalledOnceWith(
        'Ignoring the runtime config: apiUrl must be an http(s) URL.',
      );
    });
  }
});

describe('loadRuntimeConfig', () => {
  let httpTesting: HttpTestingController;
  let service: RuntimeConfigService;
  let warn: jasmine.Spy;
  let error: jasmine.Spy;
  let intercepted: jasmine.Spy;

  const load = () => TestBed.runInInjectionContext(() => loadRuntimeConfig());

  beforeEach(() => {
    intercepted = jasmine.createSpy('interceptor');
    const spyInterceptor: HttpInterceptorFn = (request, next) => {
      intercepted(request.url);
      return next(request);
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([spyInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    httpTesting = TestBed.inject(HttpTestingController);
    service = TestBed.inject(RuntimeConfigService);
    warn = spyOn(console, 'warn');
    error = spyOn(console, 'error');
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should fetch the runtime config and apply its apiUrl', async () => {
    const loaded = load();

    const request = httpTesting.expectOne(RUNTIME_CONFIG_PATH);
    expect(request.request.method).toBe('GET');
    request.flush({ apiUrl: 'http://localhost:3000' });
    await loaded;

    expect(service.apiUrl).toBe('http://localhost:3000');
  });

  it('should keep the environment URL quietly for the shipped empty config', async () => {
    const loaded = load();

    httpTesting.expectOne(RUNTIME_CONFIG_PATH).flush({});
    await loaded;

    expect(service.apiUrl).toBe(environment.apiUrl);
    expect(warn).not.toHaveBeenCalled();
  });

  it('should resolve and keep the environment URL when the file is missing', async () => {
    const loaded = load();

    httpTesting
      .expectOne(RUNTIME_CONFIG_PATH)
      .flush('Not found', { status: 404, statusText: 'Not Found' });
    await expectAsync(loaded).toBeResolved();

    expect(service.apiUrl).toBe(environment.apiUrl);
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it('should resolve and keep the environment URL on a network error', async () => {
    const loaded = load();

    httpTesting.expectOne(RUNTIME_CONFIG_PATH).error(new ProgressEvent('error'));
    await expectAsync(loaded).toBeResolved();

    expect(service.apiUrl).toBe(environment.apiUrl);
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it('should give up after the timeout and keep the environment URL', fakeAsync(() => {
    let settled = false;
    load().then(() => (settled = true));
    const request = httpTesting.expectOne(RUNTIME_CONFIG_PATH);

    tick(RUNTIME_CONFIG_TIMEOUT_MS);
    flushMicrotasks();

    expect(settled).toBeTrue();
    expect(request.cancelled).toBeTrue();
    expect(service.apiUrl).toBe(environment.apiUrl);
  }));

  it('should skip the interceptors, so no token goes with the request', async () => {
    const loaded = load();

    httpTesting.expectOne(RUNTIME_CONFIG_PATH).flush({});
    await loaded;

    expect(intercepted).not.toHaveBeenCalled();

    // The app's own client does go through them.
    TestBed.inject(HttpClient).get('pets').subscribe();
    httpTesting.expectOne('pets').flush([]);
    expect(intercepted).toHaveBeenCalledOnceWith('pets');
  });
});
