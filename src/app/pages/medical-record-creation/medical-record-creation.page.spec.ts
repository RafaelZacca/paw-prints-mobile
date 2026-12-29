import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { ToastController, provideIonicAngular } from '@ionic/angular/standalone';
import { Subject, of, throwError } from 'rxjs';
import { MedicalRecordService } from '@services/medical-record.service';
import { MedicalRecordTypes } from '@shared/enums/medical-record-types.enum';
import { CreateMedicalRecordDto } from '@shared/dtos/create-medical-record.dto';
import { MedicalRecord } from '@models/medical-record.model';
import { MEDICAL_RECORD_TYPE_OPTIONS } from '@shared/utils/medical-record.utils';
import { Capacitor } from '@capacitor/core';
import { CameraResultType, CameraSource, Photo } from '@capacitor/camera';
import { CameraWeb } from '@capacitor/camera/dist/esm/web';
import { DatePickerSheetComponent } from '@shared/components/date-picker-sheet/date-picker-sheet.component';
import { MedicalRecordCreationPage } from './medical-record-creation.page';
import { provideTestTranslations } from '../../core/testing/translate';

describe('MedicalRecordCreationPage', () => {
  let component: MedicalRecordCreationPage;
  let fixture: ComponentFixture<MedicalRecordCreationPage>;
  let medicalRecordService: jasmine.SpyObj<MedicalRecordService>;
  let router: Router;
  let toastController: jasmine.SpyObj<ToastController>;
  let toast: { present: jasmine.Spy };

  const fillForm = () => {
    component.selectMedicalType(MedicalRecordTypes.CHECKUP);
    component.medicalRecord = {
      title: 'Control anual',
      description: 'Todo bien',
      date: '2026-12-21T10:30:00',
    };
  };

  const sentPayload = (): CreateMedicalRecordDto =>
    medicalRecordService.createMedicalRecord.calls.mostRecent().args[0];

  const host = (): HTMLElement => fixture.nativeElement;
  const submitBtn = () =>
    host().querySelector('.add-medical-record-button') as HTMLIonButtonElement;
  const fieldError = (field: 'type' | 'title' | 'description' | 'date') =>
    host().querySelector<HTMLElement>(`#${field}-error`);
  const markedFields = () =>
    (['type', 'title', 'description', 'date'] as const).filter((field) => fieldError(field));

  // Blurs the native field inside an ion-input/ion-textarea, so Ionic emits the real `ionBlur`
  // that its value accessor turns into "touched".
  const blurField = async (tag: 'ion-input' | 'ion-textarea') => {
    const el = host().querySelector(tag) as HTMLElement;
    let native = el.querySelector<HTMLElement>('input, textarea');
    for (let i = 0; !native && i < 50; i++) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      native = el.querySelector<HTMLElement>('input, textarea');
    }
    if (!native) {
      fail(`${tag} never rendered its native field`);
      return;
    }
    const ionBlur = jasmine.createSpy('ionBlur');
    el.addEventListener('ionBlur', ionBlur, { once: true });
    native.dispatchEvent(new FocusEvent('focus'));
    native.dispatchEvent(new FocusEvent('blur'));
    expect(ionBlur).withContext(`${tag} emitted ionBlur`).toHaveBeenCalled();
  };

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
    medicalRecordService = jasmine.createSpyObj<MedicalRecordService>('MedicalRecordService', [
      'createMedicalRecord',
    ]);
    medicalRecordService.createMedicalRecord.and.returnValue(
      of({
        id: 1,
        petId: 7,
        title: 'Control anual',
        type: MedicalRecordTypes.CHECKUP,
        description: 'Todo bien',
        date: '2026-12-21T10:30:00',
      }),
    );

    // Never the real controller: an Ionic overlay still animating after Jasmine finishes
    // makes Karma report "Disconnected" (see PPM-001a).
    toast = { present: jasmine.createSpy('present').and.resolveTo() };
    toastController = jasmine.createSpyObj<ToastController>('ToastController', ['create']);
    toastController.create.and.resolveTo(toast as unknown as HTMLIonToastElement);

    TestBed.configureTestingModule({
      imports: [MedicalRecordCreationPage],
      providers: [
        ...provideTestTranslations(),
        // No animations, so no date picker sheet is still animating when a test ends.
        provideIonicAngular({ animated: false }),
        provideRouter([]),
        { provide: MedicalRecordService, useValue: medicalRecordService },
        { provide: ToastController, useValue: toastController },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: '7' }) } },
        },
      ],
    });

    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);

    fixture = TestBed.createComponent(MedicalRecordCreationPage);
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

  it('should bind typed title and description to the model', async () => {
    const host: HTMLElement = fixture.nativeElement;
    const typeInto = async (tag: 'ion-input' | 'ion-textarea', value: string) => {
      const el = host.querySelector(tag) as HTMLElement;
      let native = el.querySelector<HTMLInputElement>('input, textarea');
      for (let i = 0; !native && i < 50; i++) {
        await new Promise((resolve) => setTimeout(resolve, 20));
        native = el.querySelector<HTMLInputElement>('input, textarea');
      }
      if (!native) {
        fail(`${tag} never rendered its native field`);
        return;
      }
      native.value = value;
      native.dispatchEvent(new Event('input', { bubbles: true }));
    };

    await typeInto('ion-input', 'Control anual');
    await typeInto('ion-textarea', 'Todo bien');

    expect(component.medicalRecord.title).toBe('Control anual');
    expect(component.medicalRecord.description).toBe('Todo bien');
  });

  it('should send a contract-compliant payload with petId as a number', () => {
    fillForm();
    component.uploadedImage = 'data:image/jpeg;base64,AAAA';

    component.submitMedicalRecord();

    expect(medicalRecordService.createMedicalRecord).toHaveBeenCalledTimes(1);
    const payload = sentPayload();
    expect(typeof payload.petId).toBe('number');
    expect(payload.petId).toBe(7);
    expect(Object.keys(payload).sort()).toEqual(
      ['date', 'description', 'imageBase64', 'petId', 'title', 'type'].sort(),
    );
    expect(payload).toEqual({
      petId: 7,
      title: 'Control anual',
      type: MedicalRecordTypes.CHECKUP,
      description: 'Todo bien',
      imageBase64: 'data:image/jpeg;base64,AAAA',
      date: '2026-12-21',
    });
  });

  it('should navigate to the pet details after a successful save', () => {
    fillForm();

    component.submitMedicalRecord();

    expect(router.navigate).toHaveBeenCalledOnceWith(['/pet-details', '7'], {
      state: { reload: true },
    });
  });

  it('should send an empty imageBase64 when no photo was chosen', () => {
    fillForm();

    component.submitMedicalRecord();

    expect(sentPayload().imageBase64).toBe('');
  });

  describe('required fields', () => {
    it('should start with the button enabled and no field marked, then mark all four on submit', async () => {
      await render();

      expect(submitBtn().disabled).toBeFalse();
      expect(markedFields()).toEqual([]);
      expect(component.titleModel.touched).toBeFalse();
      expect(component.descriptionModel.touched).toBeFalse();
      expect(component.isFormValid).toBeFalse();

      component.submitMedicalRecord();
      await render();

      expect(medicalRecordService.createMedicalRecord).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
      expect(markedFields()).toEqual(['type', 'title', 'description', 'date']);
      for (const field of markedFields()) {
        expect(fieldError(field)!.textContent!.trim()).withContext(field).toBe('Campo obligatorio');
      }
      expect(component.titleModel.touched && component.titleModel.invalid).toBeTrue();
      expect(component.descriptionModel.touched && component.descriptionModel.invalid).toBeTrue();
      expect(submitBtn().disabled).toBeFalse();
    });

    const missingCases: {
      name: string;
      field: 'type' | 'title' | 'description' | 'date';
      clear: () => void;
    }[] = [
      { name: 'no type', field: 'type', clear: () => (component.selectedMedicalType = null) },
      { name: 'an empty title', field: 'title', clear: () => (component.medicalRecord.title = '') },
      {
        name: 'a whitespace-only title',
        field: 'title',
        clear: () => (component.medicalRecord.title = '   '),
      },
      {
        name: 'an empty description',
        field: 'description',
        clear: () => (component.medicalRecord.description = ''),
      },
      {
        name: 'a whitespace-only description',
        field: 'description',
        clear: () => (component.medicalRecord.description = ' \n '),
      },
      { name: 'no date', field: 'date', clear: () => (component.medicalRecord.date = '') },
    ];

    for (const { name, field, clear } of missingCases) {
      it(`should send nothing and mark only the ${field} with ${name}, then send once it is filled`, async () => {
        fillForm();
        clear();
        await render();

        expect(component.isFormValid).toBeFalse();
        expect(submitBtn().disabled).toBeFalse();

        component.submitMedicalRecord();
        await render();

        expect(medicalRecordService.createMedicalRecord).not.toHaveBeenCalled();
        expect(router.navigate).not.toHaveBeenCalled();
        expect(markedFields()).toEqual([field]);
        expect(component.titleModel.invalid).toBe(field === 'title');
        expect(component.descriptionModel.invalid).toBe(field === 'description');

        fillForm();
        await render();
        expect(markedFields()).toEqual([]);

        component.submitMedicalRecord();

        expect(medicalRecordService.createMedicalRecord).toHaveBeenCalledTimes(1);
      });
    }

    it('should mark a touched blank title or description without a submit, and clear it once filled', async () => {
      component.medicalRecord.title = '  ';
      component.medicalRecord.description = '';
      await render();
      expect(component.titleModel.touched).toBeFalse();

      await blurField('ion-input');
      await render();

      expect(component.titleModel.touched).toBeTrue();
      expect(component.titleModel.hasError('notBlank')).toBeTrue();
      expect(markedFields()).toEqual(['title']);

      expect(component.descriptionModel.touched).toBeFalse();
      await blurField('ion-textarea');
      await render();
      expect(component.descriptionModel.touched).toBeTrue();
      expect(component.descriptionModel.hasError('notBlank')).toBeTrue();
      expect(markedFields()).toEqual(['title', 'description']);

      component.medicalRecord.title = 'x';
      component.medicalRecord.description = 'y';
      await render();

      expect(component.titleModel.valid).toBeTrue();
      expect(component.descriptionModel.valid).toBeTrue();
      expect(markedFields()).toEqual([]);
      expect(medicalRecordService.createMedicalRecord).not.toHaveBeenCalled();
    });

    it('should mark the date when the picker closes without one, and clear it once picked', async () => {
      component.openDatePicker();
      component.onDateModalDismissed();
      await render();

      expect(component.showDateModal).toBeFalse();
      expect(markedFields()).toEqual(['date']);

      component.medicalRecord.date = '2026-12-21T10:30:00';
      await render();

      expect(markedFields()).toEqual([]);
    });

    it('should mark the type only after a submit, and clear it once a type is selected', async () => {
      fillForm();
      component.selectedMedicalType = null;
      component.onDateModalDismissed();
      await render();
      expect(fieldError('type')).toBeNull();

      component.submitMedicalRecord();
      await render();
      expect(markedFields()).toEqual(['type']);

      component.selectMedicalType(MedicalRecordTypes.CHECKUP);
      await render();
      expect(markedFields()).toEqual([]);
    });

    it('should send a valid form without a photo once, with an empty imageBase64', async () => {
      fillForm();
      await render();

      expect(component.isFormValid).toBeTrue();
      expect(submitBtn().disabled).toBeFalse();

      component.submitMedicalRecord();

      expect(medicalRecordService.createMedicalRecord).toHaveBeenCalledTimes(1);
      expect(sentPayload().imageBase64).toBe('');
      expect(markedFields()).toEqual([]);
    });
  });

  describe('record date', () => {
    afterEach(removeDatePickerSheets);

    const dateLabel = () =>
      host()
        .querySelector('ion-item:has(ion-icon[name="calendar-outline"]) ion-label')
        ?.textContent?.trim();

    for (const picked of ['2026-01-10T00:30:00', '2026-01-10T23:30:00']) {
      it(`should send the pick ${picked} as 2026-01-10`, () => {
        fillForm();
        component.medicalRecord.date = picked;

        component.submitMedicalRecord();

        expect(medicalRecordService.createMedicalRecord).toHaveBeenCalledTimes(1);
        expect(sentPayload().date).toBe('2026-01-10');
      });
    }

    const labelCases: [string, string][] = [
      ['2026-01-10T00:30:00', '10-01-2026'],
      ['2026-01-10T23:30:00', '10-01-2026'],
      ['2026-01-01T00:00:00', '01-01-2026'],
      ['2026-01-31T23:59:00', '31-01-2026'],
      ['2025-12-31T23:59:00', '31-12-2025'],
    ];
    for (const [picked, label] of labelCases) {
      it(`should label the pick ${picked} as ${label}`, async () => {
        component.medicalRecord.date = picked;
        await render();

        expect(dateLabel()).toBe(label);
      });
    }

    const picker = (): DatePickerSheetComponent =>
      fixture.debugElement.query(By.directive(DatePickerSheetComponent)).componentInstance;

    it('should open the picker on the stored date', async () => {
      component.medicalRecord.date = '2021-04-10T12:00:00';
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

      expect(component.medicalRecord.date).toBe('2021-04-10T12:00:00');
      expect(component.showDateModal).toBeFalse();
      expect(picker().isOpen).toBeFalse();
      expect(fieldError('date')).toBeNull();
      expect(dateLabel()).toBe('10-04-2021');
    });

    it('should keep the earlier date when the picker closes without a confirm', async () => {
      component.medicalRecord.date = '2021-04-10T12:00:00';
      component.openDatePicker();
      await render();

      picker().closed.emit();
      await render();

      expect(component.medicalRecord.date).toBe('2021-04-10T12:00:00');
      expect(component.showDateModal).toBeFalse();
      expect(fieldError('date')).toBeNull();
      expect(dateLabel()).toBe('10-04-2021');
    });

    it('should keep the placeholder and mark the field when the picker closes without a date', async () => {
      component.openDatePicker();
      await render();

      picker().closed.emit();
      await render();

      expect(component.medicalRecord.date).toBe('');
      expect(component.showDateModal).toBeFalse();
      expect(fieldError('date')).not.toBeNull();
      expect(dateLabel()).toBe('Fecha de registro');
    });

    it('should show the placeholder while no date is picked', async () => {
      await render();

      expect(dateLabel()).toBe('Fecha de registro');
    });

    it('should treat an unreadable date as missing and send nothing', async () => {
      fillForm();
      component.medicalRecord.date = 'garbage';
      await render();

      expect(component.isFormValid).toBeFalse();
      component.submitMedicalRecord();
      await render();

      expect(medicalRecordService.createMedicalRecord).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
      expect(markedFields()).toEqual(['date']);
      expect(dateLabel()).toBe('');
    });
  });

  describe('while saving', () => {
    it('should send one request for rapid taps and keep the button disabled only while it is in flight', async () => {
      const response = new Subject<MedicalRecord>();
      medicalRecordService.createMedicalRecord.and.returnValue(response);
      spyOn(console, 'error');
      fillForm();
      await render();
      expect(submitBtn().disabled).toBeFalse();

      component.submitMedicalRecord();
      component.submitMedicalRecord();
      component.submitMedicalRecord();
      await render();

      expect(medicalRecordService.createMedicalRecord).toHaveBeenCalledTimes(1);
      expect(component.isSubmitting).toBeTrue();
      expect(submitBtn().disabled).toBeTrue();

      response.error(new Error('boom'));
      await render();

      expect(component.isSubmitting).toBeFalse();
      expect(submitBtn().disabled).toBeFalse();
    });

    it('should stay disabled after a successful save while navigating away', async () => {
      const response = new Subject<MedicalRecord>();
      medicalRecordService.createMedicalRecord.and.returnValue(response);
      fillForm();

      component.submitMedicalRecord();
      component.submitMedicalRecord();
      response.next({
        id: 1,
        petId: 7,
        title: 'Control anual',
        type: MedicalRecordTypes.CHECKUP,
        description: 'Todo bien',
        date: '2026-12-21T10:30:00',
      });
      await render();

      expect(medicalRecordService.createMedicalRecord).toHaveBeenCalledTimes(1);
      expect(router.navigate).toHaveBeenCalledTimes(1);
      expect(component.isSubmitting).toBeTrue();
      expect(submitBtn().disabled).toBeTrue();
    });
  });

  describe('when saving fails', () => {
    for (const status of [400, 404, 500, 0]) {
      it(`should show the error toast for ${status}, keep the values and allow a retry`, async () => {
        spyOn(console, 'error');
        medicalRecordService.createMedicalRecord.and.returnValue(
          throwError(() => new HttpErrorResponse({ status })),
        );
        fillForm();
        component.uploadedImage = 'data:image/jpeg;base64,AAAA';
        await render();

        component.submitMedicalRecord();
        await render();

        expect(toastController.create).toHaveBeenCalledOnceWith({
          message: 'No pudimos guardar el registro. Inténtalo de nuevo.',
          color: 'danger',
          duration: 3000,
          position: 'bottom',
        });
        expect(toast.present).toHaveBeenCalledTimes(1);
        expect(router.navigate).not.toHaveBeenCalled();
        expect(component.selectedMedicalType).toBe(MedicalRecordTypes.CHECKUP);
        expect(component.medicalRecord).toEqual({
          title: 'Control anual',
          description: 'Todo bien',
          date: '2026-12-21T10:30:00',
        });
        expect(component.uploadedImage).toBe('data:image/jpeg;base64,AAAA');
        expect(component.isSubmitting).toBeFalse();
        expect(submitBtn().disabled).toBeFalse();
        expect(markedFields()).toEqual([]);

        component.submitMedicalRecord();

        expect(medicalRecordService.createMedicalRecord).toHaveBeenCalledTimes(2);
      });
    }

    it('should leave a 401 to the session handler and show no toast', async () => {
      const consoleError = spyOn(console, 'error');
      const unauthorized = new HttpErrorResponse({ status: 401 });
      medicalRecordService.createMedicalRecord.and.returnValue(throwError(() => unauthorized));
      fillForm();

      component.submitMedicalRecord();
      await render();

      expect(toastController.create).not.toHaveBeenCalled();
      expect(consoleError).toHaveBeenCalledWith('Error creating medical record', unauthorized);
      expect(router.navigate).not.toHaveBeenCalled();
      expect(component.isSubmitting).toBeFalse();
    });

    it('should log, not throw, when the toast itself fails', async () => {
      const consoleError = spyOn(console, 'error');
      const toastFailure = new Error('toast failed');
      toastController.create.and.rejectWith(toastFailure);
      medicalRecordService.createMedicalRecord.and.returnValue(
        throwError(() => new HttpErrorResponse({ status: 500 })),
      );
      fillForm();

      component.submitMedicalRecord();
      await render();

      expect(consoleError).toHaveBeenCalledWith('Error showing the save error toast', toastFailure);
      expect(component.isSubmitting).toBeFalse();
      expect(submitBtn().disabled).toBeFalse();
    });

    it('should not show a toast after a successful save', async () => {
      fillForm();

      component.submitMedicalRecord();
      await render();

      expect(toastController.create).not.toHaveBeenCalled();
    });
  });

  describe('type tiles', () => {
    const tiles = () => Array.from(host().querySelectorAll<HTMLElement>('.type-button'));

    it('should show the three type tiles with their labels and icons, in order', async () => {
      await render();

      const labels = tiles().map((tile) => tile.querySelector('span')?.textContent?.trim());
      // [name] is bound as a property on ion-icon, so read the element property.
      const icons = tiles().map((tile) => tile.querySelector<HTMLIonIconElement>('ion-icon')?.name);

      expect(labels).toEqual(['Vacuna', 'Chequeo', 'Cirugía']);
      expect(icons).toEqual(['medkit-outline', 'search-outline', 'bandage-outline']);
      const translate = TestBed.inject(TranslateService);
      expect(labels).toEqual(
        MEDICAL_RECORD_TYPE_OPTIONS.map((option) => translate.instant(option.labelKey)),
      );
      expect(icons).toEqual(MEDICAL_RECORD_TYPE_OPTIONS.map((option) => option.icon));
    });

    it('should send the type code, not its label, for the tapped tile', async () => {
      await render();

      tiles()[2].click();
      component.medicalRecord = {
        title: 'Castración',
        description: 'Sin complicaciones',
        date: '2026-12-21T10:30:00',
      };
      await render();

      component.submitMedicalRecord();

      expect(medicalRecordService.createMedicalRecord).toHaveBeenCalledTimes(1);
      expect(sentPayload().type).toBe(MedicalRecordTypes.SURGERY);
      expect(sentPayload().type as string).toBe('SURGERY');
    });
  });

  describe('uploadPhoto', () => {
    let getPhoto: jasmine.Spy;
    let getPlatform: jasmine.Spy;

    const thumbnail = () =>
      host().querySelector<HTMLImageElement>('.photo-slot:not(.empty) img')?.getAttribute('src');
    const emptySlot = () => host().querySelector('.photo-slot.empty');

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

    it('should replace the empty slot with the chosen photo', async () => {
      await render();
      expect(emptySlot()).not.toBeNull();

      await component.uploadPhoto();
      await render();

      expect(component.uploadedImage).toBe('data:image/jpeg;base64,abc123');
      expect(thumbnail()).toBe('data:image/jpeg;base64,abc123');
      expect(emptySlot()).toBeNull();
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

    for (const message of rejections) {
      it(`should keep the form as it was when no photo is added: ${message}`, async () => {
        const warn = spyOn(console, 'warn');
        const failure = new Error(message);
        getPhoto.and.rejectWith(failure);
        fillForm();
        await render();

        await expectAsync(component.uploadPhoto()).toBeResolved();
        await render();

        expect(component.uploadedImage).toBe('');
        expect(thumbnail()).toBeUndefined();
        expect(emptySlot()).not.toBeNull();
        expect(component.selectedMedicalType).toBe(MedicalRecordTypes.CHECKUP);
        expect(component.medicalRecord).toEqual({
          title: 'Control anual',
          description: 'Todo bien',
          date: '2026-12-21T10:30:00',
        });
        expect(warn).toHaveBeenCalledOnceWith('No photo was added', failure);
      });
    }

    it('should still save the record without a photo after one was not added', async () => {
      spyOn(console, 'warn');
      getPhoto.and.rejectWith(new Error('User denied access to photos'));
      fillForm();

      await component.uploadPhoto();
      component.submitMedicalRecord();

      expect(medicalRecordService.createMedicalRecord).toHaveBeenCalledTimes(1);
      expect(sentPayload().imageBase64).toBe('');
      expect(router.navigate).toHaveBeenCalledOnceWith(['/pet-details', '7'], {
        state: { reload: true },
      });
    });
  });
});

