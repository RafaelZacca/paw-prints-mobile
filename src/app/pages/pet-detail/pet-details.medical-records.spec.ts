import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { of } from 'rxjs';
import { MedicalRecord } from '@models/medical-record.model';
import { Pet } from '@models/pet.model';
import { PetService } from '@services/pet.service';
import { MedicalRecordTypes } from '@shared/enums/medical-record-types.enum';
import { PetGenders } from '@shared/enums/pet-genders.enum';
import { PetTypes } from '@shared/enums/pet-types.enum';
import { registerAppIcons } from '@shared/utils/icon.utils';
import { MEDICAL_RECORD_TYPE_OPTIONS } from '@shared/utils/medical-record.utils';
import { PetDetailsPage } from './pet-details.page';

describe('PetDetailsPage medical records', () => {
  const DEFAULT_RECORD_IMAGE = 'assets/images/default-medical-record.png';
  const RECORD_IMAGE = 'data:image/png;base64,RECORD';

  let petService: jasmine.SpyObj<PetService>;
  let fixture: ComponentFixture<PetDetailsPage>;

  const pet = (medicalRecords: MedicalRecord[]): Pet => ({
    id: '7',
    name: 'Luna',
    description: 'Muy juguetona',
    type: PetTypes.DOG,
    breed: 'Mestiza',
    birthDate: '2020-01-15T12:00:00',
    gender: PetGenders.FEMALE,
    location: 'Montevideo',
    images: [],
    medicalRecords,
  });

  // The type is a plain string so a test can pass values the API enum doesn't have.
  const record = (
    id: number,
    type: string | null,
    extra: Partial<MedicalRecord> = {},
  ): MedicalRecord => ({
    id,
    petId: 7,
    title: `Registro ${id}`,
    type: type as MedicalRecordTypes,
    description: `Detalle ${id}`,
    date: '2026-12-21T10:30:00',
    ...extra,
  });

  const open = async (value: Pet) => {
    petService.getPetById.and.returnValue(of(value));
    fixture = TestBed.createComponent(PetDetailsPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const host = (): HTMLElement => fixture.nativeElement;
  const cards = () => Array.from(host().querySelectorAll<HTMLElement>('.medical-card'));
  const typeLines = () =>
    cards().map((card) => card.querySelector('.sub')?.textContent?.trim() ?? null);

  beforeEach(() => {
    registerAppIcons();
    petService = jasmine.createSpyObj<PetService>('PetService', ['getPetById']);

    TestBed.configureTestingModule({
      imports: [PetDetailsPage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        { provide: PetService, useValue: petService },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: '7' }) } },
        },
      ],
    });
  });

  it('should show each record type with its Spanish label and never the raw code', async () => {
    await open(
      pet([
        record(1, MedicalRecordTypes.VACCINE),
        record(2, MedicalRecordTypes.CHECKUP),
        record(3, MedicalRecordTypes.SURGERY),
      ]),
    );

    expect(typeLines()).toEqual(['Vacuna', 'Chequeo', 'Cirugía']);
    const text = host().textContent ?? '';
    for (const code of ['VACCINE', 'CHECKUP', 'SURGERY']) {
      expect(text).withContext(code).not.toContain(code);
    }
  });

  it('should use the same label as the creation tile for every type', async () => {
    const types = Object.values(MedicalRecordTypes);
    await open(pet(types.map((type, i) => record(i + 1, type))));

    types.forEach((type, i) => {
      const tileLabel = MEDICAL_RECORD_TYPE_OPTIONS.find((option) => option.value === type)?.label;
      expect(typeLines()[i]).withContext(type).toBe(tileLabel!);
    });
  });

  it('should still render the screen with an unknown or missing type', async () => {
    const consoleError = spyOn(console, 'error');

    await open(pet([record(1, 'DENTAL'), record(2, null), record(3, MedicalRecordTypes.VACCINE)]));

    expect(cards().length).toBe(3);
    expect(typeLines()).toEqual(['DENTAL', '', 'Vacuna']);
    expect(cards().map((card) => card.querySelector('h3')?.textContent?.trim())).toEqual([
      'Registro 1',
      'Registro 2',
      'Registro 3',
    ]);
    expect(host().textContent).toContain('Luna');
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('should render the title, description and image of each card as before', async () => {
    await open(
      pet([
        record(1, MedicalRecordTypes.VACCINE, { imageBase64: RECORD_IMAGE }),
        record(2, MedicalRecordTypes.CHECKUP),
      ]),
    );

    const [withImage, withoutImage] = cards();
    expect(withImage.querySelector('h3')?.textContent?.trim()).toBe('Registro 1');
    expect(withImage.querySelector('.medical-text p:last-child')?.textContent?.trim()).toBe(
      'Detalle 1',
    );
    expect(withImage.querySelector('img')?.getAttribute('src')).toBe(RECORD_IMAGE);
    expect(withoutImage.querySelector('h3')?.textContent?.trim()).toBe('Registro 2');
    expect(withoutImage.querySelector('.medical-text p:last-child')?.textContent?.trim()).toBe(
      'Detalle 2',
    );
    expect(withoutImage.querySelector('img')?.getAttribute('src')).toBe(DEFAULT_RECORD_IMAGE);
  });

  it('should show "No posee" and the new record button when there are no records', async () => {
    await open(pet([]));

    expect(cards().length).toBe(0);
    const section = host().querySelector('.medical-info-section');
    expect(section?.textContent).toContain('No posee');
    expect(section?.querySelector('.add-medical-record-button')?.textContent?.trim()).toBe(
      'Nuevo registro',
    );
  });
});
