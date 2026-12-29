import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { HttpErrorResponse, HttpRequest, provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { ToastController, provideIonicAngular } from '@ionic/angular/standalone';
import { Capacitor } from '@capacitor/core';
import { CameraResultType, CameraSource, Photo } from '@capacitor/camera';
import { CameraWeb } from '@capacitor/camera/dist/esm/web';
import { Pet } from '@models/pet.model';
import { PetService } from '@services/pet.service';
import { throwError } from 'rxjs';
import { PetTypes } from '@shared/enums/pet-types.enum';
import { PetGenders } from '@shared/enums/pet-genders.enum';
import { DatePickerSheetComponent } from '@shared/components/date-picker-sheet/date-picker-sheet.component';
import { PetCreationPage } from './pet-creation.page';
import { provideTestTranslations } from '../../core/testing/translate';

describe('PetCreationPage', () => {
  let component: PetCreationPage;
  let fixture: ComponentFixture<PetCreationPage>;
  let router: Router;
  let httpTesting: HttpTestingController;
  let toastController: jasmine.SpyObj<ToastController>;
  let toast: { present: jasmine.Spy };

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

  // The body a valid form sends: exactly the entered values, no userId, and the picked day as
  // a calendar date.
  const expectedBody = {
    name: 'Luna',
    birthDate: '2020-01-15',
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
  const blurField = async (selector: string | HTMLElement) => {
    const el =
      typeof selector === 'string' ? (host().querySelector(selector) as HTMLElement) : selector;
    let native = el.querySelector<HTMLElement>('input, textarea');
    for (let i = 0; !native && i < 50; i++) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      native = el.querySelector<HTMLElement>('input, textarea');
    }
    if (!native) {
      fail(`${el.tagName} never rendered its native field`);
      return;
    }
    const ionBlur = jasmine.createSpy('ionBlur');
    el.addEventListener('ionBlur', ionBlur, { once: true });
    native.dispatchEvent(new FocusEvent('focus'));
    native.dispatchEvent(new FocusEvent('blur'));
    expect(ionBlur).withContext(`${el.tagName} emitted ionBlur`).toHaveBeenCalled();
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

  // Ionic moves a presented sheet to <body>, so the fixture teardown does not remove it. Every
  // sheet a test opened is closed and removed here, so none is left for later specs.
  const removeDatePickerSheets = async () => {
    for (const sheet of Array.from(
      document.querySelectorAll<HTMLIonModalElement>('ion-modal.date-picker-sheet'),
    )) {
      await sheet.dismiss().catch(() => undefined);
      sheet.remove();
    }
  };

  beforeEach(() => {
    // Never the real controller: an Ionic overlay still animating after Jasmine finishes
    // makes Karma report "Disconnected".
    toast = { present: jasmine.createSpy('present').and.resolveTo() };
    toastController = jasmine.createSpyObj<ToastController>('ToastController', ['create']);
    toastController.create.and.resolveTo(toast as unknown as HTMLIonToastElement);

    TestBed.configureTestingModule({
      imports: [PetCreationPage],
      providers: [
        ...provideTestTranslations(),
        // No animations, so no date picker sheet is still animating when a test ends.
        provideIonicAngular({ animated: false }),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ToastController, useValue: toastController },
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

      // The placeholders are bound as properties, so they are matched on the element property.
      const withPlaceholder = (placeholder: string) =>
        Array.from(host().querySelectorAll<HTMLIonInputElement>('ion-input')).find(
          (input) => input.placeholder === placeholder,
        )!;
      const textFields: { selector: string | HTMLElement; field: Field }[] = [
        { selector: withPlaceholder('Nombre'), field: 'name' },
        { selector: withPlaceholder('Ubicación'), field: 'location' },
        { selector: withPlaceholder('Raza'), field: 'breed' },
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
      expect(toastController.create).not.toHaveBeenCalled();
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
      expect(toastController.create).not.toHaveBeenCalled();
    });
  });

  describe('birth date', () => {
    afterEach(() => httpTesting.verify());
    afterEach(removeDatePickerSheets);

    const birthDateLabel = () =>
      host()
        .querySelector('ion-item:has(ion-icon[name="calendar-outline"]) ion-label')
        ?.textContent?.trim();

    for (const picked of ['2021-04-10T00:30:00', '2021-04-10T23:30:00']) {
      it(`should send the pick ${picked} as 2021-04-10`, () => {
        spyOn(console, 'log');
        fillForm();
        component.pet.birthDate = picked;

        component.submitPet();

        const req = httpTesting.expectOne(isPetPost);
        expect(req.request.body.birthDate).toBe('2021-04-10');
        req.flush(createdPet, { status: 201, statusText: 'Created' });
      });
    }

    const labelCases: [string, string][] = [
      ['2021-04-10T00:30:00', '10-04-2021'],
      ['2021-04-10T23:30:00', '10-04-2021'],
      ['2026-01-01T00:00:00', '01-01-2026'],
      ['2026-01-31T23:59:00', '31-01-2026'],
      ['2025-12-31T23:59:00', '31-12-2025'],
    ];
    for (const [picked, label] of labelCases) {
      it(`should label the pick ${picked} as ${label}`, async () => {
        component.pet.birthDate = picked;
        await render();

        expect(birthDateLabel()).toBe(label);
      });
    }

    const picker = (): DatePickerSheetComponent =>
      fixture.debugElement.query(By.directive(DatePickerSheetComponent)).componentInstance;

    it('should keep the birth date picker to the current year', () => {
      expect(picker().max).toBeUndefined();
    });

    it('should open the picker on the stored date', async () => {
      component.pet.birthDate = '2021-04-10T12:00:00';
      await render();
      expect(picker().isOpen).toBeFalse();

      component.openDatePicker();
      await render();

      expect(picker().isOpen).toBeTrue();
      expect(picker().value).toBe('2021-04-10T12:00:00');
    });

    it('should keep the date confirmed in the picker', async () => {
      component.openDatePicker();
      await render();

      picker().valueChange.emit('2021-04-10T12:00:00');
      picker().closed.emit();
      await render();

      expect(component.pet.birthDate).toBe('2021-04-10T12:00:00');
      expect(component.showBirthDateModal).toBeFalse();
      expect(picker().isOpen).toBeFalse();
      expect(markedFields()).toEqual([]);
      expect(birthDateLabel()).toBe('10-04-2021');
    });

    it('should keep the earlier date when the picker closes without a confirm', async () => {
      component.pet.birthDate = '2021-04-10T12:00:00';
      component.openDatePicker();
      await render();

      picker().closed.emit();
      await render();

      expect(component.pet.birthDate).toBe('2021-04-10T12:00:00');
      expect(component.showBirthDateModal).toBeFalse();
      expect(markedFields()).toEqual([]);
      expect(birthDateLabel()).toBe('10-04-2021');
    });

    it('should keep the placeholder and mark the field when the picker closes without a date', async () => {
      component.openDatePicker();
      await render();

      picker().closed.emit();
      await render();

      expect(component.pet.birthDate).toBe('');
      expect(component.showBirthDateModal).toBeFalse();
      expect(markedFields()).toEqual(['birth-date']);
      expect(birthDateLabel()).toBe('Fecha de nacimiento');
    });

    it('should show the placeholder while no date is picked', async () => {
      await render();

      expect(birthDateLabel()).toBe('Fecha de nacimiento');
    });

    it('should treat an unreadable date as missing and send nothing', async () => {
      fillForm();
      component.pet.birthDate = 'garbage';
      await render();

      expect(component.isFormValid).toBeFalse();
      component.submitPet();
      await render();

      httpTesting.expectNone(isPetPost);
      expect(router.navigate).not.toHaveBeenCalled();
      expect(markedFields()).toEqual(['birth-date']);
      expect(birthDateLabel()).toBe('');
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

  describe('when saving fails', () => {
    afterEach(() => httpTesting.verify());

    const saveErrorToast = {
      message: 'No pudimos guardar la mascota. Inténtalo de nuevo.',
      color: 'danger',
      duration: 3000,
      position: 'bottom' as const,
    };

    const failures: { name: string; respond: (req: TestRequest) => void }[] = [
      {
        name: 'a 400 validation error',
        respond: (req) =>
          req.flush(
            {
              message:
                'Validation failed (name is required; description is required; type is required; breed is required; birthDate is required; gender is required; location is required)',
              error: 'Bad Request',
              statusCode: 400,
            },
            { status: 400, statusText: 'Bad Request' },
          ),
      },
      {
        name: 'a 404',
        respond: (req) => req.flush(null, { status: 404, statusText: 'Not Found' }),
      },
      {
        name: 'a 500',
        respond: (req) => req.flush(null, { status: 500, statusText: 'Internal Server Error' }),
      },
      { name: 'no connection', respond: (req) => req.error(new ProgressEvent('error')) },
    ];

    for (const { name, respond } of failures) {
      it(`should show the error toast for ${name}, keep the values and allow a retry`, async () => {
        spyOn(console, 'error');
        spyOn(console, 'log');
        fillForm();
        component.uploadedImages = ['data:image/jpeg;base64,AAAA'];
        await render();

        component.submitPet();
        respond(httpTesting.expectOne(isPetPost));
        await render();

        httpTesting.expectNone(isPetImagePost);
        expect(toastController.create).toHaveBeenCalledOnceWith(saveErrorToast);
        expect(toast.present).toHaveBeenCalledTimes(1);
        expect(router.navigate).not.toHaveBeenCalled();
        expect(component.selectedType).toBe(PetTypes.DOG);
        // The form keeps the picker's value; only the request carries the bare date.
        expect({ ...component.pet, type: component.selectedType }).toEqual({
          ...expectedBody,
          birthDate: '2020-01-15T00:00:00',
        });
        expect(component.uploadedImages).toEqual(['data:image/jpeg;base64,AAAA']);
        expect(component.isSubmitting).toBeFalse();
        expect(submitBtn().disabled).toBeFalse();
        expect(markedFields()).toEqual([]);

        component.submitPet();
        const retry = httpTesting.expectOne(isPetPost);
        expect(retry.request.body).toEqual(expectedBody);
        retry.flush(createdPet, { status: 201, statusText: 'Created' });
        httpTesting.expectOne(isPetImagePost).flush({}, { status: 201, statusText: 'Created' });

        expect(router.navigate).toHaveBeenCalledOnceWith(['/tabs/home']);
      });
    }

    it('should keep the created pet after a failed photo and retry only that photo', async () => {
      spyOn(console, 'error');
      spyOn(console, 'log');
      fillForm();
      component.uploadedImages = ['data:image/jpeg;base64,AAAA', 'data:image/jpeg;base64,BBBB'];

      component.submitPet();
      httpTesting.expectOne(isPetPost).flush(createdPet, { status: 201, statusText: 'Created' });
      const [first, second] = httpTesting.match(isPetImagePost);
      first.flush(null, { status: 500, statusText: 'Internal Server Error' });
      // One failure must not cancel the other upload, or the server could still store it and the
      // retry would send it again.
      expect(second.cancelled).toBeFalse();
      second.flush({}, { status: 201, statusText: 'Created' });
      await render();

      expect(toastController.create).toHaveBeenCalledOnceWith(saveErrorToast);
      expect(router.navigate).not.toHaveBeenCalled();
      expect(component.isSubmitting).toBeFalse();
      expect(submitBtn().disabled).toBeFalse();
      expect(component.uploadedImages).toEqual([
        'data:image/jpeg;base64,AAAA',
        'data:image/jpeg;base64,BBBB',
      ]);

      component.submitPet();

      httpTesting.expectNone(isPetPost);
      const retry = httpTesting.expectOne(isPetImagePost);
      expect(retry.request.body).toEqual({ petId: 42, imageBase64: 'data:image/jpeg;base64,AAAA' });
      retry.flush({}, { status: 201, statusText: 'Created' });

      expect(router.navigate).toHaveBeenCalledOnceWith(['/tabs/home']);
    });

    it('should also upload a photo added after a failed upload, without creating the pet again', async () => {
      spyOn(console, 'error');
      spyOn(console, 'log');
      fillForm();
      component.uploadedImages = ['data:image/jpeg;base64,AAAA', 'data:image/jpeg;base64,BBBB'];

      component.submitPet();
      httpTesting.expectOne(isPetPost).flush(createdPet, { status: 201, statusText: 'Created' });
      const [first, second] = httpTesting.match(isPetImagePost);
      first.flush(null, { status: 500, statusText: 'Internal Server Error' });
      second.flush({}, { status: 201, statusText: 'Created' });
      await render();

      component.uploadedImages.push('data:image/jpeg;base64,CCCC');
      component.submitPet();

      httpTesting.expectNone(isPetPost);
      const retries = httpTesting.match(isPetImagePost);
      expect(retries.map((req) => req.request.body)).toEqual([
        { petId: 42, imageBase64: 'data:image/jpeg;base64,AAAA' },
        { petId: 42, imageBase64: 'data:image/jpeg;base64,CCCC' },
      ]);
      for (const req of retries) {
        req.flush({}, { status: 201, statusText: 'Created' });
      }

      expect(router.navigate).toHaveBeenCalledOnceWith(['/tabs/home']);
    });

    it('should leave a 401 on saving the pet to the session handler and show no toast', async () => {
      const consoleError = spyOn(console, 'error');
      fillForm();
      component.uploadedImages = ['data:image/jpeg;base64,AAAA'];

      component.submitPet();
      httpTesting.expectOne(isPetPost).flush(null, { status: 401, statusText: 'Unauthorized' });
      await render();

      httpTesting.expectNone(isPetImagePost);
      expect(toastController.create).not.toHaveBeenCalled();
      expect(consoleError).toHaveBeenCalledWith(
        'Error creating pet and images',
        jasmine.objectContaining({ status: 401 }),
      );
      expect(router.navigate).not.toHaveBeenCalled();
      expect(component.isSubmitting).toBeFalse();
    });

    it('should leave a 401 on a photo upload to the session handler and show no toast', async () => {
      const consoleError = spyOn(console, 'error');
      fillForm();
      component.uploadedImages = ['data:image/jpeg;base64,AAAA'];

      component.submitPet();
      httpTesting.expectOne(isPetPost).flush(createdPet, { status: 201, statusText: 'Created' });
      httpTesting
        .expectOne(isPetImagePost)
        .flush(null, { status: 401, statusText: 'Unauthorized' });
      await render();

      expect(toastController.create).not.toHaveBeenCalled();
      expect(consoleError).toHaveBeenCalledWith(
        'Error creating pet and images',
        jasmine.objectContaining({ status: 401 }),
      );
      expect(router.navigate).not.toHaveBeenCalled();
      expect(component.isSubmitting).toBeFalse();
    });

    it('should still show the toast when a photo upload fails with another status', async () => {
      spyOn(console, 'error');
      fillForm();
      component.uploadedImages = ['data:image/jpeg;base64,AAAA'];

      component.submitPet();
      httpTesting.expectOne(isPetPost).flush(createdPet, { status: 201, statusText: 'Created' });
      httpTesting
        .expectOne(isPetImagePost)
        .flush(null, { status: 500, statusText: 'Internal Server Error' });
      await render();

      expect(toastController.create).toHaveBeenCalledOnceWith(saveErrorToast);
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should log, not throw, when the toast itself fails', async () => {
      const consoleError = spyOn(console, 'error');
      const toastFailure = new Error('toast failed');
      toastController.create.and.rejectWith(toastFailure);
      fillForm();

      component.submitPet();
      httpTesting
        .expectOne(isPetPost)
        .flush(null, { status: 500, statusText: 'Internal Server Error' });
      await render();

      expect(consoleError).toHaveBeenCalledWith('Error showing the save error toast', toastFailure);
      expect(component.isSubmitting).toBeFalse();
      expect(submitBtn().disabled).toBeFalse();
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

describe('PetCreationPage in English', () => {
  let component: PetCreationPage;
  let fixture: ComponentFixture<PetCreationPage>;
  let petService: jasmine.SpyObj<PetService>;
  let toastController: jasmine.SpyObj<ToastController>;

  const host = (): HTMLElement => fixture.nativeElement;
  const text = () => host().textContent ?? '';
  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(() => {
    petService = jasmine.createSpyObj<PetService>('PetService', ['createPet', 'uploadPetImages']);
    toastController = jasmine.createSpyObj<ToastController>('ToastController', ['create']);
    toastController.create.and.resolveTo({
      present: () => Promise.resolve(),
    } as unknown as HTMLIonToastElement);

    TestBed.configureTestingModule({
      imports: [PetCreationPage],
      providers: [
        ...provideTestTranslations('en'),
        provideIonicAngular({ animated: false }),
        provideRouter([]),
        { provide: PetService, useValue: petService },
        { provide: ToastController, useValue: toastController },
      ],
    });

    fixture = TestBed.createComponent(PetCreationPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should show the form in English', async () => {
    await render();

    const placeholders = Array.from(
      host().querySelectorAll<HTMLIonInputElement | HTMLIonTextareaElement>(
        'ion-input, ion-textarea',
      ),
    ).map((field) => field.placeholder);
    const tiles = (selector: string) =>
      Array.from(host().querySelectorAll(`${selector} .button-content span`)).map((span) =>
        span.textContent?.trim(),
      );

    expect(host().querySelector('h2')?.textContent).toBe('New pet');
    expect(placeholders).toEqual(['Name', 'Location', 'Breed', 'Description']);
    expect(text()).toContain('Date of birth');
    expect(tiles('.type-selection')).toEqual([
      'Dog',
      'Cat',
      'Bird',
      'Reptile',
      'Fish',
      'Rodent',
      'Horse',
      'Cow',
      'Sheep',
      'Goat',
      'Pig',
    ]);
    expect(tiles('.gender-selection')).toEqual(['Female', 'Male']);
    expect(host().querySelector('.add-pet-button')?.textContent?.trim()).toBe('All done!');
    expect(host().querySelector('.cat-image')?.getAttribute('alt')).toBe('Cat logo');
  });

  it('should mark the empty required fields in English', async () => {
    component.submitPet();
    await render();

    const errors = Array.from(host().querySelectorAll('.field-error')).map((error) =>
      error.textContent?.trim(),
    );
    expect(errors).toEqual(Array(7).fill('Required field'));
  });

  it('should say in English that the pet could not be saved', async () => {
    spyOn(console, 'error');
    petService.createPet.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    component.selectPetType(PetTypes.DOG);
    component.pet = {
      name: 'Luna',
      birthDate: '2020-01-15T00:00:00',
      location: 'Montevideo',
      gender: PetGenders.FEMALE,
      breed: 'Mestiza',
      description: 'Muy juguetona',
    };

    component.submitPet();
    await fixture.whenStable();

    expect(toastController.create).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({ message: "We couldn't save the pet. Please try again." }),
    );
  });

  it('should open the native chooser with the English labels on a device', async () => {
    const getPhoto = spyOn(CameraWeb.prototype, 'getPhoto').and.resolveTo({
      base64String: 'abc123',
      format: 'jpeg',
      saved: false,
    } as Photo);
    spyOn(Capacitor, 'getPlatform').and.returnValue('android');

    await component.uploadPhoto();

    expect(getPhoto).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({
        promptLabelHeader: 'Photo',
        promptLabelPhoto: 'Choose from library',
        promptLabelPicture: 'Take photo',
        promptLabelCancel: 'Cancel',
      }),
    );
  });
});
