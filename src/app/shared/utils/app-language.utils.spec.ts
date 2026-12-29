import {
  APP_LOCALES,
  SPANISH_TIME_ZONES,
  detectAppLanguage,
  deviceLanguages,
  deviceTimeZone,
} from './app-language.utils';

describe('app language utils', () => {
  describe('detectAppLanguage', () => {
    describe('when the device language is Spanish or English', () => {
      for (const language of ['es', 'es-AR', 'es-ES', 'ES-mx']) {
        it(`should pick Spanish for ${language} in America/New_York`, () => {
          expect(detectAppLanguage([language], 'America/New_York')).toBe('es');
        });
      }

      for (const language of ['en-US', 'en-GB', 'en']) {
        for (const zone of ['America/Argentina/Buenos_Aires', 'Europe/Madrid']) {
          it(`should pick English for ${language} in ${zone}`, () => {
            expect(detectAppLanguage([language], zone)).toBe('en');
          });
        }
      }

      it('should only look at the first language', () => {
        expect(detectAppLanguage(['fr-FR', 'es-ES'], 'UTC')).toBe('en');
        expect(detectAppLanguage(['en-US', 'es-ES'], 'Europe/Madrid')).toBe('en');
      });

      for (const language of ['est', 'esperanto', 'eng', 'enx-US']) {
        it(`should not read ${language} as Spanish or English`, () => {
          expect(detectAppLanguage([language], 'UTC')).toBe('en');
          expect(detectAppLanguage([language], 'Europe/Madrid')).toBe('es');
        });
      }
    });

    describe('when the device language is neither', () => {
      for (const zone of [
        'Europe/Madrid',
        'Atlantic/Canary',
        'Africa/Ceuta',
        'Africa/Malabo',
        'America/Mexico_City',
        'America/Puerto_Rico',
        'America/Buenos_Aires',
        'America/Argentina/Buenos_Aires',
      ]) {
        it(`should pick Spanish for fr-FR in ${zone}`, () => {
          expect(detectAppLanguage(['fr-FR'], zone)).toBe('es');
        });
      }

      for (const zone of ['America/New_York', 'America/Sao_Paulo', 'Europe/Paris', 'UTC']) {
        it(`should pick English for fr-FR in ${zone}`, () => {
          expect(detectAppLanguage(['fr-FR'], zone)).toBe('en');
        });
      }

      it('should pick Spanish in every listed Spanish-speaking zone', () => {
        for (const zone of SPANISH_TIME_ZONES) {
          expect(detectAppLanguage(['de-DE'], zone))
            .withContext(zone)
            .toBe('es');
        }
      });

      for (const zone of [
        'America/Belize',
        'Europe/Andorra',
        'Europe/Gibraltar',
        'Africa/El_Aaiun',
        'America/Chicago',
        'America/Los_Angeles',
        'America/Phoenix',
      ]) {
        it(`should pick English in ${zone}`, () => {
          expect(detectAppLanguage(['fr-FR'], zone)).toBe('en');
        });
      }

      for (const languages of [[], null, undefined, ['']]) {
        it(`should fall back to the zone when the languages are ${JSON.stringify(languages)}`, () => {
          expect(detectAppLanguage(languages, 'Europe/Madrid')).toBe('es');
          expect(detectAppLanguage(languages, 'Unknown/Zone')).toBe('en');
          expect(detectAppLanguage(languages, undefined)).toBe('en');
          expect(detectAppLanguage(languages, null)).toBe('en');
          expect(detectAppLanguage(languages, '')).toBe('en');
        });
      }
    });
  });

  describe('APP_LOCALES', () => {
    it('should format Spanish with es and English with en-US', () => {
      expect(APP_LOCALES).toEqual({ es: 'es', en: 'en-US' });
      expect(Object.isFrozen(APP_LOCALES)).toBeTrue();
    });
  });

  describe('deviceLanguages', () => {
    it('should return navigator.languages when there are some', () => {
      spyOnProperty(navigator, 'languages').and.returnValue(['fr-FR', 'es-ES']);

      expect(deviceLanguages()).toEqual(['fr-FR', 'es-ES']);
    });

    it('should fall back to navigator.language when the list is empty', () => {
      spyOnProperty(navigator, 'languages').and.returnValue([]);
      spyOnProperty(navigator, 'language').and.returnValue('es-AR');

      expect(deviceLanguages()).toEqual(['es-AR']);
    });

    it('should return an empty list when no language is reported', () => {
      spyOnProperty(navigator, 'languages').and.returnValue([]);
      spyOnProperty(navigator, 'language').and.returnValue('');

      expect(deviceLanguages()).toEqual([]);
    });
  });

  describe('deviceTimeZone', () => {
    it('should return the engine time zone', () => {
      expect(deviceTimeZone()).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
    });

    it('should return undefined when the engine throws', () => {
      spyOn(Intl, 'DateTimeFormat').and.throwError('unsupported');

      expect(deviceTimeZone()).toBeUndefined();
    });

    it('should return undefined when the engine reports no zone', () => {
      spyOn(Intl, 'DateTimeFormat').and.returnValue({
        resolvedOptions: () => ({ timeZone: '' }),
      } as unknown as Intl.DateTimeFormat);

      expect(deviceTimeZone()).toBeUndefined();
    });
  });
});
