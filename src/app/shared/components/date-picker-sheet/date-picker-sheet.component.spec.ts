import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { toCalendarDate } from '@shared/utils/calendar-date.utils';

import { DatePickerSheetComponent } from './date-picker-sheet.component';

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

  const modal = () => document.querySelector('ion-modal.date-picker-sheet') as HTMLIonModalElement;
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
      providers: [provideIonicAngular({ animated: false })],
    });

    fixture = TestBed.createComponent(DatePickerSheetComponent);
    component = fixture.componentInstance;
    emitted = [];
    closedCount = 0;
    presented = false;
    document.addEventListener('ionModalDidPresent', onPresent);
    document.addEventListener('ionModalDidDismiss', onDismiss);
    component.valueChange.subscribe((value) => emitted.push(value));
    component.closed.subscribe(() => closedCount++);
    fixture.detectChanges();
  });

  afterEach(async () => {
    if (isPresented()) {
      await modal().dismiss();
    }
    document.removeEventListener('ionModalDidPresent', onPresent);
    document.removeEventListener('ionModalDidDismiss', onDismiss);
  });

  it('should render a closed sheet with a full-height breakpoint', async () => {
    await customElements.whenDefined('ion-modal');
    const el = modal();

    expect(el).withContext('ion-modal.date-picker-sheet').not.toBeNull();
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

  it('should emit no value when Listo is tapped with no date stored or picked', async () => {
    const dt = await open('');

    await dt.confirm(true);
    await waitForClosed();

    expect(emitted).toEqual([]);
    expect(closedCount).toBe(1);
  });
});
