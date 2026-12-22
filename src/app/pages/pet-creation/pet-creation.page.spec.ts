import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { Capacitor } from '@capacitor/core';
import { CameraResultType, CameraSource, Photo } from '@capacitor/camera';
import { CameraWeb } from '@capacitor/camera/dist/esm/web';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { PetService } from '@services/pet.service';
import { UserService } from '@services/user.service';
import { User } from '@models/user.model';
import { Pet } from '@models/pet.model';
import { PetTypes } from '@shared/enums/pet-types.enum';
import { PetCreationPage } from './pet-creation.page';

describe('PetCreationPage', () => {
  let component: PetCreationPage;
  let fixture: ComponentFixture<PetCreationPage>;

  const host = (): HTMLElement => fixture.nativeElement;
  const thumbnails = () =>
    Array.from(host().querySelectorAll<HTMLImageElement>('.photo-slot:not(.empty) img')).map(
      (img) => img.getAttribute('src'),
    );

  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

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
  describe('uploadPhoto', () => {
    let getPhoto: jasmine.Spy;
    let getPlatform: jasmine.Spy;

    beforeEach(() => {
      // `Camera` is a plugin proxy that builds a new wrapper on every access, so a spy on it never
      // runs. In the browser the proxy calls the web implementation, which can be spied on.
      getPhoto = spyOn(CameraWeb.prototype, 'getPhoto').and.resolveTo({
        base64String: 'abc123',
        format: 'jpeg',
        saved: false,
      } as Photo);
      getPlatform = spyOn(Capacitor, 'getPlatform').and.returnValue('ios');
    });

    it('should open the native chooser with the Spanish labels on a device', async () => {
      await component.uploadPhoto();

      expect(getPhoto).toHaveBeenCalledOnceWith(
        jasmine.objectContaining({
          quality: 90,
          allowEditing: false,
          resultType: CameraResultType.Base64,
          source: CameraSource.Prompt,
          promptLabelHeader: 'Foto',
          promptLabelPhoto: 'Elegir de la galería',
          promptLabelPicture: 'Tomar foto',
          promptLabelCancel: 'Cancelar',
        }),
      );
    });

    it('should add the chosen photo to the gallery as a thumbnail', async () => {
      component.uploadedImages = ['data:image/jpeg;base64,first'];

      await component.uploadPhoto();
      await render();

      expect(component.uploadedImages).toEqual([
        'data:image/jpeg;base64,first',
        'data:image/jpeg;base64,abc123',
      ]);
      expect(thumbnails()).toEqual([
        'data:image/jpeg;base64,first',
        'data:image/jpeg;base64,abc123',
      ]);
    });

    it('should open the file input instead of the plugin on the web', async () => {
      getPlatform.and.returnValue('web');
      const click = spyOn(component.fileInput.nativeElement, 'click');

      await component.uploadPhoto();

      expect(click).toHaveBeenCalledTimes(1);
      expect(getPhoto).not.toHaveBeenCalled();
    });

    const rejections = [
      'User cancelled photos app',
      'User denied access to photos',
      'Camera not available while running in Simulator',
    ];

    const fillPartOfTheForm = () => {
      component.selectPetType(PetTypes.DOG);
      component.pet.name = 'Luna';
      component.pet.breed = 'Mestiza';
    };

    for (const message of rejections) {
      it(`should keep the form as it was when no photo is added: ${message}`, async () => {
        const warn = spyOn(console, 'warn');
        const failure = new Error(message);
        getPhoto.and.rejectWith(failure);
        fillPartOfTheForm();
        const before = { ...component.pet };

        await expectAsync(component.uploadPhoto()).toBeResolved();
        await render();

        expect(component.uploadedImages).toEqual([]);
        expect(thumbnails()).toEqual([]);
        expect(component.pet).toEqual(before);
        expect(component.selectedType).toBe(PetTypes.DOG);
        expect(warn).toHaveBeenCalledOnceWith('No photo was added', failure);
      });
    }

    it('should still create the pet without a photo after one was not added', async () => {
      spyOn(console, 'warn');
      spyOn(console, 'log');
      getPhoto.and.rejectWith(new Error('User denied access to photos'));
      spyOn(TestBed.inject(UserService), 'getProfile').and.returnValue(
        of({ id: 'user-1' } as User),
      );
      const createPetWithImages = spyOn(
        TestBed.inject(PetService),
        'createPetWithImages',
      ).and.returnValue(of({ id: 'pet-1' } as Pet));
      const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
      fillPartOfTheForm();

      await component.uploadPhoto();
      component.submitPet();

      expect(createPetWithImages).toHaveBeenCalledOnceWith(
        {
          name: 'Luna',
          birthDate: '',
          location: '',
          gender: '',
          breed: 'Mestiza',
          description: '',
          type: PetTypes.DOG,
          userId: 'user-1',
        },
        [],
      );
      expect(navigate).toHaveBeenCalledOnceWith(['/tabs/home']);
    });
  });
});
