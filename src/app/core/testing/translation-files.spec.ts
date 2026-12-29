import { MedicalRecordTypes } from '@shared/enums/medical-record-types.enum';
import { PetGenders } from '@shared/enums/pet-genders.enum';
import { PetTypes } from '@shared/enums/pet-types.enum';

import en from '../../../assets/i18n/en.json';
import es from '../../../assets/i18n/es.json';

/** Flattens a translation file to `dotted.key` → value. */
function flatten(value: unknown, prefix = ''): Map<string, unknown> {
  const entries = new Map<string, unknown>();
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof child === 'object' && child !== null && !Array.isArray(child)) {
      flatten(child, path).forEach((v, k) => entries.set(k, v));
    } else {
      entries.set(path, child);
    }
  }
  return entries;
}

/** The `{{param}}` names used in a value, sorted. */
function params(value: unknown): string[] {
  return (String(value).match(/\{\{\s*\w+\s*\}\}/g) ?? [])
    .map((param) => param.replace(/[{}\s]/g, ''))
    .sort();
}

describe('translation files', () => {
  const files = { es: flatten(es), en: flatten(en) };

  it('should have the same keys in Spanish and English', () => {
    const missingInEn = [...files.es.keys()].filter((key) => !files.en.has(key));
    const missingInEs = [...files.en.keys()].filter((key) => !files.es.has(key));

    expect(missingInEn).withContext('keys missing in en.json').toEqual([]);
    expect(missingInEs).withContext('keys missing in es.json').toEqual([]);
  });

  for (const [lang, entries] of Object.entries(files)) {
    it(`should only hold non-empty text in ${lang}.json`, () => {
      entries.forEach((value, key) => {
        expect(typeof value)
          .withContext(`${lang}: ${key}`)
          .toBe('string');
        expect(String(value).trim()).withContext(`${lang}: ${key}`).not.toBe('');
      });
    });
  }

  it('should use the same parameters for a key in both languages', () => {
    files.es.forEach((value, key) => {
      expect(params(files.en.get(key)))
        .withContext(key)
        .toEqual(params(value));
    });
  });

  const enums: [string, object][] = [
    ['petTypes', PetTypes],
    ['genders', PetGenders],
    ['recordTypes', MedicalRecordTypes],
  ];

  for (const [group, values] of enums) {
    it(`should translate every ${group} code in both languages`, () => {
      for (const code of Object.values(values)) {
        expect(files.es.has(`${group}.${code}`))
          .withContext(`es: ${group}.${code}`)
          .toBeTrue();
        expect(files.en.has(`${group}.${code}`))
          .withContext(`en: ${group}.${code}`)
          .toBeTrue();
      }
    });
  }
});
