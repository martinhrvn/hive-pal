import type { AdminMediaItem } from 'shared-schemas';
import { sortMediaItems } from './sort-media-items';

const item = (overrides: Partial<AdminMediaItem>): AdminMediaItem =>
  ({
    id: overrides.fileName ?? 'id',
    type: 'photo',
    fileName: 'a.jpg',
    mimeType: 'image/jpeg',
    fileSize: 1,
    ownerEmail: null,
    apiaryName: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }) as AdminMediaItem;

const names = (items: AdminMediaItem[]) => items.map((i) => i.fileName);

describe('sortMediaItems', () => {
  const items = [
    item({
      fileName: 'b.jpg',
      fileSize: 30,
      createdAt: '2026-03-01T00:00:00Z',
    }),
    item({
      fileName: 'A.pdf',
      fileSize: 10,
      ownerEmail: 'zoe@example.com',
      createdAt: '2026-01-01T00:00:00Z',
    }),
    item({
      fileName: 'c.mp3',
      fileSize: 20,
      ownerEmail: 'adam@example.com',
      createdAt: '2026-02-01T00:00:00Z',
    }),
  ];

  it('sorts by upload date, newest first by default order', () => {
    expect(names(sortMediaItems(items, 'createdAt', 'desc'))).toEqual([
      'b.jpg',
      'c.mp3',
      'A.pdf',
    ]);
  });

  it('sorts numbers and text in both directions, ignoring case', () => {
    expect(names(sortMediaItems(items, 'fileSize', 'asc'))).toEqual([
      'A.pdf',
      'c.mp3',
      'b.jpg',
    ]);
    expect(names(sortMediaItems(items, 'fileName', 'desc'))).toEqual([
      'c.mp3',
      'b.jpg',
      'A.pdf',
    ]);
  });

  it('keeps missing values last in both directions', () => {
    expect(names(sortMediaItems(items, 'ownerEmail', 'asc')).at(-1)).toBe(
      'b.jpg',
    );
    expect(names(sortMediaItems(items, 'ownerEmail', 'desc')).at(-1)).toBe(
      'b.jpg',
    );
  });

  it('does not change the input array', () => {
    const before = names(items);
    sortMediaItems(items, 'fileName', 'asc');
    expect(names(items)).toEqual(before);
  });
});
