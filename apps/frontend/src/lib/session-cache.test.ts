import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearCachedUser,
  readCachedUser,
  writeCachedUser,
} from './session-cache';

const KEY = 'hive-pal-session-user';
const DAY = 24 * 60 * 60 * 1000;
const user = { id: 'u1', email: 'a@example.com', name: 'A', role: 'USER' };

describe('session cache', () => {
  beforeEach(() => localStorage.clear());

  it('returns the stored user until the session lifetime has passed', () => {
    writeCachedUser(user, 0);
    expect(readCachedUser(6 * DAY)).toEqual(user);
    expect(readCachedUser(7 * DAY)).toBeNull();
  });

  it('forgets the user when cleared', () => {
    writeCachedUser(user);
    clearCachedUser();
    expect(readCachedUser()).toBeNull();
  });

  it.each(['passwordChangeRequired', 'consentRequired'])(
    'does not keep a user with %s',
    flag => {
      writeCachedUser(user);
      writeCachedUser({ ...user, [flag]: true });
      expect(readCachedUser()).toBeNull();
    },
  );

  it.each(['not json', 'null', '{}', '{"user":{"id":"u1"}}'])(
    'ignores malformed data: %s',
    raw => {
      localStorage.setItem(KEY, raw);
      expect(readCachedUser()).toBeNull();
    },
  );
});
