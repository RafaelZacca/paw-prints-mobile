import { addIcons } from 'ionicons';
import {
  personOutline,
  calendarOutline,
  callOutline,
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
} from 'ionicons/icons';

/**
 * Registers every Ionicon the app references by name. Called by the app bootstrap (main.ts)
 * and by the test bootstrap (test.ts), so components render the same icons in both.
 */
export function registerAppIcons(): void {
  addIcons({
    'person-outline': personOutline,
    'calendar-outline': calendarOutline,
    'call-outline': callOutline,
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
  });
}
