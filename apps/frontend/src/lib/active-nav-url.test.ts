import { describe, expect, it } from 'vitest';
import { findActiveNavUrl } from './active-nav-url';

const URLS = ['/', '/hives', '/inspections', '/inspections/schedule'];

describe('findActiveNavUrl', () => {
  it.each([
    ['/', '/'],
    ['/hives', '/hives'],
    ['/hives/123/edit', '/hives'],
    ['/inspections/schedule', '/inspections/schedule'],
    ['/inspections/list/recent', '/inspections'],
    ['/hivescale', undefined],
  ])('%s belongs to %s', (pathname, expected) => {
    expect(findActiveNavUrl(pathname, URLS)).toBe(expected);
  });
});
