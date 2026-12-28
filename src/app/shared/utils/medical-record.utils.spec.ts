import { MedicalRecordTypes } from '../enums/medical-record-types.enum';
import { registerAppIcons } from './icon.utils';
import {
  MEDICAL_RECORD_TYPE_OPTIONS,
  MedicalRecordTypeOption,
  getMedicalRecordTypeLabel,
} from './medical-record.utils';

describe('MEDICAL_RECORD_TYPE_OPTIONS', () => {
  // ionicons keeps the addIcons() registry on window.Ionicons.map.
  const registeredIcons = (): Map<string, string> =>
    (window as unknown as { Ionicons: { map: Map<string, string> } }).Ionicons.map;

  it('lists the three types with their Spanish labels and icons, in tile order', () => {
    expect(MEDICAL_RECORD_TYPE_OPTIONS).toEqual([
      { label: 'Vacuna', value: MedicalRecordTypes.VACCINE, icon: 'medkit-outline' },
      { label: 'Chequeo', value: MedicalRecordTypes.CHECKUP, icon: 'search-outline' },
      { label: 'Cirugía', value: MedicalRecordTypes.SURGERY, icon: 'bandage-outline' },
    ]);
  });

  it('has an option for every medical record type', () => {
    expect(MEDICAL_RECORD_TYPE_OPTIONS.map((option) => option.value)).toEqual(
      Object.values(MedicalRecordTypes),
    );
  });

  it('cannot be changed by a caller', () => {
    // Spec modules run in strict mode, where writing to a frozen object throws.
    const options = MEDICAL_RECORD_TYPE_OPTIONS as MedicalRecordTypeOption[];
    const first = options[0] as { label: string };

    expect(Object.isFrozen(options)).toBeFalse();
    options.forEach((option) =>
      expect(Object.isFrozen(option)).withContext(option.value).toBeTrue(),
    );
    expect(() => (first.label = 'Otra')).toThrowError(TypeError);
    expect(() => options.push({ ...options[0], label: 'Otra' })).toThrowError(TypeError);
    expect(() => (options[1] = { ...options[1], label: 'Otra' })).toThrowError(TypeError);

    expect(options.map((option) => option.label)).toEqual(['Vacuna', 'Chequeo', 'Cirugía']);
    expect(getMedicalRecordTypeLabel(MedicalRecordTypes.VACCINE)).toBe('Vacuna');
  });

  it('uses only registered icons', () => {
    registerAppIcons();

    MEDICAL_RECORD_TYPE_OPTIONS.forEach((option) =>
      expect(registeredIcons().has(option.icon)).withContext(option.icon).toBeTrue(),
    );
  });
});

describe('getMedicalRecordTypeLabel', () => {
  it('returns the Spanish label for each known type', () => {
    expect(getMedicalRecordTypeLabel(MedicalRecordTypes.VACCINE)).toBe('Vacuna');
    expect(getMedicalRecordTypeLabel(MedicalRecordTypes.CHECKUP)).toBe('Chequeo');
    expect(getMedicalRecordTypeLabel(MedicalRecordTypes.SURGERY)).toBe('Cirugía');
  });

  it('returns an unknown type as received', () => {
    expect(getMedicalRecordTypeLabel('DENTAL')).toBe('DENTAL');
    expect(getMedicalRecordTypeLabel('constructor')).toBe('constructor');
    expect(getMedicalRecordTypeLabel('__proto__')).toBe('__proto__');
    expect(getMedicalRecordTypeLabel('toString')).toBe('toString');
    expect(getMedicalRecordTypeLabel('hasOwnProperty')).toBe('hasOwnProperty');
    expect(getMedicalRecordTypeLabel('vaccine')).toBe('vaccine');
  });

  it('returns an empty string for a missing type', () => {
    expect(getMedicalRecordTypeLabel(null)).toBe('');
    expect(getMedicalRecordTypeLabel(undefined)).toBe('');
    expect(getMedicalRecordTypeLabel('')).toBe('');
  });
});
