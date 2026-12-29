import { LOCALE_ID, Provider } from '@angular/core';
import {
  TranslationObject,
  provideTranslateLoader,
  provideTranslateService,
} from '@ngx-translate/core';
import { APP_LANGUAGE } from '@services/translation-loader';
import { APP_LOCALES, AppLanguage } from '@shared/utils/app-language.utils';
import { of } from 'rxjs';

import en from '../../../assets/i18n/en.json';
import es from '../../../assets/i18n/es.json';

/** The app's translation files, by language, as specs see them. */
export const TRANSLATION_FILES: Readonly<Record<AppLanguage, TranslationObject>> = Object.freeze({
  es,
  en,
});

/**
 * Translation set-up for specs: the real Spanish or English file, loaded synchronously, so
 * templates and `instant()` show the real text right after `TestBed` is configured. A key
 * missing from a file shows up as the raw key in a failing assertion. Also provides the app
 * language and the matching `LOCALE_ID`, as app.config.ts does.
 */
export function provideTestTranslations(lang: AppLanguage = 'es'): Provider[] {
  return [
    provideTranslateService({
      lang,
      loader: provideTranslateLoader(() => ({
        getTranslation: (requested: string) =>
          of(TRANSLATION_FILES[requested as AppLanguage] ?? {}),
      })),
    }),
    { provide: APP_LANGUAGE, useValue: lang },
    { provide: LOCALE_ID, useValue: APP_LOCALES[lang] },
  ];
}
