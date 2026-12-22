import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Params } from '@angular/router';
import { NavController } from '@ionic/angular/standalone';
import { of } from 'rxjs';
import { CallbackPage } from './callback.page';

describe('CallbackPage', () => {
  const storageKey = 'CapacitorStorage.access_token';

  let component: CallbackPage;
  let fixture: ComponentFixture<CallbackPage>;
  let navCtrl: jasmine.SpyObj<NavController>;
  let navigated: Promise<string>;

  const setUp = (queryParams: Params) => {
    let resolveNavigation: (url: string) => void;
    navigated = new Promise((resolve) => (resolveNavigation = resolve));
    navCtrl = jasmine.createSpyObj<NavController>('NavController', ['navigateRoot']);
    navCtrl.navigateRoot.and.callFake((url) => {
      resolveNavigation(url.toString());
      return Promise.resolve(true);
    });

    TestBed.configureTestingModule({
      imports: [CallbackPage],
      providers: [
        { provide: ActivatedRoute, useValue: { queryParams: of(queryParams) } },
        { provide: NavController, useValue: navCtrl },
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

  it('should store the token and open the home tab as the new root, replacing the callback in history', async () => {
    setUp({ token: 'cb-jwt' });

    expect(await navigated).toBe('/tabs/home');
    expect(localStorage.getItem(storageKey)).toBe('cb-jwt');
    expect(navCtrl.navigateRoot).toHaveBeenCalledOnceWith('/tabs/home', { replaceUrl: true });
  });

  it('should go to the login page and store nothing when there is no token', async () => {
    spyOn(console, 'error');
    setUp({});

    expect(await navigated).toBe('/login');
    expect(localStorage.getItem(storageKey)).toBeNull();
    expect(navCtrl.navigateRoot).toHaveBeenCalledOnceWith('/login', { replaceUrl: true });
  });
});
