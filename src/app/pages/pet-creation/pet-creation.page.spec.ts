import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { PetCreationPage } from './pet-creation.page';

describe('PetCreationPage', () => {
  let component: PetCreationPage;
  let fixture: ComponentFixture<PetCreationPage>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PetCreationPage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    fixture = TestBed.createComponent(PetCreationPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should define every Ionic form element it renders', () => {
    for (const tag of ['ion-input', 'ion-textarea', 'ion-datetime', 'ion-modal', 'ion-item']) {
      expect(customElements.get(tag)).withContext(tag).toBeDefined();
    }
  });
});
