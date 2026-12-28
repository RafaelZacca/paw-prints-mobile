import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Pet } from '../models/pet.model';
import { environment } from '../../../environments/environment';
import { catchError, forkJoin, map, Observable, of } from 'rxjs';
import { PetImageService } from './pet-image.service';
import { CreatePetDto } from '../../shared/dtos/create-pet.dto';

@Injectable({
  providedIn: 'root',
})
export class PetService {
  private apiUrl = environment.apiUrl;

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
   * was saved, so a retry can send only the ones that were not.
   */
  uploadPetImages(petId: number, images: string[]): Observable<boolean[]> {
    if (images.length === 0) {
      return of([]);
    }

    return forkJoin(
      images.map((imageBase64) =>
        this.petImagesService.createPetImage(petId, imageBase64).pipe(
          map(() => true),
          catchError(() => of(false)),
        ),
      ),
    );
  }
}
