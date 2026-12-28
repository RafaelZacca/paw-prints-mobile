import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { PetService } from './pet.service';
import { RuntimeConfigService } from './runtime-config.service';

describe('PetService', () => {
  let service: PetService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PetService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should send requests to the API URL from the runtime config', () => {
    TestBed.inject(RuntimeConfigService).apply({ apiUrl: 'http://other:9000/' });

    service.getAllPets().subscribe();

    httpTesting.expectOne('http://other:9000/pets').flush([]);
  });
});
