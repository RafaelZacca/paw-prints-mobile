import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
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
import { provideTestTranslations } from '../../core/testing/translate';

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
  const dateLines = () =>
    cards().map((card) => card.querySelector('.record-date')?.textContent?.trim() ?? null);
  const nextDueLines = () =>
    cards().map((card) => card.querySelector('.record-next-due-date')?.textContent?.trim() ?? null);
  const titles = () => cards().map((card) => card.querySelector('h3')?.textContent?.trim());

  // The page's elements only get computed styles once ion-content has rendered its slot.
  const waitForContentSlot = async () => {
    const content = host().querySelector('ion-content')!;
    for (let i = 0; !content.shadowRoot?.querySelector('slot') && i < 50; i++) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    expect(content.shadowRoot?.querySelector('slot'))
      .withContext('ion-content rendered its slot')
      .toBeTruthy();
  };

  beforeEach(() => {
    registerAppIcons();
    petService = jasmine.createSpyObj<PetService>('PetService', ['getPetById']);

    TestBed.configureTestingModule({
      imports: [PetDetailsPage],
      providers: [
        ...provideTestTranslations(),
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
      const tileKey = MEDICAL_RECORD_TYPE_OPTIONS.find((option) => option.value === type)?.labelKey;
      const tileLabel = TestBed.inject(TranslateService).instant(tileKey!);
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

  it("should show each record's date as dd-MM-yyyy, in the order received", async () => {
    await open(
      pet([
        record(1, MedicalRecordTypes.VACCINE, { date: '2026-01-10' }),
        record(2, MedicalRecordTypes.CHECKUP, { date: '2025-06-05' }),
        record(3, MedicalRecordTypes.SURGERY, { date: '2024-11-30' }),
      ]),
    );

    expect(dateLines()).toEqual(['10-01-2026', '05-06-2025', '30-11-2024']);
    expect(titles()).toEqual(['Registro 1', 'Registro 2', 'Registro 3']);
  });

  it('should show the stored calendar day whatever the time zone', async () => {
    await open(
      pet([
        record(1, MedicalRecordTypes.VACCINE, { date: '2026-01-01' }),
        record(2, MedicalRecordTypes.CHECKUP, { date: '2026-03-01' }),
        record(3, MedicalRecordTypes.SURGERY, { date: '2025-12-31' }),
        record(4, MedicalRecordTypes.VACCINE, { date: '2026-03-01T00:00:00.000Z' }),
      ]),
    );

    expect(dateLines()).toEqual(['01-01-2026', '01-03-2026', '31-12-2025', '01-03-2026']);
  });

  describe('with a missing or invalid date', () => {
    beforeEach(() => {
      jasmine.clock().install();
      jasmine.clock().mockDate(new Date(2026, 5, 15));
    });

    afterEach(() => {
      jasmine.clock().uninstall();
    });

    it('should leave the date out of that card and keep the rest of the screen', async () => {
      const consoleError = spyOn(console, 'error');
      const { date: _date, ...noDate } = record(1, MedicalRecordTypes.VACCINE);

      await open(
        pet([
          noDate as MedicalRecord,
          record(2, MedicalRecordTypes.CHECKUP, { date: null as unknown as string }),
          record(3, MedicalRecordTypes.SURGERY, { date: '' }),
          record(4, MedicalRecordTypes.VACCINE, { date: '2026-02-30' }),
          record(5, MedicalRecordTypes.CHECKUP, { date: 'garbage' }),
          record(6, MedicalRecordTypes.SURGERY, { date: '2026-01-10' }),
        ]),
      );

      expect(cards().length).toBe(6);
      expect(titles()).toEqual([1, 2, 3, 4, 5, 6].map((id) => `Registro ${id}`));
      expect(typeLines()).toEqual(['Vacuna', 'Chequeo', 'Cirugía', 'Vacuna', 'Chequeo', 'Cirugía']);
      cards().forEach((card, i) => {
        expect(card.querySelector('.medical-text p:last-child')?.textContent?.trim())
          .withContext(`card ${i + 1}`)
          .toBe(`Detalle ${i + 1}`);
      });
      expect(dateLines()).toEqual([null, null, null, null, null, '10-01-2026']);
      expect(cards().filter((card) => card.querySelector('.record-dates')).length).toBe(1);

      const text = host().querySelector('.medical-info-section')?.textContent ?? '';
      for (const unwanted of ['Invalid Date', 'NaN', '15-06-2026']) {
        expect(text).withContext(unwanted).not.toContain(unwanted);
      }
      expect(consoleError).not.toHaveBeenCalled();
    });

    it('should leave out a missing or invalid next dose, and show a valid one alone', async () => {
      const consoleError = spyOn(console, 'error');

      await open(
        pet([
          record(1, MedicalRecordTypes.VACCINE, { date: '2026-01-10', nextDueDate: null }),
          record(2, MedicalRecordTypes.VACCINE, { date: '2026-01-10' }),
          record(3, MedicalRecordTypes.VACCINE, { date: '2026-01-10', nextDueDate: '' }),
          record(4, MedicalRecordTypes.VACCINE, { date: '2026-01-10', nextDueDate: '2027-02-30' }),
          record(5, MedicalRecordTypes.VACCINE, { date: '2026-01-10', nextDueDate: 'garbage' }),
          record(6, MedicalRecordTypes.VACCINE, { date: 'garbage', nextDueDate: '2027-01-10' }),
          record(7, MedicalRecordTypes.VACCINE, { date: 'garbage', nextDueDate: 'garbage' }),
        ]),
      );

      expect(cards().length).toBe(7);
      expect(dateLines()).toEqual([
        '10-01-2026',
        '10-01-2026',
        '10-01-2026',
        '10-01-2026',
        '10-01-2026',
        null,
        null,
      ]);
      expect(nextDueLines()).toEqual([
        null,
        null,
        null,
        null,
        null,
        'Próxima dosis: 10-01-2027',
        null,
      ]);
      cards()
        .slice(0, 5)
        .forEach((card, i) => {
          const dates = card.querySelector('.record-dates')!;
          expect(dates.children.length)
            .withContext(`card ${i + 1}`)
            .toBe(1);
          expect(card.textContent)
            .withContext(`card ${i + 1}`)
            .not.toContain('Próxima dosis');
        });
      expect(cards()[5].querySelector('.record-dates')?.children.length).toBe(1);
      expect(cards()[6].querySelector('.record-dates')).toBeNull();

      const text = host().querySelector('.medical-info-section')?.textContent ?? '';
      for (const unwanted of ['Invalid Date', 'NaN', '15-06-2026']) {
        expect(text).withContext(unwanted).not.toContain(unwanted);
      }
      expect(consoleError).not.toHaveBeenCalled();
    });
  });

  describe('next dose', () => {
    it('should show the next dose next to the record date', async () => {
      await open(
        pet([
          record(1, MedicalRecordTypes.VACCINE, { date: '2026-01-10', nextDueDate: '2027-01-10' }),
        ]),
      );

      expect(dateLines()).toEqual(['10-01-2026']);
      expect(nextDueLines()).toEqual(['Próxima dosis: 10-01-2027']);
      const dates = cards()[0].querySelector('.record-dates')!;
      expect(dates.querySelector('.record-date')).not.toBeNull();
      expect(dates.querySelector('.record-next-due-date')).not.toBeNull();
    });

    it('should show a past next dose the same way as a future one', async () => {
      await open(
        pet([
          record(1, MedicalRecordTypes.VACCINE, { date: '2026-01-10', nextDueDate: '2027-01-10' }),
          record(2, MedicalRecordTypes.VACCINE, { date: '2026-01-10', nextDueDate: '2020-01-10' }),
        ]),
      );
      await waitForContentSlot();

      expect(nextDueLines()).toEqual(['Próxima dosis: 10-01-2027', 'Próxima dosis: 10-01-2020']);
      const [future, past] = cards().map(
        (card) => card.querySelector<HTMLElement>('.record-next-due-date')!,
      );
      expect(past.className).toBe(future.className);
      expect(getComputedStyle(past).color).toBe(getComputedStyle(future).color);
      expect(getComputedStyle(past).fontSize).toBe(getComputedStyle(future).fontSize);
      expect(getComputedStyle(future).fontSize).toBe('12px');
    });

    it('should show the stored next dose day whatever the time zone', async () => {
      await open(
        pet([
          record(1, MedicalRecordTypes.VACCINE, { nextDueDate: '2027-01-01' }),
          record(2, MedicalRecordTypes.VACCINE, { nextDueDate: '2027-03-01' }),
          record(3, MedicalRecordTypes.VACCINE, { nextDueDate: '2026-12-31' }),
          record(4, MedicalRecordTypes.VACCINE, { nextDueDate: '2027-01-01T00:00:00.000Z' }),
        ]),
      );

      expect(nextDueLines()).toEqual([
        'Próxima dosis: 01-01-2027',
        'Próxima dosis: 01-03-2027',
        'Próxima dosis: 31-12-2026',
        'Próxima dosis: 01-01-2027',
      ]);
    });

    it('should wrap the next dose inside a narrow card without splitting the date', async () => {
      await open(
        pet([
          record(1, MedicalRecordTypes.VACCINE, { date: '2026-01-10', nextDueDate: '2027-01-10' }),
        ]),
      );
      await waitForContentSlot();

      // The 100px image plus the text column a 320px screen leaves.
      const card = cards()[0];
      card.style.width = '232px';
      const nextDue = card.querySelector<HTMLElement>('.record-next-due-date')!;
      const cardRect = card.getBoundingClientRect();
      const nextDueRect = nextDue.getBoundingClientRect();

      expect(nextDueRect.left).toBeGreaterThanOrEqual(cardRect.left);
      expect(nextDueRect.right).toBeLessThanOrEqual(cardRect.right);
      expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);

      const date = nextDue.querySelector('.record-next-due-date-value')!;
      const range = document.createRange();
      range.selectNodeContents(date);
      expect(date.textContent).toBe('10-01-2027');
      expect(range.getClientRects().length).withContext('lines the date spans').toBe(1);
      // Too long for one line here, so the date moved under the label.
      expect(date.getBoundingClientRect().top).toBeGreaterThan(nextDueRect.top);
      expect(date.getBoundingClientRect().left).toBe(nextDueRect.left);
      expect(getComputedStyle(card.querySelector('.record-date')!).whiteSpace).toBe('nowrap');
    });

    it('should show the next dose in English', async () => {
      TestBed.inject(TranslateService).use('en');
      await open(
        pet([
          record(1, MedicalRecordTypes.VACCINE, { date: '2026-01-10', nextDueDate: '2027-01-10' }),
        ]),
      );

      expect(nextDueLines()).toEqual(['Next dose: 10-01-2027']);
    });
  });

  it('should keep the date on one line', async () => {
    await open(pet([record(1, MedicalRecordTypes.VACCINE, { date: '2026-01-10' })]));

    // The page's elements only get computed styles once ion-content has rendered its slot.
    const content = host().querySelector('ion-content')!;
    for (let i = 0; !content.shadowRoot?.querySelector('slot') && i < 50; i++) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    expect(content.shadowRoot?.querySelector('slot'))
      .withContext('ion-content rendered its slot')
      .toBeTruthy();

    const date = cards()[0].querySelector<HTMLElement>('.record-date')!;
    expect(getComputedStyle(date).whiteSpace).toBe('nowrap');
  });

  it('should show the date of a record added while away when the page is entered again', async () => {
    await open(pet([record(1, MedicalRecordTypes.VACCINE, { date: '2025-06-05' })]));

    petService.getPetById.and.returnValue(
      of(
        pet([
          record(1, MedicalRecordTypes.VACCINE, { date: '2025-06-05' }),
          record(2, MedicalRecordTypes.CHECKUP, { date: '2026-01-10' }),
        ]),
      ),
    );
    fixture.componentInstance.ionViewWillEnter();
    fixture.detectChanges();

    expect(dateLines()).toEqual(['05-06-2025', '10-01-2026']);
  });
});
