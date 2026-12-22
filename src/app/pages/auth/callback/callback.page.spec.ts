import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { of } from 'rxjs';
import { CallbackPage } from './callback.page';

describe('CallbackPage', () => {
  const storageKey = 'CapacitorStorage.access_token';

  let component: CallbackPage;
  let fixture: ComponentFixture<CallbackPage>;
  let router: jasmine.SpyObj<Router>;
  let navigated: Promise<string>;

  const setUp = (queryParams: Params) => {
    let resolveNavigation: (url: string) => void;
    navigated = new Promise((resolve) => (resolveNavigation = resolve));
    router = jasmine.createSpyObj<Router>('Router', ['navigateByUrl']);
    router.navigateByUrl.and.callFake((url) => {
      resolveNavigation(url.toString());
      return Promise.resolve(true);
    });

    TestBed.configureTestingModule({
      imports: [CallbackPage],
      providers: [
        { provide: ActivatedRoute, useValue: { queryParams: of(queryParams) } },
        { provide: Router, useValue: router },
      ],
    });

    fixture = TestBed.createComponent(CallbackPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  beforeEach(() => {
    localStorage.removeItem(storageKey);
  });

  afterEach(() => {
    localStorage.removeItem(storageKey);
  });

  it('should create', async () => {
    setUp({ token: 'cb-jwt' });
    await navigated;

    expect(component).toBeTruthy();
  });

  it('should store the token and go to the home tab', async () => {
    setUp({ token: 'cb-jwt' });

    expect(await navigated).toBe('/tabs/home');
    expect(localStorage.getItem(storageKey)).toBe('cb-jwt');
    expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/tabs/home');
  });

  it('should go to the login page and store nothing when there is no token', async () => {
    spyOn(console, 'error');
    setUp({});

    expect(await navigated).toBe('/login');
    expect(localStorage.getItem(storageKey)).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/login');
  });
});
