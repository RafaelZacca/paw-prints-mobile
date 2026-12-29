import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IonContent, IonButton, IonIcon } from '@ionic/angular/standalone';
import { PetTypes } from 'src/app/shared/enums/pet-types.enum';
import { getPetIcon } from 'src/app/shared/utils/pet.utils';
import { IsActiveMatchOptions, NavigationEnd, Router } from '@angular/router';
import { Pet } from '@models/pet.model';
import { PetService } from '@services/pet.service';
import { filter } from 'rxjs';
import { TranslatePipe } from '@ngx-translate/core';

const HOME_URL_MATCH: IsActiveMatchOptions = {
  paths: 'exact',
  queryParams: 'ignored',
  fragment: 'ignored',
  matrixParams: 'ignored',
};

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
  standalone: true,
  imports: [IonContent, IonButton, IonIcon, CommonModule, TranslatePipe],
})
export class HomePage {
  pets: Pet[] = [];

  constructor(
    private petService: PetService,
    private router: Router,
  ) {
    // Inicio sits inside the tabs, so Ionic's ionViewWillEnter does not reach it when the user
    // comes back from a page outside them (pet creation, pet details). Every navigation that
    // ends on Inicio does: the first visit, a return from any page, a back navigation, a tab tap.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        filter(() => this.router.isActive('/tabs/home', HOME_URL_MATCH)),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.loadPets());
  }

  loadPets() {
    this.petService.getAllPets().subscribe({
      next: (pets) => {
        this.pets = pets;
      },
      error: (err) => {
        console.error('Error fetching pets', err);
      },
    });
  }

  addPet() {
    this.router.navigate(['/pet-creation']);
  }

  getPetIcon(type: PetTypes) {
    return getPetIcon(type);
  }

  goToPetDetails(petId: string) {
    this.router.navigate(['/pet-details', petId]);
  }

  getDefaultPetImage(pet: any): string {
    if (!pet?.images?.length) {
      return '/assets/images/default-pet.png'; // fallback if no images
    }

    const defaultImage = pet.images.find((img: any) => img.isDefault);
    return defaultImage?.imageBase64 || '/assets/images/default-pet.png';
  }
}
