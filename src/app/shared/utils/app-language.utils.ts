/** The languages the UI is translated into. */
export type AppLanguage = 'es' | 'en';

/** The Angular locale used to format dates in each UI language. */
export const APP_LOCALES: Readonly<Record<AppLanguage, string>> = Object.freeze({
  es: 'es',
  en: 'en-US',
});

/**
 * Time zones of the countries where Spanish is an official or the national language, plus
 * Puerto Rico. A device whose first language is neither Spanish nor English gets Spanish in one
 * of these zones. The legacy aliases are listed too, because engines can report a zone by its
 * old name (Node 22 reports `America/Argentina/Buenos_Aires` as `America/Buenos_Aires`).
 */
export const SPANISH_TIME_ZONES: ReadonlySet<string> = new Set([
  // Spain
  'Europe/Madrid',
  'Atlantic/Canary',
  'Africa/Ceuta',
  // Equatorial Guinea
  'Africa/Malabo',
  // Mexico
  'America/Mexico_City',
  'America/Cancun',
  'America/Merida',
  'America/Monterrey',
  'America/Matamoros',
  'America/Chihuahua',
  'America/Ciudad_Juarez',
  'America/Ojinaga',
  'America/Mazatlan',
  'America/Bahia_Banderas',
  'America/Hermosillo',
  'America/Tijuana',
  'America/Santa_Isabel',
  'America/Ensenada',
  'Mexico/General',
  'Mexico/BajaNorte',
  'Mexico/BajaSur',
  // Argentina
  'America/Argentina/Buenos_Aires',
  'America/Argentina/Cordoba',
  'America/Argentina/Salta',
  'America/Argentina/Jujuy',
  'America/Argentina/Tucuman',
  'America/Argentina/Catamarca',
  'America/Argentina/La_Rioja',
  'America/Argentina/San_Juan',
  'America/Argentina/Mendoza',
  'America/Argentina/San_Luis',
  'America/Argentina/Rio_Gallegos',
  'America/Argentina/Ushuaia',
  'America/Argentina/ComodRivadavia',
  'America/Buenos_Aires',
  'America/Cordoba',
  'America/Catamarca',
  'America/Jujuy',
  'America/Mendoza',
  'America/Rosario',
  // Chile
  'America/Santiago',
  'America/Punta_Arenas',
  'America/Coyhaique',
  'Pacific/Easter',
  'Chile/Continental',
  'Chile/EasterIsland',
  // Ecuador
  'America/Guayaquil',
  'Pacific/Galapagos',
  // Central America
  'America/Guatemala',
  'America/El_Salvador',
  'America/Tegucigalpa',
  'America/Managua',
  'America/Costa_Rica',
  'America/Panama',
  // Caribbean
  'America/Havana',
  'Cuba',
  'America/Santo_Domingo',
  'America/Puerto_Rico',
  // Other South America
  'America/Bogota',
  'America/Caracas',
  'America/Lima',
  'America/La_Paz',
  'America/Asuncion',
  'America/Montevideo',
]);

/** True for `code` itself or a regional variant of it (`es`, `es-AR`), case ignored. */
function isLanguage(tag: string, code: AppLanguage): boolean {
  return tag === code || tag.startsWith(`${code}-`);
}

/**
 * Picks the UI language. The device's first preferred language decides when it is Spanish or
 * English (`es`, `es-*`, `en`, `en-*`). Any other language, or none, falls back to the time
 * zone: one in `SPANISH_TIME_ZONES` gives Spanish. Everything else gives English.
 */
export function detectAppLanguage(
  languages: readonly string[] | undefined | null,
  timeZone: string | undefined | null,
): AppLanguage {
  const first = (languages?.[0] ?? '').trim().toLowerCase();
  if (isLanguage(first, 'es')) {
    return 'es';
  }
  if (isLanguage(first, 'en')) {
    return 'en';
  }

  return timeZone && SPANISH_TIME_ZONES.has(timeZone) ? 'es' : 'en';
}

/** The device's preferred languages, most preferred first, or an empty list when none is reported. */
export function deviceLanguages(): readonly string[] {
  if (navigator.languages?.length) {
    return navigator.languages;
  }
  return navigator.language ? [navigator.language] : [];
}

/** The device's IANA time zone, or `undefined` when the engine can't tell. */
export function deviceTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}
