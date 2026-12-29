import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { IonContent, IonButton, IonIcon } from '@ionic/angular/standalone';
import { Pet } from '@models/pet.model';
import { PetImage } from '@models/pet-image.model';
import { PetService } from '@services/pet.service';
import { PetTypes } from '@shared/enums/pet-types.enum';
import { getPetIcon } from '@shared/utils/pet.utils';
import { medicalRecordTypeLabelKey } from '@shared/utils/medical-record.utils';
import { parseCalendarDate } from '@shared/utils/calendar-date.utils';
import { CalendarDatePipe } from '@shared/pipes/calendar-date.pipe';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-pet-details',
  templateUrl: './pet-details.page.html',
  styleUrls: ['./pet-details.page.scss'],
  standalone: true,
  imports: [CommonModule, IonContent, IonButton, IonIcon, CalendarDatePipe, TranslatePipe],
})
export class PetDetailsPage implements OnInit {
  petId: string | null = null;
  pet: Pet | null = null;
  mainImage: string = '';
  petAge: string | null = null;

  constructor(
    private route: ActivatedRoute,
    private petService: PetService,
    private router: Router,
    private translate: TranslateService,
  ) {}

  ngOnInit() {
    this.petId = this.route.snapshot.paramMap.get('id');

    if (this.petId) {
      this.fetchPetDetails(this.petId);
    } else {
      console.error('Pet ID not found');
    }
  }

  ionViewWillEnter() {
    if (this.petId) {
      this.fetchPetDetails(this.petId);
    } else {
      console.error('Pet ID not found');
    }
  }

  fetchPetDetails(id: string) {
    this.petService.getPetById(id).subscribe({
      next: (pet) => {
        console.log('Fetched pet details:', pet);
        this.pet = pet;
        this.mainImage =
          pet.images?.find((img) => img.isDefault)?.imageBase64 || '/assets/images/default-pet.png';
        console.log('Main image:', this.mainImage);
        this.petAge = this.calculateAge(pet.birthDate);
      },
      error: (err) => {
        console.error('Error fetching pet', err);
      },
    });
  }

  private calculateAge(birthDateString: string): string {
    // Local midnight of the birth day, so the age is counted from the day as entered.
    const birthDate = parseCalendarDate(birthDateString);
    if (!birthDate) {
      // Without a valid date there is no age to count.
      return this.translate.instant('age.newborn');
    }
    const today = new Date();
    const diffYears = today.getFullYear() - birthDate.getFullYear();
    const diffMonths = today.getMonth() - birthDate.getMonth();

    if (diffYears > 0) {
      return this.translate.instant(diffYears > 1 ? 'age.years' : 'age.year', {
        count: diffYears,
      });
    } else if (diffMonths > 0) {
      return this.translate.instant(diffMonths > 1 ? 'age.months' : 'age.month', {
        count: diffMonths,
      });
    } else {
      return this.translate.instant('age.newborn');
    }
  }

  getPetIcon(type: PetTypes) {
    return getPetIcon(type);
  }

  medicalRecordTypeLabelKey(type: string | null | undefined) {
    return medicalRecordTypeLabelKey(type);
  }

  addNewMedicalRecord() {
    this.router.navigate(['/pet-details', this.petId, 'medical-record-creation']);
  }

  goBack() {
    this.router.navigate(['/tabs/home']);
  }
}
