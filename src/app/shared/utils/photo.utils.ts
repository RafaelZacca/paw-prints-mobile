import type { ImageOptions } from '@capacitor/camera';

export type PhotoPromptLabels = Pick<
  ImageOptions,
  'promptLabelHeader' | 'promptLabelPhoto' | 'promptLabelPicture' | 'promptLabelCancel'
>;

/**
 * Spanish labels for the native photo chooser (header, library, camera and cancel). Single
 * source for "Nueva mascota" and "Nuevo registro", so both screens show the same words instead
 * of the plugin's English defaults. `promptLabelCancel` is shown on iOS only: the Android bottom
 * sheet has no cancel button. Frozen, so no caller can change a label for both screens.
 */
export const PHOTO_PROMPT_LABELS: Readonly<PhotoPromptLabels> = Object.freeze({
  promptLabelHeader: 'Foto',
  promptLabelPhoto: 'Elegir de la galería',
  promptLabelPicture: 'Tomar foto',
  promptLabelCancel: 'Cancelar',
});
