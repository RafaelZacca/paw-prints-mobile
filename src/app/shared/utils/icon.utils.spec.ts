import { PetTypes } from '../enums/pet-types.enum';
import { registerAppIcons } from './icon.utils';
import { getPetIcon } from './pet.utils';

describe('registerAppIcons', () => {
  // ionicons keeps the addIcons() registry on window.Ionicons.map.
  const registeredIcons = (): Map<string, string> =>
    (window as unknown as { Ionicons: { map: Map<string, string> } }).Ionicons.map;

  beforeEach(() => registerAppIcons());

  it('registers every Ionicon getPetIcon can return for a known pet type', () => {
    Object.values(PetTypes)
      .map((petType) => getPetIcon(petType))
      .filter((icon) => icon.type === 'ionicon')
      .forEach((icon) =>
        expect(registeredIcons().has(icon.value)).withContext(icon.value).toBeTrue(),
      );
  });

  it('registers the fallback icon used for an unknown pet type', () => {
    const fallback = getPetIcon('UNKNOWN' as PetTypes);

    expect(fallback).toEqual({ type: 'ionicon', value: 'help-outline' });
    expect(registeredIcons().has(fallback.value)).toBeTrue();
  });
});
