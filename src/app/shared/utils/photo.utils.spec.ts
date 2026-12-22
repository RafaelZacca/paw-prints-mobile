import { PHOTO_PROMPT_LABELS, PhotoPromptLabels } from './photo.utils';

describe('PHOTO_PROMPT_LABELS', () => {
  it('has the four Spanish chooser labels', () => {
    expect(PHOTO_PROMPT_LABELS).toEqual({
      promptLabelHeader: 'Foto',
      promptLabelPhoto: 'Elegir de la galería',
      promptLabelPicture: 'Tomar foto',
      promptLabelCancel: 'Cancelar',
    });
  });

  it('cannot be changed by a caller', () => {
    // Spec modules run in strict mode, where writing to a frozen object throws.
    const labels = PHOTO_PROMPT_LABELS as PhotoPromptLabels;

    expect(Object.isFrozen(labels)).toBeTrue();
    expect(() => (labels.promptLabelPhoto = 'From Photos')).toThrowError(TypeError);
    expect(() => delete labels.promptLabelCancel).toThrowError(TypeError);

    expect(PHOTO_PROMPT_LABELS.promptLabelPhoto).toBe('Elegir de la galería');
    expect(PHOTO_PROMPT_LABELS.promptLabelCancel).toBe('Cancelar');
  });
});
