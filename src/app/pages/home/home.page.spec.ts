import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { RouteReuseStrategy, Router, provideRouter } from '@angular/router';
import {
  IonApp,
  IonContent,
  IonRouterOutlet,
  IonicRouteStrategy,
  provideIonicAngular,
} from '@ionic/angular/standalone';
import { environment } from '@environments/environment';
import { TabsComponent } from '@components/tabs/tabs.component';
import { Pet } from '@models/pet.model';
import { PetTypes } from '@shared/enums/pet-types.enum';
import { HomePage } from './home.page';
import { provideTestTranslations } from '../../core/testing/translate';

// The app's outlet layout: Inicio inside the tabs, the tabs and the other pages in the root outlet.
@Component({
  template: '<ion-app><ion-router-outlet></ion-router-outlet></ion-app>',
  imports: [IonApp, IonRouterOutlet],
})
class TestRootComponent {}

@Component({ template: '<ion-content>Another page</ion-content>', imports: [IonContent] })
class OtherPage {}

describe('HomePage', () => {
  const petsUrl = `${environment.apiUrl}/pets`;
  const rex = { id: '1', name: 'Rex', breed: 'Labrador', type: PetTypes.DOG } as Pet;
  const luna = { id: '2', name: 'Luna', breed: 'Siamés', type: PetTypes.CAT } as Pet;

  let fixture: ComponentFixture<TestRootComponent>;
  let router: Router;
  let location: Location;
  let httpTesting: HttpTestingController;

  // Lets the router and both outlets finish their page transitions, so that late requests count.
  const settle = async () => {
    for (let round = 0; round < 3; round++) {
      fixture.detectChanges();
      await fixture.whenStable();
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }
  };

  const goTo = async (url: string) => {
    await router.navigateByUrl(url);
    await settle();
  };

  // Opens Inicio with Rex listed. The first-visit request count has its own test.
  const openInicio = async () => {
    await goTo('/tabs/home');
    httpTesting.match(petsUrl).forEach((request) => request.flush([rex]));
    await settle();
  };

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [TestRootComponent],
      providers: [
        ...provideTestTranslations(),
        { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
        provideIonicAngular({ animated: false }),
        provideRouter([
          {
            path: 'tabs',
            component: TabsComponent,
            children: [
              { path: 'home', component: HomePage },
              { path: 'profile', component: OtherPage },
            ],
          },
          { path: 'pet-creation', component: OtherPage },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    router = TestBed.inject(Router);
    location = TestBed.inject(Location);
    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TestRootComponent);
    fixture.detectChanges();
    // Browser and Android back navigations reach the router through this listener.
    router.setUpLocationChangeListener();
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should request the pets once on the first visit and list them', async () => {
    await goTo('/tabs/home');
    httpTesting.expectOne(petsUrl).flush([rex]);
    await settle();

    expect(text()).toContain('Rex');
    expect(text()).toContain('Labrador');
  });

  it('should request the pets again when it returns from a page outside the tabs', async () => {
    await openInicio();
    await goTo('/pet-creation');
    httpTesting.expectNone(petsUrl);

    await goTo('/tabs/home');
    httpTesting.expectOne(petsUrl).flush([rex, luna]);
    await settle();

    expect(text()).toContain('Luna');
  });

  it('should request the pets again on a back navigation', async () => {
    await openInicio();
    await goTo('/pet-creation');

    location.back();
    await settle();

    expect(router.url).toBe('/tabs/home');
    httpTesting.expectOne(petsUrl).flush([rex, luna]);
    await settle();
    expect(text()).toContain('Luna');
  });

  it('should request the pets again when the Inicio tab is selected', async () => {
    await openInicio();
    await goTo('/tabs/profile');
    httpTesting.expectNone(petsUrl);

    await goTo('/tabs/home');
    httpTesting.expectOne(petsUrl).flush([rex, luna]);
    await settle();

    expect(text()).toContain('Luna');
  });

  it('should keep the listed pets when a refresh fails', async () => {
    spyOn(console, 'error');
    await openInicio();
    await goTo('/pet-creation');
    await goTo('/tabs/home');

    httpTesting
      .expectOne(petsUrl)
      .flush('Server error', { status: 500, statusText: 'Internal Server Error' });
    await settle();

    expect(text()).toContain('Rex');
    expect(console.error).toHaveBeenCalled();
  });
});

describe('HomePage text', () => {
  const rex = { id: '1', name: 'Rex', breed: 'Labrador', type: PetTypes.DOG } as Pet;

  const render = (lang: 'es' | 'en') => {
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [
        ...provideTestTranslations(lang),
        provideIonicAngular({ animated: false }),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    const fixture = TestBed.createComponent(HomePage);
    fixture.componentInstance.pets = [rex];
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('should show the screen in Spanish', () => {
    const host = render('es');

    expect(host.querySelector('h1')?.textContent).toBe('Inicio');
    expect(host.querySelector('h2')?.textContent).toBe('Mis mascotas');
    expect(host.querySelector('.add-pet-button')?.textContent?.trim()).toBe('¡Nueva mascota!');
    expect(host.querySelector('.pet-image')?.getAttribute('alt')).toBe('Imagen de la mascota');
  });

  it('should show the screen in English, with the pet data as typed', () => {
    const host = render('en');

    expect(host.querySelector('h1')?.textContent).toBe('Home');
    expect(host.querySelector('h2')?.textContent).toBe('My pets');
    expect(host.querySelector('.add-pet-button')?.textContent?.trim()).toBe('New pet!');
    expect(host.querySelector('.pet-image')?.getAttribute('alt')).toBe('Pet image');
    expect(host.textContent).toContain('Rex');
    expect(host.textContent).toContain('Labrador');
  });
});
