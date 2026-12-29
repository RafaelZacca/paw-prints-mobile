import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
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
  ToastController,
} from '@ionic/angular/standalone';
import { ActivatedRoute, Router } from '@angular/router';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';
import { MedicalRecordTypes } from '@shared/enums/medical-record-types.enum';
import { MEDICAL_RECORD_TYPE_OPTIONS } from '@shared/utils/medical-record.utils';
import { photoPromptLabels } from '@shared/utils/photo.utils';
import { isUnauthorized } from '@shared/utils/http-error.utils';
import { MedicalRecordService } from '@services/medical-record.service';
import { CreateMedicalRecordDto } from '@shared/dtos/create-medical-record.dto';
import { NotBlankValidatorDirective, isBlank } from '@shared/validators/not-blank.validator';
import { toCalendarDate } from '@shared/utils/calendar-date.utils';
import { CalendarDatePipe } from '@shared/pipes/calendar-date.pipe';
import { DatePickerSheetComponent } from '@shared/components/date-picker-sheet/date-picker-sheet.component';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-medical-record-creation',
  templateUrl: './medical-record-creation.page.html',
  styleUrls: ['./medical-record-creation.page.scss'],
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
    NotBlankValidatorDirective,
    CalendarDatePipe,
    DatePickerSheetComponent,
    TranslatePipe,
  ],
})
export class MedicalRecordCreationPage implements OnInit {
  @ViewChild('fileInput', { static: false }) fileInput!: ElementRef<HTMLInputElement>;
  @ViewChild('titleModel') titleModel!: NgModel;
  @ViewChild('descriptionModel') descriptionModel!: NgModel;

  petId: string | null = null;
  showDateModal = false;
  medicalRecord = {
    title: '',
    description: '',
    date: '',
  };
  medicalRecordTypes = MEDICAL_RECORD_TYPE_OPTIONS;

  selectedMedicalType: MedicalRecordTypes | null = null;

  uploadedImage: string = '';

  // The type can't be un-selected, so it only counts as touched after a submit tap.
  typeTouched = false;
  // Set when the date picker is closed (with or without a date) or after a submit tap.
  dateTouched = false;
  // True while a save is in flight (and while navigating away after a successful one).
  isSubmitting = false;

  constructor(
    private location: Location,
    private medicalRecordService: MedicalRecordService,
    private route: ActivatedRoute,
    private router: Router,
    private toastController: ToastController,
    private translate: TranslateService,
  ) {}

  ngOnInit() {
    this.petId = this.route.snapshot.paramMap.get('id');
  }

  selectMedicalType(type: MedicalRecordTypes) {
    this.selectedMedicalType = type;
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
          ...photoPromptLabels(this.translate),
        });

        if (image.base64String) {
          this.uploadedImage = `data:image/jpeg;base64,${image.base64String}`;
        }
      } catch (error) {
        // Cancelling, denied access or no camera: the form stays as it was.
        console.warn('No photo was added', error);
      }
    }
  }

  cancel() {
    this.medicalRecord = {
      title: '',
      description: '',
      date: '',
    };
    this.selectedMedicalType = null;
    this.uploadedImage = '';
  }

  get isFormValid(): boolean {
    return (
      this.selectedMedicalType !== null &&
      !isBlank(this.medicalRecord.title) &&
      !isBlank(this.medicalRecord.description) &&
      toCalendarDate(this.medicalRecord.date) !== null
    );
  }

  get isTypeMissing(): boolean {
    return this.typeTouched && this.selectedMedicalType === null;
  }

  get isTitleMissing(): boolean {
    return !!this.titleModel?.touched && isBlank(this.medicalRecord.title);
  }

  get isDescriptionMissing(): boolean {
    return !!this.descriptionModel?.touched && isBlank(this.medicalRecord.description);
  }

  get isDateMissing(): boolean {
    return this.dateTouched && toCalendarDate(this.medicalRecord.date) === null;
  }

  submitMedicalRecord() {
    // Checked here, not only through [disabled]: two taps in the same frame both reach this
    // handler before change detection re-renders the button.
    if (this.isSubmitting) {
      return;
    }

    const type = this.selectedMedicalType;
    const date = toCalendarDate(this.medicalRecord.date);
    if (!this.isFormValid || type === null || date === null) {
      this.markRequiredFieldsAsTouched();
      return;
    }

    this.isSubmitting = true;
    const medicalRecordPayload: CreateMedicalRecordDto = {
      ...this.medicalRecord,
      date,
      type,
      imageBase64: this.uploadedImage,
      petId: Number(this.petId),
    };

    this.medicalRecordService.createMedicalRecord(medicalRecordPayload).subscribe({
      next: (createdRecord) => {
        console.log('Medical Record created:', createdRecord);
        this.router.navigate(['/pet-details', this.petId], { state: { reload: true } });
      },
      error: (err) => {
        console.error('Error creating medical record', err);
        this.isSubmitting = false;
        // The session handler ends the session on a 401 and shows its own message.
        if (isUnauthorized(err)) {
          return;
        }
        this.presentSaveErrorToast().catch((toastErr) =>
          console.error('Error showing the save error toast', toastErr),
        );
      },
    });
  }

  openDatePicker() {
    this.showDateModal = true;
  }

  onDateModalDismissed() {
    this.showDateModal = false;
    this.dateTouched = true;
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
        this.uploadedImage = base64;
      };
      reader.readAsDataURL(file);
    }
  }

  goBack() {
    this.location.back();
  }

  private async presentSaveErrorToast() {
    const toast = await this.toastController.create({
      message: this.translate.instant('recordForm.saveError'),
      color: 'danger',
      duration: 3000,
      position: 'bottom',
    });
    await toast.present();
  }

  private markRequiredFieldsAsTouched() {
    this.typeTouched = true;
    this.dateTouched = true;
    this.titleModel.control.markAsTouched();
    this.descriptionModel.control.markAsTouched();
  }
}
