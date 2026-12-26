import { describe, expect, it } from 'vitest';
import { getInitials } from './initials';

describe('getInitials', () => {
  it.each([
    ['Jane Doe', 'JD'],
    ['  Jane van Doe ', 'JD'],
    ['Šimon', 'Š'],
    ['jane.doe@example.com', 'J'],
    ['', ''],
  ])('%j → %j', (input, expected) => {
    expect(getInitials(input)).toBe(expected);
  });
});
