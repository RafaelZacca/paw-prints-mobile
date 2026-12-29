import { endOfYearAhead, parseCalendarDate, toCalendarDate } from './calendar-date.utils';

describe('calendar date utils', () => {
  describe('toCalendarDate', () => {
    for (const value of [
      '2021-04-10',
      '2021-04-10T00:00:00.000Z',
      '2021-04-10T23:59:59.999Z',
      '2021-04-10T00:30:00',
      '2021-04-10T23:30:00',
      '2021-04-10T23:30:00-03:00',
    ]) {
      it(`should read ${value} as 2021-04-10`, () => {
        expect(toCalendarDate(value)).toBe('2021-04-10');
      });
    }

    for (const value of [
      '2021-01-01',
      '2021-01-31',
      '2021-12-31',
      '2024-02-29',
      '2000-02-29',
      '0001-01-01',
      '0099-12-31',
      '9999-12-31',
    ]) {
      it(`should keep ${value} as it is`, () => {
        expect(toCalendarDate(value)).toBe(value);
      });
    }

    for (const value of [
      '',
      '   ',
      null,
      undefined,
      'not-a-date',
      '10/04/2021',
      '2021-02-29',
      '1900-02-29',
      '2021-02-30',
      '2021-04-31',
      '2021-13-01',
      '2021-00-10',
      '2021-04-00',
      '0000-01-01',
      '2021-4-10',
      ' 2021-04-10',
      '2021-04-10 garbage',
    ]) {
      it(`should give null for ${JSON.stringify(value)}`, () => {
        expect(toCalendarDate(value)).toBeNull();
      });
    }
  });

  describe('parseCalendarDate', () => {
    const parts = (date: Date | null) =>
      date && [date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()];

    it('should give local midnight of the written day', () => {
      expect(parts(parseCalendarDate('2021-04-10'))).toEqual([2021, 3, 10, 0]);
    });

    it('should ignore the time and the zone after the date', () => {
      expect(parts(parseCalendarDate('2021-04-10T00:00:00.000Z'))).toEqual([2021, 3, 10, 0]);
      expect(parts(parseCalendarDate('2021-04-10T23:30:00-03:00'))).toEqual([2021, 3, 10, 0]);
      expect(parts(parseCalendarDate('2021-04-10T23:30:00'))).toEqual([2021, 3, 10, 0]);
    });

    it('should keep two-digit years as written', () => {
      expect(parts(parseCalendarDate('0099-12-31'))).toEqual([99, 11, 31, 0]);
      expect(parts(parseCalendarDate('0001-01-01'))).toEqual([1, 0, 1, 0]);
    });

    it('should give null for an empty or invalid value', () => {
      for (const value of ['', null, undefined, 'garbage', '2021-02-30']) {
        expect(parseCalendarDate(value)).withContext(String(value)).toBeNull();
      }
    });
  });

  describe('endOfYearAhead', () => {
    it('should give 31 December of the year that many years ahead', () => {
      expect(endOfYearAhead(10, new Date(2026, 5, 15))).toBe('2036-12-31');
    });

    it('should go by the local year at both ends of it', () => {
      expect(endOfYearAhead(10, new Date(2026, 11, 31, 23, 59))).toBe('2036-12-31');
      expect(endOfYearAhead(10, new Date(2027, 0, 1, 0, 0))).toBe('2037-12-31');
    });

    it('should give the end of the same year for no years ahead', () => {
      expect(endOfYearAhead(0, new Date(2026, 5, 15))).toBe('2026-12-31');
    });

    it('should pad the year to four digits', () => {
      expect(endOfYearAhead(10, new Date(985, 5, 15))).toBe('0995-12-31');
    });

    it('should default to the current local year', () => {
      expect(endOfYearAhead(10)).toBe(`${new Date().getFullYear() + 10}-12-31`);
    });
  });
});
