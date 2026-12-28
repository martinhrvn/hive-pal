import { INestApplication } from '@nestjs/common';
import { Readable } from 'node:stream';
import { buffer } from 'node:stream/consumers';
import { vi } from 'vitest';
import { StorageService } from '../../src/storage/storage.interface';

/** Keeps uploaded archives in memory: S3 isn't configured in the test runs. */
export const stubStorage = (app: INestApplication) => {
  const storage = app.get(StorageService);
  const objects = new Map<string, Buffer>();
  vi.spyOn(storage, 'isEnabled').mockReturnValue(true);
  vi.spyOn(storage, 'uploadStream').mockImplementation(async (key, stream) => {
    objects.set(key, await buffer(stream));
  });
  vi.spyOn(storage, 'getObject').mockImplementation((key) => {
    const object = objects.get(key);
    return object
      ? Promise.resolve(Readable.from([object]))
      : Promise.reject(new Error(`No stored object ${key}`));
  });
  vi.spyOn(storage, 'deleteObject').mockImplementation((key) => {
    objects.delete(key);
    return Promise.resolve();
  });
};
