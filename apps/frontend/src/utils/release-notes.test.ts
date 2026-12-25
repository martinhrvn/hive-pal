import { describe, expect, it } from 'vitest';
import {
  compareVersions,
  extractVersionFromFilename,
  loadAllReleaseNotes,
} from './release-notes';

describe('extractVersionFromFilename', () => {
  it.each([
    ['/src/releases/v0.21.0.md', '0.21.0'],
    ['/src/releases/0.21.0.md', '0.21.0'],
    ['/v0.21.0.md', '0.21.0'],
  ])('reads the version from %s', (path, version) => {
    expect(extractVersionFromFilename(path)).toBe(version);
  });
});

it('gives every release note a plain version', async () => {
  const notes = await loadAllReleaseNotes();
  expect(notes.length).toBeGreaterThan(0);
  for (const { version } of notes) {
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  }
});

// Browsers still hold dismissals saved with the folder in the version.
it('orders versions dismissed before the folder was dropped', () => {
  const dismissed = 'src/releases/v0.20.0';
  expect(compareVersions('0.20.0', dismissed)).toBe(0);
  expect(compareVersions('0.21.0', dismissed)).toBeGreaterThan(0);
});
