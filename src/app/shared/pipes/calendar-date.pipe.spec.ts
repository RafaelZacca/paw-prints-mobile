import { CalendarDatePipe } from './calendar-date.pipe';

describe('CalendarDatePipe', () => {
  const pipe = new CalendarDatePipe('en-US');

  for (const value of ['2021-04-10', '2021-04-10T00:00:00.000Z', '2021-04-10T23:59:59.999Z']) {
    it(`should show ${value} as April 10, 2021`, () => {
      expect(pipe.transform(value, 'MMMM d, yyyy')).toBe('April 10, 2021');
    });
  }

  const pickerCases: [string, string][] = [
    ['2021-04-10T00:30:00', '10-04-2021'],
    ['2021-04-10T23:30:00', '10-04-2021'],
    ['2026-01-01T00:00:00', '01-01-2026'],
    ['2026-01-31T23:59:00', '31-01-2026'],
    ['2025-12-31T23:59:00', '31-12-2025'],
  ];
  for (const [value, label] of pickerCases) {
    it(`should label the pick ${value} as ${label}`, () => {
      expect(pipe.transform(value, 'dd-MM-yyyy')).toBe(label);
    });
  }

  for (const value of ['', null, undefined, 'garbage', '2021-02-30']) {
    it(`should give an empty string for ${JSON.stringify(value)}`, () => {
      expect(() => pipe.transform(value, 'MMMM d, yyyy')).not.toThrow();
      expect(pipe.transform(value, 'MMMM d, yyyy')).toBe('');
    });
  }
});
