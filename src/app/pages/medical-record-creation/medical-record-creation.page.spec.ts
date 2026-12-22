import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { of } from 'rxjs';
import { MedicalRecordService } from '@services/medical-record.service';
import { MedicalRecordTypes } from '@shared/enums/medical-record-types.enum';
import { CreateMedicalRecordDto } from '@shared/dtos/create-medical-record.dto';
import { MedicalRecordCreationPage } from './medical-record-creation.page';

describe('MedicalRecordCreationPage', () => {
  let component: MedicalRecordCreationPage;
  let fixture: ComponentFixture<MedicalRecordCreationPage>;
  let medicalRecordService: jasmine.SpyObj<MedicalRecordService>;
  let router: Router;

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

    TestBed.configureTestingModule({
      imports: [MedicalRecordCreationPage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        { provide: MedicalRecordService, useValue: medicalRecordService },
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
      date: '2026-12-21T10:30:00',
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
});
