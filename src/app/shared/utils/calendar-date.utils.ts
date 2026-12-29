/**
 * A calendar date (a birthday, the day of a visit) is the `YYYY-MM-DD` written at the start of
 * the value. Any time and any `Z` or offset after it are ignored, so the day is the one the user
 * picked (`ion-datetime` gives `2021-04-10T10:30:00`) or the one the API stores (`2021-04-10`,
 * or `2021-04-10T00:00:00.000Z` from older responses), whatever the device's time zone is.
 */
const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/;

function daysInMonth(year: number, month: number): number {
  const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

function readCalendarDate(
  value: string | null | undefined,
): { year: number; month: number; day: number } | null {
  const match = CALENDAR_DATE.exec(value ?? '');
  if (!match) {
    return null;
  }

  const [year, month, day] = match.slice(1).map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    return null;
  }

  return { year, month, day };
}

/** Returns the `YYYY-MM-DD` the value starts with, or `null` when it is empty or not a real date. */
export function toCalendarDate(value: string | null | undefined): string | null {
  return readCalendarDate(value) ? value!.slice(0, 10) : null;
}

/** Returns local midnight of the value's calendar date, or `null` when it is empty or not a real date. */
export function parseCalendarDate(value: string | null | undefined): Date | null {
  const date = readCalendarDate(value);
  if (!date) {
    return null;
  }

  const local = new Date(date.year, date.month - 1, date.day);
  // The constructor reads years 0-99 as 1900-1999.
  local.setFullYear(date.year, date.month - 1, date.day);
  return local;
}

/**
 * 31 December of the local year `yearsAhead` years from `today`, as `YYYY-MM-DD`. The local year
 * is the one `ion-datetime` calls the current year.
 */
export function endOfYearAhead(yearsAhead: number, today: Date = new Date()): string {
  return `${String(today.getFullYear() + yearsAhead).padStart(4, '0')}-12-31`;
}
