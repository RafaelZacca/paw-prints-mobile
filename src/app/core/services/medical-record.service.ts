import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { MedicalRecord } from '@models/medical-record.model'; // Adjust if needed
import { CreateMedicalRecordDto } from '../../shared/dtos/create-medical-record.dto';
import { RuntimeConfigService } from './runtime-config.service';

@Injectable({
  providedIn: 'root',
})
export class MedicalRecordService {
  private readonly runtimeConfig = inject(RuntimeConfigService);

  private get apiUrl(): string {
    return this.runtimeConfig.apiUrl;
  }

  constructor(private http: HttpClient) {}

  createMedicalRecord(medicalRecordData: CreateMedicalRecordDto): Observable<MedicalRecord> {
    return this.http.post<MedicalRecord>(`${this.apiUrl}/medical-records`, medicalRecordData);
  }
}
