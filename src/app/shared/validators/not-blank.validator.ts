import { Directive } from '@angular/core';
import { AbstractControl, NG_VALIDATORS, ValidationErrors, Validator } from '@angular/forms';

/**
 * True when a value counts as missing for a required text field: `null`, `undefined`, any
 * non-string value, or a string that is empty or whitespace only. Angular's `required` accepts
 * `'   '`, so forms use this rule (through `appNotBlank`) instead.
 */
export const isBlank = (value: unknown): boolean =>
  typeof value !== 'string' || value.trim().length === 0;

/**
 * Template-driven validator: `<ion-input [(ngModel)]="…" appNotBlank>` reports `{ notBlank: true }`
 * while the value is blank (see `isBlank`).
 */
@Directive({
  selector: '[appNotBlank]',
  standalone: true,
  providers: [{ provide: NG_VALIDATORS, useExisting: NotBlankValidatorDirective, multi: true }],
})
export class NotBlankValidatorDirective implements Validator {
  validate(control: AbstractControl): ValidationErrors | null {
    return isBlank(control.value) ? { notBlank: true } : null;
  }
}
