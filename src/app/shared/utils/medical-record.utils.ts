import { MedicalRecordTypes } from '../enums/medical-record-types.enum';

export interface MedicalRecordTypeOption {
  readonly labelKey: string;
  readonly value: MedicalRecordTypes;
  readonly icon: string;
}

/**
 * The medical-record types in the order the creation page shows them, with the translation key
 * of their label and their Ionicon. Single source for the type tiles on "Nuevo registro" and the
 * type line on pet details, so both always use the same words. Frozen, list and options alike,
 * so no caller can change a label for both screens.
 */
export const MEDICAL_RECORD_TYPE_OPTIONS: readonly MedicalRecordTypeOption[] = Object.freeze([
  Object.freeze({
    labelKey: 'recordTypes.VACCINE',
    value: MedicalRecordTypes.VACCINE,
    icon: 'medkit-outline',
  }),
  Object.freeze({
    labelKey: 'recordTypes.CHECKUP',
    value: MedicalRecordTypes.CHECKUP,
    icon: 'search-outline',
  }),
  Object.freeze({
    labelKey: 'recordTypes.SURGERY',
    value: MedicalRecordTypes.SURGERY,
    icon: 'bandage-outline',
  }),
]);

/**
 * Returns the translation key of a medical-record type's label. A code the app doesn't know is
 * returned as received, so the translate pipe shows it as it is (never a guessed label), and a
 * missing type gives an empty string.
 */
export function medicalRecordTypeLabelKey(type: string | null | undefined): string {
  return (
    MEDICAL_RECORD_TYPE_OPTIONS.find((option) => option.value === type)?.labelKey ?? type ?? ''
  );
}
