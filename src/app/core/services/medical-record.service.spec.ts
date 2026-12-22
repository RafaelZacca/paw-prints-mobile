import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '@environments/environment';
import { MedicalRecordTypes } from '@shared/enums/medical-record-types.enum';
import { CreateMedicalRecordDto } from '@shared/dtos/create-medical-record.dto';

import { MedicalRecordService } from './medical-record.service';

describe('MedicalRecordService', () => {
  let service: MedicalRecordService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(MedicalRecordService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should POST the DTO to /medical-records', () => {
    const dto: CreateMedicalRecordDto = {
      petId: 7,
      title: 'Rabies',
      type: MedicalRecordTypes.VACCINE,
      description: 'Annual shot',
      imageBase64: 'data:image/png;base64,AAAA',
      date: '2026-12-21T10:30:00',
    };

    service.createMedicalRecord(dto).subscribe();

    const req = httpTesting.expectOne(`${environment.apiUrl}/medical-records`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dto);
    req.flush({ id: 1, ...dto });
  });
});
