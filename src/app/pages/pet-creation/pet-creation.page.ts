import { Component, ElementRef, ViewChild } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule, NgModel } from '@angular/forms';
import {
  IonContent,
  IonButton,
  IonIcon,
  IonItem,
  IonLabel,
  IonInput,
  IonTextarea,
  IonModal,
  IonDatetime,
  ToastController,
} from '@ionic/angular/standalone';
import { PetTypes } from '@shared/enums/pet-types.enum';
import { PetService } from '@services/pet.service';
import { Router } from '@angular/router';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { PetGenders } from '@shared/enums/pet-genders.enum';
import { getPetIcon } from '@shared/utils/pet.utils';
import { PHOTO_PROMPT_LABELS } from '@shared/utils/photo.utils';
import { Capacitor } from '@capacitor/core';
import { CreatePetDto } from '@shared/dtos/create-pet.dto';
import { NotBlankValidatorDirective, isBlank } from '@shared/validators/not-blank.validator';

@Component({
  selector: 'app-pet-creation',
  templateUrl: './pet-creation.page.html',
  styleUrls: ['./pet-creation.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonButton,
    IonIcon,
    IonItem,
    IonLabel,
    IonInput,
    IonTextarea,
    IonModal,
    IonDatetime,
    NotBlankValidatorDirective,
  ],
})
export class PetCreationPage {
  @ViewChild('birthDateModal') birthDateModal!: IonModal;
  @ViewChild('fileInput', { static: false }) fileInput!: ElementRef<HTMLInputElement>;
  @ViewChild('nameModel') nameModel!: NgModel;
  @ViewChild('locationModel') locationModel!: NgModel;
  @ViewChild('breedModel') breedModel!: NgModel;
  @ViewChild('descriptionModel') descriptionModel!: NgModel;
  showBirthDateModal = false;
  pet = {
    name: '',
    birthDate: '',
    location: '',
    gender: '',
    breed: '',
    description: '',
  };
  petTypes = Object.values(PetTypes).map((petType) => {
    const petIcon = getPetIcon(petType);

    return {
      label: this.capitalizePetType(petType),
      value: petType,
      icon: petIcon.value,
      iconType: petIcon.type,
    };
  });

  private capitalizePetType(petType: string): string {
    switch (petType) {
      case PetTypes.DOG:
        return 'Perro';
      case PetTypes.CAT:
        return 'Gato';
      case PetTypes.BIRD:
        return 'Pájaro';
      case PetTypes.REPTILE:
        return 'Reptil';
      case PetTypes.FISH:
        return 'Pez';
      case PetTypes.RODENT:
        return 'Roedor';
      case PetTypes.HORSE:
        return 'Caballo';
      case PetTypes.COW:
        return 'Vaca';
      case PetTypes.SHEEP:
        return 'Oveja';
      case PetTypes.GOAT:
        return 'Cabra';
      case PetTypes.PIG:
        return 'Cerdo';
      default:
        return petType;
    }
  }
  genderTypes = [
    { label: 'Hembra', value: PetGenders.FEMALE, icon: 'female-outline' },
    { label: 'Macho', value: PetGenders.MALE, icon: 'male-outline' },
  ];

  selectedType: string | null = null;
  uploadedImages: string[] = [];
  selectedDefaultImage = 'assets/images/default-pet.png';

  // The type can't be un-selected, so it only counts as touched after a submit tap.
  typeTouched = false;
  // The gender can't be un-selected either, so it only counts as touched after a submit tap.
  genderTouched = false;
  // Set when the date picker is closed (with or without a date) or after a submit tap.
  birthDateTouched = false;
  // True while a save is in flight (and while navigating away after a successful one).
  isSubmitting = false;

  constructor(
    private petService: PetService,
    private router: Router,
    private location: Location,
    private toastController: ToastController,
  ) {}

  selectPetType(type: string) {
    this.selectedType = type;
  }

  selectGender(gender: PetGenders) {
    this.pet.gender = gender;
  }

