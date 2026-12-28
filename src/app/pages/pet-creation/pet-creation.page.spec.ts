import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { Capacitor } from '@capacitor/core';
import { CameraResultType, CameraSource, Photo } from '@capacitor/camera';
import { CameraWeb } from '@capacitor/camera/dist/esm/web';
import { Pet } from '@models/pet.model';
import { PetTypes } from '@shared/enums/pet-types.enum';
import { PetGenders } from '@shared/enums/pet-genders.enum';
import { PetCreationPage } from './pet-creation.page';

describe('PetCreationPage', () => {
  let component: PetCreationPage;
  let fixture: ComponentFixture<PetCreationPage>;
  let router: Router;
  let httpTesting: HttpTestingController;

  const fillForm = () => {
    component.selectPetType(PetTypes.DOG);
    component.pet = {
      name: 'Luna',
      birthDate: '2020-01-15T00:00:00',
      location: 'Montevideo',
      gender: PetGenders.FEMALE,
      breed: 'Mestiza',
      description: 'Muy juguetona',
    };
  };

  // The body a valid form sends: exactly the entered values, no userId.
  const expectedBody = {
    name: 'Luna',
    birthDate: '2020-01-15T00:00:00',
    location: 'Montevideo',
    gender: PetGenders.FEMALE,
    breed: 'Mestiza',
    description: 'Muy juguetona',
    type: PetTypes.DOG,
  };

  const createdPet: Pet = {
    id: '42',
    ...expectedBody,
    type: PetTypes.DOG,
    gender: PetGenders.FEMALE,
    medicalRecords: [],
  };

  const isPetPost = (req: HttpRequest<unknown>) =>
    req.method === 'POST' && req.url.endsWith('/pets');
  const isPetImagePost = (req: HttpRequest<unknown>) =>
    req.method === 'POST' && req.url.endsWith('/pet-images');

  const host = (): HTMLElement => fixture.nativeElement;
  const submitBtn = () => host().querySelector('.add-pet-button') as HTMLIonButtonElement;

  type Field = 'type' | 'name' | 'birth-date' | 'location' | 'gender' | 'breed' | 'description';
  const allFields: Field[] = [
    'type',
    'name',
    'birth-date',
    'location',
    'gender',
    'breed',
    'description',
  ];
  const fieldError = (field: Field) => host().querySelector<HTMLElement>(`#${field}-error`);
  const markedFields = () => allFields.filter((field) => fieldError(field));

  // Blurs the native field inside an ion-input/ion-textarea, so Ionic emits the real `ionBlur`
  // that its value accessor turns into "touched".
  const blurField = async (selector: string) => {
    const el = host().querySelector(selector) as HTMLElement;
    let native = el.querySelector<HTMLElement>('input, textarea');
    for (let i = 0; !native && i < 50; i++) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      native = el.querySelector<HTMLElement>('input, textarea');
    }
    if (!native) {
      fail(`${selector} never rendered its native field`);
      return;
    }
    const ionBlur = jasmine.createSpy('ionBlur');
    el.addEventListener('ionBlur', ionBlur, { once: true });
    native.dispatchEvent(new FocusEvent('focus'));
    native.dispatchEvent(new FocusEvent('blur'));
    expect(ionBlur).withContext(`${selector} emitted ionBlur`).toHaveBeenCalled();
  };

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

    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    httpTesting = TestBed.inject(HttpTestingController);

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

  describe('required fields', () => {
    // Any request a test does not expect (including a profile lookup) fails it.
    afterEach(() => httpTesting.verify());

    it('should start with the button enabled and no field marked, then mark all seven on submit', async () => {
      await render();

      expect(submitBtn().disabled).toBeFalse();
      expect(markedFields()).toEqual([]);
      for (const model of [
        component.nameModel,
        component.locationModel,
        component.breedModel,
        component.descriptionModel,
      ]) {
        expect(model.touched).withContext(String(model.name)).toBeFalse();
      }
      expect(component.isFormValid).toBeFalse();

      component.submitPet();
      await render();

      expect(router.navigate).not.toHaveBeenCalled();
      expect(markedFields()).toEqual(allFields);
      for (const field of markedFields()) {
        expect(fieldError(field)!.textContent!.trim()).withContext(field).toBe('Campo obligatorio');
      }
      expect(submitBtn().disabled).toBeFalse();
    });

    const missingCases: { name: string; field: Field; clear: () => void }[] = [
      { name: 'no type', field: 'type', clear: () => (component.selectedType = null) },
      { name: 'an empty name', field: 'name', clear: () => (component.pet.name = '') },
      { name: 'a whitespace-only name', field: 'name', clear: () => (component.pet.name = '   ') },
      { name: 'no birth date', field: 'birth-date', clear: () => (component.pet.birthDate = '') },
      { name: 'an empty location', field: 'location', clear: () => (component.pet.location = '') },
      {
        name: 'a whitespace-only location',
        field: 'location',
        clear: () => (component.pet.location = ' '),
      },
      { name: 'no gender', field: 'gender', clear: () => (component.pet.gender = '') },
      { name: 'an empty breed', field: 'breed', clear: () => (component.pet.breed = '') },
      {
        name: 'a whitespace-only breed',
        field: 'breed',
        clear: () => (component.pet.breed = '  '),
      },
      {
        name: 'an empty description',
        field: 'description',
        clear: () => (component.pet.description = ''),
      },
      {
        name: 'a whitespace-only description',
        field: 'description',
        clear: () => (component.pet.description = ' \n '),
      },
    ];

    for (const { name, field, clear } of missingCases) {
      it(`should send nothing and mark only the ${field} with ${name}, then send once it is filled`, async () => {
        fillForm();
        clear();
        await render();

        expect(component.isFormValid).toBeFalse();
        expect(submitBtn().disabled).toBeFalse();

        component.submitPet();
        await render();

        httpTesting.expectNone(isPetPost);
        expect(router.navigate).not.toHaveBeenCalled();
        expect(markedFields()).toEqual([field]);

        fillForm();
        await render();
        expect(markedFields()).toEqual([]);

        component.submitPet();

        httpTesting.expectOne(isPetPost);
      });
    }

    it('should mark a touched blank text field without a submit, and clear it once filled', async () => {
      component.pet.name = '  ';
      await render();

      const textFields: { selector: string; field: Field }[] = [
        { selector: 'ion-input[placeholder="Nombre"]', field: 'name' },
        { selector: 'ion-input[placeholder="Ubicación"]', field: 'location' },
        { selector: 'ion-input[placeholder="Raza"]', field: 'breed' },
        { selector: 'ion-textarea', field: 'description' },
      ];
      const marked: Field[] = [];
      for (const { selector, field } of textFields) {
        expect(fieldError(field)).withContext(field).toBeNull();
        await blurField(selector);
        await render();
        marked.push(field);
        expect(markedFields()).withContext(field).toEqual(marked);
      }
      expect(component.nameModel.hasError('notBlank')).toBeTrue();

      component.pet.name = 'Luna';
      component.pet.location = 'Montevideo';
      component.pet.breed = 'Mestiza';
      component.pet.description = 'Muy juguetona';
      await render();

      expect(markedFields()).toEqual([]);
    });

    it('should mark the birth date when the picker closes without one, and clear it once picked', async () => {
      component.openDatePicker();
      component.onBirthDateModalDismissed();
      await render();

      expect(component.showBirthDateModal).toBeFalse();
      expect(markedFields()).toEqual(['birth-date']);

      component.pet.birthDate = '2020-01-15T00:00:00';
      await render();

      expect(markedFields()).toEqual([]);
    });

    it('should not mark the birth date when one is picked', async () => {
      component.openDatePicker();
      component.pet.birthDate = '2020-01-15T00:00:00';
      component.onBirthDateSelected();
      component.onBirthDateModalDismissed();
      await render();

      expect(markedFields()).toEqual([]);
    });

    it('should mark the type and gender only after a submit, and clear them once selected', async () => {
      fillForm();
      component.selectedType = null;
      component.pet.gender = '';
      await render();
      expect(markedFields()).toEqual([]);

      component.submitPet();
      await render();
      expect(markedFields()).toEqual(['type', 'gender']);

      component.selectPetType(PetTypes.CAT);
      await render();
      expect(markedFields()).toEqual(['gender']);

      component.selectGender(PetGenders.MALE);
      await render();
      expect(markedFields()).toEqual([]);
    });
  });

  describe('saving a valid pet', () => {
    afterEach(() => httpTesting.verify());

    it('should send the entered values once, without a photo, and go home', async () => {
      spyOn(console, 'log');
      fillForm();
      await render();
      expect(component.isFormValid).toBeTrue();

      component.submitPet();

      const req = httpTesting.expectOne(isPetPost);
      expect(req.request.body).toEqual(expectedBody);
      expect(Object.keys(req.request.body).sort()).toEqual(Object.keys(expectedBody).sort());
      req.flush(createdPet, { status: 201, statusText: 'Created' });

      httpTesting.expectNone(isPetImagePost);
      expect(router.navigate).toHaveBeenCalledOnceWith(['/tabs/home']);
      await render();
      expect(markedFields()).toEqual([]);
    });

    it('should upload one image per photo, in order, after the pet is created', () => {
      spyOn(console, 'log');
      fillForm();
      component.uploadedImages = ['data:image/jpeg;base64,AAAA', 'data:image/jpeg;base64,BBBB'];

      component.submitPet();
      httpTesting.expectOne(isPetPost).flush(createdPet, { status: 201, statusText: 'Created' });

      const uploads = httpTesting.match(isPetImagePost);
      expect(uploads.map((req) => req.request.body)).toEqual([
        { petId: 42, imageBase64: 'data:image/jpeg;base64,AAAA' },
        { petId: 42, imageBase64: 'data:image/jpeg;base64,BBBB' },
      ]);
      expect(router.navigate).not.toHaveBeenCalled();

      for (const upload of uploads) {
        upload.flush({}, { status: 201, statusText: 'Created' });
      }

      expect(router.navigate).toHaveBeenCalledOnceWith(['/tabs/home']);
    });
  });

  describe('while saving', () => {
    afterEach(() => httpTesting.verify());

    it('should send one request for rapid taps and keep the button disabled only while it is in flight', async () => {
      spyOn(console, 'error');
      fillForm();
      await render();
      expect(submitBtn().disabled).toBeFalse();

      component.submitPet();
      component.submitPet();
      component.submitPet();
      await render();

      const req = httpTesting.expectOne(isPetPost);
      expect(component.isSubmitting).toBeTrue();
      expect(submitBtn().disabled).toBeTrue();

      req.flush(null, { status: 500, statusText: 'Internal Server Error' });
      await render();

      expect(component.isSubmitting).toBeFalse();
      expect(submitBtn().disabled).toBeFalse();
    });

    it('should stay disabled after a successful save while navigating away', async () => {
      spyOn(console, 'log');
      fillForm();

      component.submitPet();
      component.submitPet();
      httpTesting.expectOne(isPetPost).flush(createdPet, { status: 201, statusText: 'Created' });
      await render();

      expect(router.navigate).toHaveBeenCalledTimes(1);
      expect(component.isSubmitting).toBeTrue();
      expect(submitBtn().disabled).toBeTrue();
    });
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
      fillForm();

      await component.uploadPhoto();
      component.submitPet();

      const req = httpTesting.expectOne(isPetPost);
      expect(req.request.body).toEqual(expectedBody);
      req.flush(createdPet, { status: 201, statusText: 'Created' });

      httpTesting.expectNone(isPetImagePost);
      expect(router.navigate).toHaveBeenCalledOnceWith(['/tabs/home']);
    });
  });
});
