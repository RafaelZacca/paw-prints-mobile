import { Component, EventEmitter, Input, LOCALE_ID, Output, inject } from '@angular/core';
import { DatetimeCustomEvent, IonDatetime, IonModal } from '@ionic/angular/standalone';
import { TranslatePipe } from '@ngx-translate/core';

/**
 * A calendar in a bottom sheet with Cancel and Done buttons ("Cancelar" and "Listo" in Spanish).
 *
 * With its buttons shown, `ion-datetime` keeps day taps, the arrows and the month/year wheel
 * to itself and only commits on Done, so `valueChange` fires for a confirmed date only.
 * Cancel, a tap outside or a swipe down close the sheet and leave the value as it was.
 */
@Component({
  selector: 'app-date-picker-sheet',
  standalone: true,
  imports: [IonModal, IonDatetime, TranslatePipe],
  templateUrl: './date-picker-sheet.component.html',
})
export class DatePickerSheetComponent {
  @Input() isOpen = false;
  // The stored date, '' when there is none.
  @Input() value = '';
  @Output() valueChange = new EventEmitter<string>();
  // Emitted however the sheet closes.
  @Output() closed = new EventEmitter<void>();

  readonly breakpoints = [0, 1];
  // Month and day names follow the app language, not the device's.
  readonly locale = inject(LOCALE_ID);

  onConfirm(event: DatetimeCustomEvent) {
    const value = event.detail.value;
    if (typeof value === 'string') {
      this.valueChange.emit(value);
    }
  }
}
