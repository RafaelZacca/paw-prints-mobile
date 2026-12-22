import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { of } from 'rxjs';
import { Pet } from '@models/pet.model';
import { PetImage } from '@models/pet-image.model';
import { PetService } from '@services/pet.service';
import { PetGenders } from '@shared/enums/pet-genders.enum';
import { PetTypes } from '@shared/enums/pet-types.enum';
import { registerAppIcons } from '@shared/utils/icon.utils';
import { PetDetailsPage } from './pet-details.page';

describe('PetDetailPage', () => {
  let component: PetDetailsPage;
  let fixture: ComponentFixture<PetDetailsPage>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PetDetailsPage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: '7' }) } },
        },
      ],
    });

    fixture = TestBed.createComponent(PetDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('PetDetailsPage images', () => {
  const PLACEHOLDER = '/assets/images/default-pet.png';
  const RED = 'data:image/png;base64,RED';
  const GREEN = 'data:image/png;base64,GREEN';
  const BLUE = 'data:image/png;base64,BLUE';

  let petService: jasmine.SpyObj<PetService>;
  let fixture: ComponentFixture<PetDetailsPage>;

  const basePet = (): Pet => ({
    id: '7',
    name: 'Luna',
    description: 'Muy juguetona',
    type: PetTypes.DOG,
    breed: 'Mestiza',
    birthDate: '2020-01-15T12:00:00',
    gender: PetGenders.FEMALE,
    location: 'Montevideo',
    medicalRecords: [],
  });

  const image = (id: number, imageBase64: string, isDefault: boolean): PetImage => ({
    id,
    petId: 7,
    imageBase64,
    isDefault,
  });

  const open = async (pet: Pet) => {
    petService.getPetById.and.returnValue(of(pet));
    fixture = TestBed.createComponent(PetDetailsPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const host = (): HTMLElement => fixture.nativeElement;
  const bannerStyle = () =>
    host().querySelector<HTMLElement>('.top-banner')?.style.backgroundImage ?? '';
  const thumbSrcs = () =>
    Array.from(host().querySelectorAll<HTMLImageElement>('.photo-slot img')).map((img) =>
      img.getAttribute('src'),
    );
  const ageText = () => host().querySelector('.info-line span')?.textContent?.trim() ?? '';

  const expectFullRenderWithoutImages = () => {
    const component = fixture.componentInstance;
    expect(component.mainImage).toBe(PLACEHOLDER);
    expect(bannerStyle()).toContain('default-pet.png');
    expect(component.petAge).not.toBeNull();
    expect(ageText()).toMatch(/^Edad: \S+/);
    const text = host().textContent ?? '';
    expect(text).toContain('Luna');
    expect(text).toContain('Montevideo');
    expect(text).toContain('Mestiza');
    expect(text).toContain('Información Médica');
    expect(host().querySelector('ion-icon[name="female-outline"]')).not.toBeNull();
    expect(host().querySelector('.custom-type-icon')?.getAttribute('src')).toBe(
      'assets/icons/dog.png',
    );
    expect(host().querySelector('.birthdate')?.textContent?.trim()).toBe('January 15, 2020');
    expect(host().querySelector('.description-section')?.textContent).toContain('Muy juguetona');
    expect(host().querySelector('.photo-section')).toBeNull();
  };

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

  it('should render every field with the placeholder when images is absent', async () => {
    await open(basePet());

    expectFullRenderWithoutImages();
  });

  it('should render every field with the placeholder when images is null', async () => {
    await open({ ...basePet(), images: null } as unknown as Pet);

    expectFullRenderWithoutImages();
  });

  it('should render every field with the placeholder when images is empty', async () => {
    await open({ ...basePet(), images: [] });

    expectFullRenderWithoutImages();
  });

  it('should show the single default image in the banner and one thumbnail', async () => {
    await open({ ...basePet(), images: [image(1, RED, true)] });

    expect(bannerStyle()).toContain(RED);
    expect(thumbSrcs()).toEqual([RED]);
  });

  it('should show the default image in the banner and every thumbnail in order', async () => {
    await open({
      ...basePet(),
      images: [image(1, RED, false), image(2, GREEN, true), image(3, BLUE, false)],
    });

    expect(bannerStyle()).toContain(GREEN);
    expect(thumbSrcs()).toEqual([RED, GREEN, BLUE]);
  });

  it('should keep the placeholder banner when no image is flagged default', async () => {
    await open({ ...basePet(), images: [image(1, RED, false), image(2, BLUE, false)] });

    expect(bannerStyle()).toContain('default-pet.png');
    expect(thumbSrcs()).toEqual([RED, BLUE]);
  });
});