describe('MedicalRecordCreationPage in English', () => {
  let component: MedicalRecordCreationPage;
  let fixture: ComponentFixture<MedicalRecordCreationPage>;
  let medicalRecordService: jasmine.SpyObj<MedicalRecordService>;
  let toastController: jasmine.SpyObj<ToastController>;

  const host = (): HTMLElement => fixture.nativeElement;
  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(() => {
    medicalRecordService = jasmine.createSpyObj<MedicalRecordService>('MedicalRecordService', [
      'createMedicalRecord',
    ]);
    toastController = jasmine.createSpyObj<ToastController>('ToastController', ['create']);
    toastController.create.and.resolveTo({
      present: () => Promise.resolve(),
    } as unknown as HTMLIonToastElement);

    TestBed.configureTestingModule({
      imports: [MedicalRecordCreationPage],
      providers: [
        ...provideTestTranslations('en'),
        provideIonicAngular({ animated: false }),
        provideRouter([]),
        { provide: MedicalRecordService, useValue: medicalRecordService },
        { provide: ToastController, useValue: toastController },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: '7' }) } },
        },
      ],
    });

    fixture = TestBed.createComponent(MedicalRecordCreationPage);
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
    const tiles = Array.from(host().querySelectorAll('.type-button span')).map((span) =>
      span.textContent?.trim(),
    );

    expect(host().querySelector('h2')?.textContent).toBe('New record');
    expect(tiles).toEqual(['Vaccine', 'Checkup', 'Surgery']);
    expect(placeholders).toEqual(['Name', 'Description']);
    expect(host().textContent).toContain('Record date');
    expect(host().querySelector('.add-medical-record-button')?.textContent?.trim()).toBe(
      'All done!',
    );
    expect(host().querySelector('.cat-image')?.getAttribute('alt')).toBe('Cat logo');
  });

  it('should mark the empty required fields in English', async () => {
    component.submitMedicalRecord();
    await render();

    const errors = Array.from(host().querySelectorAll('.field-error')).map((error) =>
      error.textContent?.trim(),
    );
    expect(errors).toEqual(Array(4).fill('Required field'));
  });

  it('should say in English that the record could not be saved', async () => {
    spyOn(console, 'error');
    medicalRecordService.createMedicalRecord.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );
    component.selectMedicalType(MedicalRecordTypes.CHECKUP);
    component.medicalRecord = {
      title: 'Control anual',
      description: 'Todo bien',
      date: '2026-12-21T10:30:00',
    };

    component.submitMedicalRecord();
    await fixture.whenStable();

    expect(toastController.create).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({ message: "We couldn't save the record. Please try again." }),
    );
  });

  it('should open the native chooser with the English labels on a device', async () => {
    const getPhoto = spyOn(CameraWeb.prototype, 'getPhoto').and.resolveTo({
      base64String: 'abc123',
      format: 'jpeg',
      saved: false,
    } as Photo);
    spyOn(Capacitor, 'getPlatform').and.returnValue('ios');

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
