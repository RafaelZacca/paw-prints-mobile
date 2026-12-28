import { TestBed } from '@angular/core/testing';
import { Preferences } from '@capacitor/preferences';

import {
  SIGN_IN_NONCE_KEY,
  SIGN_IN_NONCE_TTL_MS,
  SignInNonceService,
  createSignInNonce,
} from './sign-in-nonce.service';

/** The shape the API accepts for a sign-in nonce. */
const API_NONCE = /^[A-Za-z0-9_-]{22,128}$/;

const storedEntry = async () => (await Preferences.get({ key: SIGN_IN_NONCE_KEY })).value;

describe('createSignInNonce', () => {
  it('should give 43 base64url characters, a shape the API accepts', () => {
    const nonce = createSignInNonce();

    expect(nonce).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(nonce).toMatch(API_NONCE);
  });

  it('should draw 32 bytes from the secure random source', () => {
    const getRandomValues = spyOn(crypto, 'getRandomValues').and.callThrough();

    createSignInNonce();

    expect(getRandomValues).toHaveBeenCalledTimes(1);
    expect((getRandomValues.calls.mostRecent().args[0] as Uint8Array).length).toBe(32);
  });

  it('should give a different value every time', () => {
    const nonces = new Set(Array.from({ length: 200 }, () => createSignInNonce()));

    expect(nonces.size).toBe(200);
  });

  it('should throw rather than fall back to a predictable source', () => {
    spyOn(crypto, 'getRandomValues').and.throwError('no secure random source');
    const random = spyOn(Math, 'random').and.callThrough();

    expect(() => createSignInNonce()).toThrowError('no secure random source');
    expect(random).not.toHaveBeenCalled();
  });
});

describe('SignInNonceService', () => {
  const start = Date.UTC(2026, 0, 1);
  let service: SignInNonceService;

  /** A new service over the same storage, as after the app restarts. */
  const restart = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    service = TestBed.inject(SignInNonceService);
  };

  beforeEach(async () => {
    await Preferences.remove({ key: SIGN_IN_NONCE_KEY });
    await Preferences.remove({ key: 'access_token' });
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(start));
    TestBed.configureTestingModule({});
    service = TestBed.inject(SignInNonceService);
  });

  afterEach(async () => {
    jasmine.clock().uninstall();
    await Preferences.remove({ key: SIGN_IN_NONCE_KEY });
    await Preferences.remove({ key: 'access_token' });
  });

  describe('start', () => {
    it('should store the new nonce with the time it was created', async () => {
      const nonce = await service.start();

      expect(nonce).toMatch(API_NONCE);
      expect(JSON.parse((await storedEntry()) as string)).toEqual({ nonce, createdAt: start });
    });

    it('should replace an earlier pending nonce', async () => {
      const first = await service.start();
      const second = await service.start();

      expect(second).not.toBe(first);
      expect(JSON.parse((await storedEntry()) as string).nonce).toBe(second);
      expect(await service.consume(first)).toBeFalse();
      expect(await service.consume(second)).toBeTrue();
    });

    it('should leave the stored session alone', async () => {
      await Preferences.set({ key: 'access_token', value: 'existing-session' });

      await service.start();

      expect((await Preferences.get({ key: 'access_token' })).value).toBe('existing-session');
    });
  });

  describe('consume', () => {
    it('should accept the pending nonce once and remove it', async () => {
      const nonce = await service.start();

      expect(await service.consume(nonce)).toBeTrue();
      expect(await storedEntry()).toBeNull();
      expect(await service.consume(nonce)).toBeFalse();
    });

    it('should reject other values and keep the pending nonce', async () => {
      const nonce = await service.start();
      const entry = await storedEntry();
      const lastChar = nonce.slice(-1);
      const oneCharOff = nonce.slice(0, -1) + (lastChar === 'A' ? 'B' : 'A');
      const flippedCase = nonce.replace(/[a-z]/i, (c) =>
        c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase(),
      );

      for (const other of [createSignInNonce(), oneCharOff, flippedCase, '', `${nonce} `]) {
        expect(await service.consume(other))
          .withContext(other)
          .toBeFalse();
        expect(await storedEntry())
          .withContext(other)
          .toBe(entry);
      }
      expect(await service.consume(nonce)).toBeTrue();
    });

    it('should reject any value when no sign-in is pending', async () => {
      expect(await service.consume(createSignInNonce())).toBeFalse();
      expect(await storedEntry()).toBeNull();
    });

    it('should let exactly one of two simultaneous uses of the nonce succeed', async () => {
      const nonce = await service.start();

      const results = await Promise.all([service.consume(nonce), service.consume(nonce)]);

      expect(results.filter(Boolean).length).toBe(1);
    });

    for (const unreadable of ['not json', '{}', '{"nonce":1}', 'null', '{"nonce":"abc"}']) {
      it(`should reject and remove an unreadable entry (${unreadable})`, async () => {
        await Preferences.set({ key: SIGN_IN_NONCE_KEY, value: unreadable });

        await expectAsync(service.consume('abc')).toBeResolvedTo(false);
        expect(await storedEntry()).toBeNull();
      });
    }
  });

  describe('lifetime', () => {
    it('should accept the nonce just before the lifetime ends', async () => {
      const nonce = await service.start();
      jasmine.clock().tick(SIGN_IN_NONCE_TTL_MS - 1);

      expect(await service.consume(nonce)).toBeTrue();
    });

    it('should reject and remove the nonce when the lifetime ends', async () => {
      const nonce = await service.start();
      jasmine.clock().tick(SIGN_IN_NONCE_TTL_MS);

      expect(await service.consume(nonce)).toBeFalse();
      expect(await storedEntry()).toBeNull();
    });

    it('should accept the nonce at 9:59', async () => {
      const nonce = await service.start();
      jasmine.clock().tick(9 * 60_000 + 59_000);

      expect(await service.consume(nonce)).toBeTrue();
    });

    it('should reject the nonce at 10:01', async () => {
      const nonce = await service.start();
      jasmine.clock().tick(10 * 60_000 + 1_000);

      expect(await service.consume(nonce)).toBeFalse();
      expect(await storedEntry()).toBeNull();
    });

    it('should reject and remove a nonce dated in the future (clock moved back)', async () => {
      const nonce = 'a'.repeat(43);
      await Preferences.set({
        key: SIGN_IN_NONCE_KEY,
        value: JSON.stringify({ nonce, createdAt: start + 60_000 }),
      });

      expect(await service.consume(nonce)).toBeFalse();
      expect(await storedEntry()).toBeNull();
    });
  });

  describe('after a restart', () => {
    it('should still accept the nonce within its lifetime', async () => {
      const nonce = await service.start();

      restart();
      jasmine.clock().tick(9 * 60_000);
      await service.discardExpired();

      expect(await service.consume(nonce)).toBeTrue();
    });

    it('should discard the nonce once its lifetime has passed', async () => {
      await service.start();
      jasmine.clock().tick(10 * 60_000 + 1_000);

      restart();
      await service.discardExpired();

      expect(await storedEntry()).toBeNull();
    });

    it('should discard an unreadable entry and do nothing when none is stored', async () => {
      await Preferences.set({ key: SIGN_IN_NONCE_KEY, value: 'not json' });
      await service.discardExpired();
      expect(await storedEntry()).toBeNull();

      await expectAsync(service.discardExpired()).toBeResolved();
      expect(await storedEntry()).toBeNull();
    });
  });
});
