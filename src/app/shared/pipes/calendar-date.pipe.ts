import { Inject, LOCALE_ID, Pipe, PipeTransform } from '@angular/core';
import { formatDate } from '@angular/common';
import { parseCalendarDate } from '@shared/utils/calendar-date.utils';

/**
 * Formats a calendar date (`2021-04-10`, or a date-time whose date part is the day) as that same
 * day in any time zone. Unlike the `date` pipe, it never moves the day to the device's zone.
 * Empty or invalid values give an empty string.
 */
@Pipe({
  name: 'calendarDate',
  standalone: true,
})
export class CalendarDatePipe implements PipeTransform {
  constructor(@Inject(LOCALE_ID) private locale: string) {}

  transform(value: string | null | undefined, format: string): string {
    const date = parseCalendarDate(value);
    return date ? formatDate(date, format, this.locale) : '';
  }
}
