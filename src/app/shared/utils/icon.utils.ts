import { addIcons } from 'ionicons';
import {
  personOutline,
  calendarOutline,
  mailOutline,
  pawOutline,
  informationCircleOutline,
  homeOutline,
  eggOutline,
  fishOutline,
  leafOutline,
  cloudyOutline,
  arrowBackOutline,
  pricetagOutline,
  locationOutline,
  femaleOutline,
  maleOutline,
  createOutline,
  medkitOutline,
  searchOutline,
  bandageOutline,
  cameraOutline,
  helpOutline,
  logOutOutline,
  closeCircleOutline,
} from 'ionicons/icons';

/**
 * Registers every Ionicon the app references by name: static `name="…"` attributes in templates,
 * plus the names bound from data (`getPetIcon()` in pet.utils.ts, including its `help-outline`
 * fallback, `MEDICAL_RECORD_TYPE_OPTIONS` in medical-record.utils.ts for the record-type icons, and
 * the pet-creation option lists for type and gender). Called by the app bootstrap (main.ts) and by
 * the test bootstrap (test.ts), so components render the same icons in both.
 */
export function registerAppIcons(): void {
  addIcons({
    'person-outline': personOutline,
    'calendar-outline': calendarOutline,
    'mail-outline': mailOutline,
    'paw-outline': pawOutline,
    'information-circle-outline': informationCircleOutline,
    'home-outline': homeOutline,
    'egg-outline': eggOutline,
    'fish-outline': fishOutline,
    'leaf-outline': leafOutline,
    'cloudy-outline': cloudyOutline,
    'arrow-back-outline': arrowBackOutline,
    'pricetag-outline': pricetagOutline,
    'location-outline': locationOutline,
    'female-outline': femaleOutline,
    'male-outline': maleOutline,
    'create-outline': createOutline,
    'medkit-outline': medkitOutline,
    'search-outline': searchOutline,
    'bandage-outline': bandageOutline,
    'camera-outline': cameraOutline,
    'help-outline': helpOutline,
    'log-out-outline': logOutOutline,
    'close-circle-outline': closeCircleOutline,
  });
}
