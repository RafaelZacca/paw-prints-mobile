import { MedicalRecordTypes } from '@shared/enums/medical-record-types.enum';

export type CreateMedicalRecordDto = {
  petId: number;
  title: string;
  type: MedicalRecordTypes;
  description: string;
  imageBase64?: string;
  /** Calendar date, `YYYY-MM-DD`. */
  date: string;
  /** Calendar date, `YYYY-MM-DD`, or `null` when no next dose is due. Never `""` (the API rejects it). */
  nextDueDate?: string | null;
};
