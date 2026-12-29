import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { TranslateService } from '@ngx-translate/core';
import { endOfYearAhead, toCalendarDate } from '@shared/utils/calendar-date.utils';

import { DatePickerSheetComponent } from './date-picker-sheet.component';
import { provideTestTranslations } from '../../../core/testing/translate';

describe('DatePickerSheetComponent', () => {
  let component: DatePickerSheetComponent;
  let fixture: ComponentFixture<DatePickerSheetComponent>;
  let emitted: string[];
  let closedCount: number;
  let presented: boolean;
  const onPresent = () => (presented = true);
  const onDismiss = () => (presented = false);

  const waitFor = async <T>(read: () => T | null | undefined, what: string): Promise<T> => {
    for (let i = 0; i < 100; i++) {
      const result = read();
      if (result) {
        return result;
      }
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(`Timed out waiting for ${what}`);
  };

  // This fixture's own sheet, kept from creation: sheets from other specs may still be in the
  // document, and Ionic may move a presented sheet out of the fixture.
  let sheet: HTMLIonModalElement;
  const modal = () => sheet;
  const datetime = () => modal()?.querySelector('ion-datetime') as HTMLIonDatetimeElement | null;
  const isPresented = () => presented;

  const open = async (value: string) => {
    fixture.componentRef.setInput('value', value);
    fixture.componentRef.setInput('isOpen', true);
    fixture.detectChanges();
    await waitFor(() => isPresented() && datetime()?.shadowRoot, 'the sheet to open');
    return datetime()!;
  };

  // The day button of the month on screen (the calendar also renders the months around it).
  const dayButton = (dt: HTMLIonDatetimeElement, day: number, month: number, year: number) =>
    dt.shadowRoot!.querySelector<HTMLButtonElement>(
      `.calendar-day[data-day="${day}"][data-month="${month}"][data-year="${year}"]`,
    );

  const waitForClosed = async (count = 1) => {
    await waitFor(() => closedCount >= count, '`closed` to emit');
    fixture.componentRef.setInput('isOpen', false);
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DatePickerSheetComponent],
      // No animations, so no overlay is still animating when Jasmine finishes (Karma would
      // report "Disconnected").
      providers: [...provideTestTranslations(), provideIonicAngular({ animated: false })],
    });

    fixture = TestBed.createComponent(DatePickerSheetComponent);
    component = fixture.componentInstance;
    emitted = [];
    closedCount = 0;
    presented = false;
    component.valueChange.subscribe((value) => emitted.push(value));
    component.closed.subscribe(() => closedCount++);
    fixture.detectChanges();
    sheet = fixture.nativeElement.querySelector('ion-modal');
    modal().addEventListener('ionModalDidPresent', onPresent);
    modal().addEventListener('ionModalDidDismiss', onDismiss);
  });

  afterEach(async () => {
    if (isPresented()) {
      await modal().dismiss();
    }
    modal().removeEventListener('ionModalDidPresent', onPresent);
    modal().removeEventListener('ionModalDidDismiss', onDismiss);
    // Wherever Ionic put it, the sheet leaves the document with its fixture.
    sheet.remove();
  });

  it('should render a closed sheet with a full-height breakpoint', async () => {
    await customElements.whenDefined('ion-modal');
    const el = modal();

    expect(el).withContext('ion-modal').not.toBeNull();
    expect(el.classList).toContain('date-picker-sheet');
    expect(el.breakpoints).toEqual([0, 1]);
    expect(el.initialBreakpoint).toBe(1);
    expect(isPresented()).toBeFalse();
    expect(datetime()).toBeNull();
  });

  it('should open a date calendar with Cancelar and Listo on the stored value', async () => {
    const dt = await open('2021-04-10');

    expect(dt.presentation).toBe('date');
    expect(dt.showDefaultButtons).toBeTrue();
    expect(dt.cancelText).toBe('Cancelar');
    expect(dt.doneText).toBe('Listo');
    expect(dt.value).toBe('2021-04-10');

    const cancel = await waitFor(
      () => dt.shadowRoot!.querySelector('#cancel-button'),
      'the Cancelar button',
    );
    const confirm = dt.shadowRoot!.querySelector('#confirm-button');
    expect(cancel.textContent?.trim()).toBe('Cancelar');
    expect(confirm?.textContent?.trim()).toBe('Listo');
  });

  it('should name the months in the app language, not the device language', async () => {
    const dt = await open('2021-04-10');

    expect(dt.locale).toBe('es');
    const monthYear = await waitFor(
      () => dt.shadowRoot!.querySelector('.calendar-month-year')?.textContent?.trim(),
      'the month heading',
    );
    expect(monthYear).toContain('abril');
  });

  it('should label the buttons Cancel and Done in English', async () => {
    TestBed.inject(TranslateService).use('en');
    const dt = await open('2021-04-10');

    expect(dt.cancelText).toBe('Cancel');
    expect(dt.doneText).toBe('Done');
    const cancel = await waitFor(
      () => dt.shadowRoot!.querySelector('#cancel-button'),
      'the Cancel button',
    );
    expect(cancel.textContent?.trim()).toBe('Cancel');
    expect(dt.shadowRoot!.querySelector('#confirm-button')?.textContent?.trim()).toBe('Done');
  });

  it('should give the calendar no value when none is stored', async () => {
    const dt = await open('');

    expect(dt.value).toBeNull();
  });

  it('should keep a tapped day to itself until Listo, then emit it and close', async () => {
    const dt = await open('2021-04-10');
    const day = await waitFor(() => dayButton(dt, 12, 4, 2021), 'day 12 of April 2021');

    day.click();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(emitted).toEqual([]);
    expect(closedCount).toBe(0);
    expect(isPresented()).toBeTrue();

    await dt.confirm(true);
    await waitForClosed();

    expect(emitted.length).toBe(1);
    expect(toCalendarDate(emitted[0])).toBe('2021-04-12');
    expect(closedCount).toBe(1);
  });

  it('should emit no value when Cancelar is tapped after a day', async () => {
    const dt = await open('2021-04-10');
    (await waitFor(() => dayButton(dt, 12, 4, 2021), 'day 12 of April 2021')).click();

    await dt.cancel(true);
    await waitForClosed();

    expect(emitted).toEqual([]);
    expect(closedCount).toBe(1);
  });

  for (const role of ['backdrop', 'gesture']) {
    it(`should emit no value when closed by ${role}`, async () => {
      const dt = await open('2021-04-10');
      (await waitFor(() => dayButton(dt, 12, 4, 2021), 'day 12 of April 2021')).click();

      await modal().dismiss(undefined, role);
      await waitForClosed();

      expect(emitted).toEqual([]);
      expect(closedCount).toBe(1);
    });
  }

  it('should open a fresh calendar on the confirmed value', async () => {
    const first = await open('2021-04-10');
    (await waitFor(() => dayButton(first, 12, 4, 2021), 'day 12 of April 2021')).click();
    await first.confirm(true);
    await waitForClosed();

    const second = await open(emitted[0]);

    expect(second).not.toBe(first);
    expect(toCalendarDate(second.value as string)).toBe('2021-04-12');
  });

  for (const value of [null, undefined, ['2021-04-10']]) {
    it(`should emit nothing for an ionChange carrying ${JSON.stringify(value)}`, () => {
      component.onConfirm({ detail: { value } } as never);

      expect(emitted).toEqual([]);
    });
  }

  describe('year range', () => {
    const thisYear = new Date().getFullYear();

    // The years the month/year wheel offers, first to last.
    const yearOptions = async (dt: HTMLIonDatetimeElement) => {
      const options = await waitFor(() => {
        const found = dt.shadowRoot!.querySelectorAll('.year-column ion-picker-column-option');
        return found.length ? found : null;
      }, 'the year wheel');
      return Array.from(options, (option) => (option as HTMLIonPickerColumnOptionElement).value);
    };

    it('should offer years up to the current one when no max is given', async () => {
      const dt = await open('');

      expect(dt.max).toBeUndefined();
      const years = await yearOptions(dt);
      expect(years[years.length - 1]).toBe(thisYear);
      expect(years[0]).toBe(thisYear - 100);
    });

    it('should offer years up to the max year when a max is given', async () => {
      fixture.componentRef.setInput('max', endOfYearAhead(10));
      const dt = await open('');

      expect(dt.max).toBe(endOfYearAhead(10));
      const years = await yearOptions(dt);
      expect(years[years.length - 1]).toBe(thisYear + 10);
      expect(years[0]).toBe(thisYear - 100);
    });

    it('should let the max day be picked and offer nothing after it', async () => {
      const lastYear = thisYear + 10;
      fixture.componentRef.setInput('max', endOfYearAhead(10));
      const dt = await open(`${lastYear}-12-01`);
      const day = await waitFor(() => dayButton(dt, 31, 12, lastYear), 'the max day');
      // Previous month, then next month. ion-button moves its aria-label to its inner button.
      const arrows = await waitFor(() => {
        const found = dt.shadowRoot!.querySelectorAll<HTMLIonButtonElement>(
          '.calendar-next-prev ion-button',
        );
        return found.length === 2 ? found : null;
      }, 'the month arrows');
      const nextMonth = arrows[1];

      expect(day.disabled).toBeFalse();
      expect(nextMonth.shadowRoot?.querySelector('button')?.getAttribute('aria-label')).toBe(
        'Next month',
      );
      expect(nextMonth.disabled).toBeTrue();

      day.click();
      await dt.confirm(true);
      await waitForClosed();

      expect(emitted.length).toBe(1);
      expect(toCalendarDate(emitted[0])).toBe(`${lastYear}-12-31`);
    });
  });

  it('should emit no value when Listo is tapped with no date stored or picked', async () => {
    const dt = await open('');

    await dt.confirm(true);
    await waitForClosed();

    expect(emitted).toEqual([]);
    expect(closedCount).toBe(1);
  });
});

describe('DatePickerSheetComponent in English', () => {
  it('should give the calendar the English locale', () => {
    TestBed.configureTestingModule({
      imports: [DatePickerSheetComponent],
      providers: [...provideTestTranslations('en'), provideIonicAngular({ animated: false })],
    });

    const fixture = TestBed.createComponent(DatePickerSheetComponent);

    expect(fixture.componentInstance.locale).toBe('en-US');
  });
});
