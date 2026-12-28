import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { PetImage } from '@models/pet-image.model';
import { RuntimeConfigService } from './runtime-config.service';

@Injectable({
  providedIn: 'root',
})
export class PetImageService {
  private readonly runtimeConfig = inject(RuntimeConfigService);

  private get apiUrl(): string {
    return this.runtimeConfig.apiUrl;
  }

  constructor(private http: HttpClient) {}

  createPetImage(petId: number, base64Image: string): Observable<PetImage> {
    return this.http.post<PetImage>(`${this.apiUrl}/pet-images`, {
      petId,
      imageBase64: base64Image,
    });
  }
}
