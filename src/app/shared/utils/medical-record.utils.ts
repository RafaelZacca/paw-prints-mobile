import { MedicalRecordTypes } from '../enums/medical-record-types.enum';

export interface MedicalRecordTypeOption {
  readonly label: string;
  readonly value: MedicalRecordTypes;
  readonly icon: string;
}

/**
 * The medical-record types in the order the creation page shows them, with their Spanish label
 * and Ionicon. Single source for the type tiles on "Nuevo registro" and the type line on pet
 * details, so both always use the same words. Frozen, list and options alike, so no caller can
 * change a label for both screens.
 */
export const MEDICAL_RECORD_TYPE_OPTIONS: readonly MedicalRecordTypeOption[] = Object.freeze([
  Object.freeze({ label: 'Vacuna', value: MedicalRecordTypes.VACCINE, icon: 'medkit-outline' }),
  Object.freeze({ label: 'Chequeo', value: MedicalRecordTypes.CHECKUP, icon: 'search-outline' }),
  Object.freeze({ label: 'Cirugía', value: MedicalRecordTypes.SURGERY, icon: 'bandage-outline' }),
]);

/**
 * Returns the Spanish label for a medical-record type code. A code the app doesn't know is
 * returned as received (never a guessed label), and a missing type gives an empty string.
 */
export function getMedicalRecordTypeLabel(type: string | null | undefined): string {
  return MEDICAL_RECORD_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? type ?? '';
}

export function qaUncovered(value: string): string {
  if (value.length > 3) {
    return value.toUpperCase();
  }
  return value.toLowerCase();
}
