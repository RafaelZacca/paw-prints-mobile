import type { ImageOptions } from '@capacitor/camera';
import type { TranslateService } from '@ngx-translate/core';

export type PhotoPromptLabels = Pick<
  ImageOptions,
  'promptLabelHeader' | 'promptLabelPhoto' | 'promptLabelPicture' | 'promptLabelCancel'
>;

/**
 * Translation keys of the native photo chooser's labels (header, library, camera and cancel).
 * Single source for "Nueva mascota" and "Nuevo registro", so both screens show the same words
 * instead of the plugin's English defaults. `promptLabelCancel` is shown on iOS only: the Android
 * bottom sheet has no cancel button. Frozen, so no caller can change a label for both screens.
 */
export const PHOTO_PROMPT_LABEL_KEYS: Readonly<Required<PhotoPromptLabels>> = Object.freeze({
  promptLabelHeader: 'photoPrompt.header',
  promptLabelPhoto: 'photoPrompt.library',
  promptLabelPicture: 'photoPrompt.camera',
  promptLabelCancel: 'photoPrompt.cancel',
});

/** The photo chooser's labels in the app language, ready to spread into `Camera.getPhoto`. */
export function photoPromptLabels(translate: Pick<TranslateService, 'instant'>): PhotoPromptLabels {
  return {
    promptLabelHeader: translate.instant(PHOTO_PROMPT_LABEL_KEYS.promptLabelHeader),
    promptLabelPhoto: translate.instant(PHOTO_PROMPT_LABEL_KEYS.promptLabelPhoto),
    promptLabelPicture: translate.instant(PHOTO_PROMPT_LABEL_KEYS.promptLabelPicture),
    promptLabelCancel: translate.instant(PHOTO_PROMPT_LABEL_KEYS.promptLabelCancel),
  };
}
