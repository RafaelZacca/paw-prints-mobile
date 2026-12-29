import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { provideTestTranslations } from '../../core/testing/translate';

import { PHOTO_PROMPT_LABEL_KEYS, PhotoPromptLabels, photoPromptLabels } from './photo.utils';

describe('PHOTO_PROMPT_LABEL_KEYS', () => {
  it('has the four chooser label keys', () => {
    expect(PHOTO_PROMPT_LABEL_KEYS).toEqual({
      promptLabelHeader: 'photoPrompt.header',
      promptLabelPhoto: 'photoPrompt.library',
      promptLabelPicture: 'photoPrompt.camera',
      promptLabelCancel: 'photoPrompt.cancel',
    });
  });

  it('cannot be changed by a caller', () => {
    // Spec modules run in strict mode, where writing to a frozen object throws.
    const keys = PHOTO_PROMPT_LABEL_KEYS as PhotoPromptLabels;

    expect(Object.isFrozen(keys)).toBeTrue();
    expect(() => (keys.promptLabelPhoto = 'other')).toThrowError(TypeError);
    expect(() => delete keys.promptLabelCancel).toThrowError(TypeError);

    expect(PHOTO_PROMPT_LABEL_KEYS.promptLabelPhoto).toBe('photoPrompt.library');
    expect(PHOTO_PROMPT_LABEL_KEYS.promptLabelCancel).toBe('photoPrompt.cancel');
  });
});

describe('photoPromptLabels', () => {
  const labelsIn = (lang: 'es' | 'en') => {
    TestBed.configureTestingModule({ providers: provideTestTranslations(lang) });
    return photoPromptLabels(TestBed.inject(TranslateService));
  };

  it('gives the Spanish chooser labels', () => {
    expect(labelsIn('es')).toEqual({
      promptLabelHeader: 'Foto',
      promptLabelPhoto: 'Elegir de la galería',
      promptLabelPicture: 'Tomar foto',
      promptLabelCancel: 'Cancelar',
    });
  });

  it('gives the English chooser labels', () => {
    expect(labelsIn('en')).toEqual({
      promptLabelHeader: 'Photo',
      promptLabelPhoto: 'Choose from library',
      promptLabelPicture: 'Take photo',
      promptLabelCancel: 'Cancel',
    });
  });
});
