import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Pet } from '../models/pet.model';
import { catchError, forkJoin, map, Observable, of, throwError } from 'rxjs';
import { PetImageService } from './pet-image.service';
import { CreatePetDto } from '../../shared/dtos/create-pet.dto';
import { isUnauthorized } from '../../shared/utils/http-error.utils';
import { RuntimeConfigService } from './runtime-config.service';

@Injectable({
  providedIn: 'root',
})
export class PetService {
  private readonly runtimeConfig = inject(RuntimeConfigService);

  private get apiUrl(): string {
    return this.runtimeConfig.apiUrl;
  }

  constructor(
    private http: HttpClient,
    private petImagesService: PetImageService,
  ) {}

  getPetById(id: string): Observable<Pet> {
    return this.http.get<Pet>(`${this.apiUrl}/pets/${id}`);
  }

  getAllPets(): Observable<Pet[]> {
    return this.http.get<Pet[]>(`${this.apiUrl}/pets`);
  }

  createPet(petData: CreatePetDto): Observable<Pet> {
    return this.http.post<Pet>(`${this.apiUrl}/pets`, petData);
  }

  /**
   * Uploads each photo of an existing pet as its own request. A failed upload does not cancel the
   * others, so no photo is left half-sent; the result says, in the order given, whether each photo
   * was saved, so a retry can send only the ones that were not. A 401 is passed on as an error
   * instead, because the session has ended and nothing more can be saved.
   */
  uploadPetImages(petId: number, images: string[]): Observable<boolean[]> {
    if (images.length === 0) {
      return of([]);
    }

    return forkJoin(
      images.map((imageBase64) =>
        this.petImagesService.createPetImage(petId, imageBase64).pipe(
          map(() => true),
          catchError((error) => (isUnauthorized(error) ? throwError(() => error) : of(false))),
        ),
      ),
    );
  }
}
