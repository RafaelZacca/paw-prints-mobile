import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NavController, provideIonicAngular } from '@ionic/angular/standalone';
import { AuthService } from '@services/auth.service';
import { LoginPage } from './login.page';

describe('LoginPage', () => {
  let component: LoginPage;
  let fixture: ComponentFixture<LoginPage>;
  let authService: jasmine.SpyObj<AuthService>;
  let navCtrl: jasmine.SpyObj<NavController>;

  const createPage = (sessionRestored: boolean) => {
    authService = jasmine.createSpyObj<AuthService>('AuthService', [
      'restoreSession',
      'loginWithGoogle',
    ]);
    authService.restoreSession.and.resolveTo(sessionRestored);
    authService.loginWithGoogle.and.resolveTo();
    navCtrl = jasmine.createSpyObj<NavController>('NavController', ['navigateRoot']);
    navCtrl.navigateRoot.and.resolveTo(true);

    TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        provideIonicAngular(),
        { provide: AuthService, useValue: authService },
        { provide: NavController, useValue: navCtrl },
      ],
    });

    fixture = TestBed.createComponent(LoginPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  it('should create', () => {
    createPage(false);

    expect(component).toBeTruthy();
  });

  it('should check the stored session once when it opens', () => {
    createPage(false);

    expect(authService.restoreSession).toHaveBeenCalledTimes(1);
  });

  it('should open the home tab as the new root when the session is valid', async () => {
    createPage(true);
    await fixture.whenStable();

    expect(navCtrl.navigateRoot).toHaveBeenCalledOnceWith('/tabs/home', { replaceUrl: true });
  });

  it('should stay on the login screen when there is no valid session', async () => {
    createPage(false);
    await fixture.whenStable();

    expect(navCtrl.navigateRoot).not.toHaveBeenCalled();
  });

  it('should start Google sign-in from the "Iniciar sesión" button', async () => {
    createPage(false);
    await fixture.whenStable();

    const button = fixture.debugElement
      .queryAll(By.css('ion-button'))
      .find((el) => (el.nativeElement as HTMLElement).textContent?.includes('Iniciar sesión'));
    button!.triggerEventHandler('click');
    await fixture.whenStable();

    expect(authService.loginWithGoogle).toHaveBeenCalledTimes(1);
  });
});
