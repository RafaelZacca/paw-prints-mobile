import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { AuthService } from '@services/auth.service';
import { LoginPage } from './login.page';

describe('LoginPage', () => {
  let component: LoginPage;
  let fixture: ComponentFixture<LoginPage>;
  let authService: jasmine.SpyObj<AuthService>;

  beforeEach(() => {
    authService = jasmine.createSpyObj<AuthService>('AuthService', [
      'restoreSession',
      'loginWithGoogle',
    ]);
    authService.restoreSession.and.resolveTo(false);
    authService.loginWithGoogle.and.resolveTo();

    TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [provideIonicAngular(), { provide: AuthService, useValue: authService }],
    });

    fixture = TestBed.createComponent(LoginPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should not check the session itself (the route guard does)', async () => {
    await fixture.whenStable();

    expect(authService.restoreSession).not.toHaveBeenCalled();
  });

  it('should start Google sign-in from the "Iniciar sesión" button', async () => {
    await fixture.whenStable();

    const button = fixture.debugElement
      .queryAll(By.css('ion-button'))
      .find((el) => (el.nativeElement as HTMLElement).textContent?.includes('Iniciar sesión'));
    button!.triggerEventHandler('click');
    await fixture.whenStable();

    expect(authService.loginWithGoogle).toHaveBeenCalledTimes(1);
  });
});
