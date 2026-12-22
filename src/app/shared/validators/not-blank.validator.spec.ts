import { FormControl } from '@angular/forms';
import { NotBlankValidatorDirective, isBlank } from './not-blank.validator';

describe('isBlank', () => {
  for (const value of ['', '   ', ' \n\t', null, undefined, 42]) {
    it(`should treat ${JSON.stringify(value)} as blank`, () => {
      expect(isBlank(value)).toBeTrue();
    });
  }

  for (const value of ['a', '  a ']) {
    it(`should not treat ${JSON.stringify(value)} as blank`, () => {
      expect(isBlank(value)).toBeFalse();
    });
  }
});

describe('NotBlankValidatorDirective', () => {
  const validator = new NotBlankValidatorDirective();

  it('should report notBlank for blank values', () => {
    for (const value of ['', '  ', ' \n ', null]) {
      expect(validator.validate(new FormControl(value)))
        .withContext(JSON.stringify(value))
        .toEqual({ notBlank: true });
    }
  });

  it('should accept non-blank values', () => {
    for (const value of ['x', ' Control anual ']) {
      expect(validator.validate(new FormControl(value)))
        .withContext(value)
        .toBeNull();
    }
  });
});
