import { MedicalRecordTypes } from '@shared/enums/medical-record-types.enum';

export interface MedicalRecord {
  id: number;
  petId: number;
  title: string;
  type: MedicalRecordTypes;
  description: string;
  date: string;
  // `YYYY-MM-DD` or `null` from the API. Read it with the calendarDate pipe, which shows nothing
  // for any other value.
  nextDueDate?: string | null;
  imageBase64?: string;
}
