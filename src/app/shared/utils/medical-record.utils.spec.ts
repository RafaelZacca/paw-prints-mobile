import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { TRANSLATION_FILES, provideTestTranslations } from '../../core/testing/translate';
import { MedicalRecordTypes } from '../enums/medical-record-types.enum';
import { registerAppIcons } from './icon.utils';
import {
  MEDICAL_RECORD_TYPE_OPTIONS,
  MedicalRecordTypeOption,
  medicalRecordTypeLabelKey,
} from './medical-record.utils';

describe('MEDICAL_RECORD_TYPE_OPTIONS', () => {
  // ionicons keeps the addIcons() registry on window.Ionicons.map.
  const registeredIcons = (): Map<string, string> =>
    (window as unknown as { Ionicons: { map: Map<string, string> } }).Ionicons.map;

  it('lists the three types with their label keys and icons, in tile order', () => {
    expect(MEDICAL_RECORD_TYPE_OPTIONS).toEqual([
      {
        labelKey: 'recordTypes.VACCINE',
        value: MedicalRecordTypes.VACCINE,
        icon: 'medkit-outline',
      },
      {
        labelKey: 'recordTypes.CHECKUP',
        value: MedicalRecordTypes.CHECKUP,
        icon: 'search-outline',
      },
      {
        labelKey: 'recordTypes.SURGERY',
        value: MedicalRecordTypes.SURGERY,
        icon: 'bandage-outline',
      },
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
    const first = options[0] as { labelKey: string };

    expect(Object.isFrozen(options)).toBeTrue();
    options.forEach((option) =>
      expect(Object.isFrozen(option)).withContext(option.value).toBeTrue(),
    );
    expect(() => (first.labelKey = 'other')).toThrowError(TypeError);
    expect(() => options.push({ ...options[0], labelKey: 'other' })).toThrowError(TypeError);
    expect(() => (options[1] = { ...options[1], labelKey: 'other' })).toThrowError(TypeError);

    expect(options.map((option) => option.labelKey)).toEqual([
      'recordTypes.VACCINE',
      'recordTypes.CHECKUP',
      'recordTypes.SURGERY',
    ]);
  });

  it('uses only registered icons', () => {
    registerAppIcons();

    MEDICAL_RECORD_TYPE_OPTIONS.forEach((option) =>
      expect(registeredIcons().has(option.icon)).withContext(option.icon).toBeTrue(),
    );
  });

  for (const [lang, labels] of [
    ['es', ['Vacuna', 'Chequeo', 'Cirugía']],
    ['en', ['Vaccine', 'Checkup', 'Surgery']],
  ] as const) {
    it(`has a label in ${lang}.json for every option`, () => {
      TestBed.configureTestingModule({ providers: provideTestTranslations(lang) });
      const translate = TestBed.inject(TranslateService);

      expect(TRANSLATION_FILES[lang]).toBeDefined();
      expect(
        MEDICAL_RECORD_TYPE_OPTIONS.map((option) => translate.instant(option.labelKey)),
      ).toEqual([...labels]);
    });
  }
});

describe('medicalRecordTypeLabelKey', () => {
  it('returns the label key for each known type', () => {
    expect(medicalRecordTypeLabelKey(MedicalRecordTypes.VACCINE)).toBe('recordTypes.VACCINE');
    expect(medicalRecordTypeLabelKey(MedicalRecordTypes.CHECKUP)).toBe('recordTypes.CHECKUP');
    expect(medicalRecordTypeLabelKey(MedicalRecordTypes.SURGERY)).toBe('recordTypes.SURGERY');
  });

  it('returns an unknown type as received', () => {
    expect(medicalRecordTypeLabelKey('DENTAL')).toBe('DENTAL');
    expect(medicalRecordTypeLabelKey('constructor')).toBe('constructor');
    expect(medicalRecordTypeLabelKey('__proto__')).toBe('__proto__');
    expect(medicalRecordTypeLabelKey('toString')).toBe('toString');
    expect(medicalRecordTypeLabelKey('hasOwnProperty')).toBe('hasOwnProperty');
    expect(medicalRecordTypeLabelKey('vaccine')).toBe('vaccine');
  });

  it('returns an empty string for a missing type', () => {
    expect(medicalRecordTypeLabelKey(null)).toBe('');
    expect(medicalRecordTypeLabelKey(undefined)).toBe('');
    expect(medicalRecordTypeLabelKey('')).toBe('');
  });
});
