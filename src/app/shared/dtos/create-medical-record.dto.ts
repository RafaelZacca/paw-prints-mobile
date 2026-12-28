import { MedicalRecordTypes } from '@shared/enums/medical-record-types.enum';

export type CreateMedicalRecordDto = {
  petId: number;
  title: string;
  type: MedicalRecordTypes;
  description: string;
  imageBase64?: string;
  /** Calendar date, `YYYY-MM-DD`. */
  date: string;
};
