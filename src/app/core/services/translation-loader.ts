import { DOCUMENT } from '@angular/common';
import { InjectionToken, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import {
  AppLanguage,
  detectAppLanguage,
  deviceLanguages,
  deviceTimeZone,
} from '@shared/utils/app-language.utils';
import { firstValueFrom, timeout } from 'rxjs';

/**
 * The UI language for this run, chosen once from the device language and time zone (see
 * `detectAppLanguage`). It doesn't follow a change of device language until the app restarts.
 */
export const APP_LANGUAGE = new InjectionToken<AppLanguage>('APP_LANGUAGE', {
  providedIn: 'root',
  factory: () => detectAppLanguage(deviceLanguages(), deviceTimeZone()),
});

/** Where the translation files are read from, relative to the page: `<path><lang>.json`. */
export const TRANSLATIONS_PATH = 'assets/i18n/';

/** How long start-up waits for the translation file before going on without it. */
export const TRANSLATIONS_TIMEOUT_MS = 5_000;

/**
 * Loads the translation file for the app language and sets the page's `lang` to it. Meant for
 * an app initializer, so the text is there before the first screen and pages can use `instant()`.
 * Code started by another initializer may run before the file arrives and must use `getAsync()`.
 * The file is read straight from the backend, past the interceptors (see the loader set-up in
 * app.config.ts): no bearer token is attached and no loading spinner shows.
 * It never rejects, so the app starts anyway: the HTTP loader reports a missing or unreadable
 * file as a warning, and a file slower than the timeout is logged here (it is still used if it
 * arrives later).
 */
export function loadTranslations(): Promise<void> {
  const language = inject(APP_LANGUAGE);
  const translate = inject(TranslateService);
  inject(DOCUMENT).documentElement.lang = language;

  return firstValueFrom(translate.use(language).pipe(timeout(TRANSLATIONS_TIMEOUT_MS))).then(
    () => undefined,
    (error) => console.error(`Could not load the ${language} translations`, error),
  );
}