  async uploadPhoto() {
    if (Capacitor.getPlatform() === 'web') {
      // We are running on a browser — fallback to file input
      this.triggerFileInput();
    } else {
      // Normal device (iOS/Android)
      try {
        const image = await Camera.getPhoto({
          quality: 90,
          allowEditing: false,
          resultType: CameraResultType.Base64,
          source: CameraSource.Prompt,
          ...PHOTO_PROMPT_LABELS,
        });

        if (image.base64String) {
          this.uploadedImages.push(`data:image/jpeg;base64,${image.base64String}`);
        }
      } catch (error) {
        // Cancelling, denied access or no camera: the form stays as it was.
        console.warn('No photo was added', error);
      }
    }
  }

  cancel() {
    this.pet = {
      name: '',
      birthDate: '',
      location: '',
      gender: '',
      breed: '',
      description: '',
    };
    this.selectedType = null;
    this.uploadedImages = [];
    this.typeTouched = false;
    this.genderTouched = false;
    this.birthDateTouched = false;
  }

  get isFormValid(): boolean {
    return (
      this.selectedType !== null &&
      !isBlank(this.pet.name) &&
      !isBlank(this.pet.birthDate) &&
      !isBlank(this.pet.location) &&
      !isBlank(this.pet.gender) &&
      !isBlank(this.pet.breed) &&
      !isBlank(this.pet.description)
    );
  }

  get isTypeMissing(): boolean {
    return this.typeTouched && this.selectedType === null;
  }

  get isGenderMissing(): boolean {
    return this.genderTouched && isBlank(this.pet.gender);
  }

  get isBirthDateMissing(): boolean {
    return this.birthDateTouched && isBlank(this.pet.birthDate);
  }

  get isNameMissing(): boolean {
    return !!this.nameModel?.touched && isBlank(this.pet.name);
  }

  get isLocationMissing(): boolean {
    return !!this.locationModel?.touched && isBlank(this.pet.location);
  }

  get isBreedMissing(): boolean {
    return !!this.breedModel?.touched && isBlank(this.pet.breed);
  }

  get isDescriptionMissing(): boolean {
    return !!this.descriptionModel?.touched && isBlank(this.pet.description);
  }

  submitPet() {
    // Checked here, not only through [disabled]: two taps in the same frame both reach this
    // handler before change detection re-renders the button.
    if (this.isSubmitting) {
      return;
    }

    const type = this.selectedType;
    if (!this.isFormValid || type === null) {
      this.markRequiredFieldsAsTouched();
      return;
    }

    this.isSubmitting = true;
    const petPayload: CreatePetDto = {
      ...this.pet,
      type,
    };

    this.petService.createPetWithImages(petPayload, this.uploadedImages).subscribe({
      next: (createdPet) => {
        console.log('Pet and images created!', createdPet);
        this.router.navigate(['/tabs/home']);
      },
      error: (error) => {
        console.error('Error creating pet and images', error);
        this.isSubmitting = false;
        this.presentSaveErrorToast().catch((toastErr) =>
          console.error('Error showing the save error toast', toastErr),
        );
      },
    });
  }

  openDatePicker() {
    this.showBirthDateModal = true;
  }

  onBirthDateSelected() {
    this.showBirthDateModal = false;
  }

  onBirthDateModalDismissed() {
    this.showBirthDateModal = false;
    this.birthDateTouched = true;
  }

  triggerFileInput() {
    this.fileInput.nativeElement.click();
  }

  handleFileInput(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result as string;
        this.uploadedImages.push(base64);
      };
      reader.readAsDataURL(file);
    }
  }

  goBack() {
    this.location.back();
  }

  private async presentSaveErrorToast() {
    const toast = await this.toastController.create({
      message: 'No pudimos guardar la mascota. Inténtalo de nuevo.',
      color: 'danger',
      duration: 3000,
      position: 'bottom',
    });
    await toast.present();
  }

  private markRequiredFieldsAsTouched() {
    this.typeTouched = true;
    this.genderTouched = true;
    this.birthDateTouched = true;
    this.nameModel.control.markAsTouched();
    this.locationModel.control.markAsTouched();
    this.breedModel.control.markAsTouched();
    this.descriptionModel.control.markAsTouched();
  }
}
