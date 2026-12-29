import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, Params, convertToParamMap } from '@angular/router';
import { NavController, ToastController } from '@ionic/angular/standalone';
import { of } from 'rxjs';
import {
  SIGN_IN_NONCE_KEY,
  SIGN_IN_NONCE_TTL_MS,
  SignInNonceService,
  createSignInNonce,
} from '@services/sign-in-nonce.service';
import { provideTestTranslations } from '../../../core/testing/translate';
import { CallbackPage } from './callback.page';

describe('CallbackPage', () => {
  const storageKey = 'CapacitorStorage.access_token';
  const nonceKey = `CapacitorStorage.${SIGN_IN_NONCE_KEY}`;

  let component: CallbackPage;
  let fixture: ComponentFixture<CallbackPage>;
  let navCtrl: jasmine.SpyObj<NavController>;
  let toastController: jasmine.SpyObj<ToastController>;
  let navigated: Promise<string>;

  /**
   * Starts a sign-in as the login page does, before the app left for the
   * sign-in page, and returns its nonce. The callback page then loads in a
   * fresh app over the same storage.
   */
  const startSignIn = () => new SignInNonceService().start();

  const open = (queryParams: Params) => {
    TestBed.configureTestingModule({
      imports: [CallbackPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { queryParamMap: of(convertToParamMap(queryParams)) },
        },
        { provide: NavController, useValue: navCtrl },
        { provide: ToastController, useValue: toastController },
        ...provideTestTranslations(),
      ],
    });

    fixture = TestBed.createComponent(CallbackPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  beforeEach(() => {
    localStorage.removeItem(storageKey);
    localStorage.removeItem(nonceKey);

    let resolveNavigation: (url: string) => void;
    navigated = new Promise((resolve) => (resolveNavigation = resolve));
    navCtrl = jasmine.createSpyObj<NavController>('NavController', ['navigateRoot']);
    navCtrl.navigateRoot.and.callFake((url) => {
      resolveNavigation(url.toString());
      return Promise.resolve(true);
    });
    const toast = jasmine.createSpyObj<HTMLIonToastElement>('toast', ['present']);
    toast.present.and.resolveTo();
    toastController = jasmine.createSpyObj<ToastController>('ToastController', ['create']);
    toastController.create.and.resolveTo(toast);
  });

  afterEach(() => {
    localStorage.removeItem(storageKey);
    localStorage.removeItem(nonceKey);
  });

  it('should create', async () => {
    open({ token: 'cb-jwt', nonce: await startSignIn() });
    await navigated;

    expect(component).toBeTruthy();
  });

  it('should store the token and open the home tab as the new root when the callback answers the sign-in', async () => {
    const nonce = await startSignIn();
    open({ token: 'cb-jwt', nonce });

    expect(await navigated).toBe('/tabs/home');
    expect(localStorage.getItem(storageKey)).toBe('cb-jwt');
    expect(localStorage.getItem(nonceKey)).toBeNull();
    expect(navCtrl.navigateRoot).toHaveBeenCalledOnceWith('/tabs/home', { replaceUrl: true });
    expect(toastController.create).not.toHaveBeenCalled();
  });

  describe('rejected callbacks', () => {
    const start = Date.UTC(2026, 0, 1);

    const cases: { name: string; params: (nonce: string) => Params }[] = [
      { name: 'carries no nonce', params: () => ({ token: 'cb-jwt' }) },
      {
        name: 'carries a different nonce',
        params: () => ({ token: 'cb-jwt', nonce: createSignInNonce() }),
      },
      {
        name: 'repeats the nonce',
        params: (nonce) => ({ token: 'cb-jwt', nonce: [nonce, nonce] }),
      },
      { name: 'carries no token', params: (nonce) => ({ nonce }) },
    ];

    /** Login replaces the callback in history, nothing is stored, and one toast explains it. */
    const expectRejected = async (tokenBefore: string | null) => {
      expect(await navigated).toBe('/login');
      expect(navCtrl.navigateRoot).toHaveBeenCalledOnceWith('/login', { replaceUrl: true });
      expect(localStorage.getItem(storageKey)).toBe(tokenBefore);
      expect(toastController.create).toHaveBeenCalledOnceWith({
        message: 'No pudimos iniciar tu sesión. Inténtalo de nuevo.',
        duration: 3000,
        position: 'bottom',
        color: 'medium',
      });
    };

    beforeEach(() => {
      spyOn(console, 'warn');
      jasmine.clock().install();
      jasmine.clock().mockDate(new Date(start));
    });

    afterEach(() => {
      jasmine.clock().uninstall();
    });

    for (const existing of [null, 'existing-session']) {
      const suffix = existing ? ', keeping the current session' : '';
      const signIn = () => existing && localStorage.setItem(storageKey, existing);

      for (const { name, params } of cases) {
        it(`should go to login and store nothing when the callback ${name}${suffix}`, async () => {
          signIn();
          const nonce = await startSignIn();
          open(params(nonce));

          await expectRejected(existing);
        });
      }

      it(`should go to login and store nothing when no sign-in is pending${suffix}`, async () => {
        signIn();
        open({ token: 'cb-jwt', nonce: createSignInNonce() });

        await expectRejected(existing);
      });

      it(`should go to login and store nothing when the sign-in is too old${suffix}`, async () => {
        signIn();
        const nonce = await startSignIn();
        jasmine.clock().tick(SIGN_IN_NONCE_TTL_MS + 1_000);
        open({ token: 'cb-jwt', nonce });

        await expectRejected(existing);
      });
    }
  });
});
