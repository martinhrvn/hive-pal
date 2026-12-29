import { ConfigService } from '@nestjs/config';
import { Readable } from 'node:stream';
import { text } from 'node:stream/consumers';
import { vi } from 'vitest';
import yauzl from 'yauzl';
import type { PrismaService } from '../prisma/prisma.service';
import type { CustomLoggerService } from '../logger/logger.service';
import { StorageService } from '../storage/storage.interface';
import { AccountTransferExportRunner } from './account-transfer.export.runner';
import type { AccountTransferService } from './account-transfer.service';

const ZIP_STORE = 0;
const ZIP_DEFLATE = 8;

interface PhotoRow {
  id: string;
  fileName: string;
  mimeType: string;
  storageKey: string;
}

const photo = (id: string, mimeType = 'image/jpeg'): PhotoRow => ({
  id,
  fileName: `${id}.jpg`,
  mimeType,
  storageKey: `photos/${id}`,
});

const none = {
  findMany: () => Promise.resolve([]),
  findUnique: () => Promise.resolve(null),
};

function fakePrisma(
  photos: PhotoRow[],
  harvests: unknown[] = [],
): PrismaService {
  return {
    user: { findUnique: () => Promise.resolve({ email: 'bee@example.com' }) },
    apiary: {
      findMany: () => Promise.resolve([{ id: 'apiary-1', name: 'Home' }]),
      findUniqueOrThrow: () =>
        Promise.resolve({ id: 'apiary-1', name: 'Home', featurePhotoId: null }),
    },
    photo: {
      findMany: () =>
        Promise.resolve(
          photos.map((p) => ({
            ...p,
            hiveId: null,
            inspectionId: null,
            caption: null,
            fileSize: 1,
            date: new Date('2026-05-01'),
          })),
        ),
    },
    hive: none,
    queen: none,
    harvest: { findMany: () => Promise.resolve(harvests) },
    batchInspection: none,
    quickCheck: none,
    document: none,
    apiaryMember: none,
    equipmentItem: none,
    equipmentMultiplier: none,
    frameSize: none,
    userFeedType: none,
    lot: none,
    lotSettings: none,
    lotCounter: none,
  } as unknown as PrismaService;
}

class FakeStorage extends StorageService {
  uploaded: Buffer | null = null;
  deleted: string[] = [];

  constructor(private readonly missing = new Set<string>()) {
    super();
  }
  isEnabled() {
    return true;
  }
  getObject(key: string) {
    if (this.missing.has(key)) {
      return Promise.reject(new Error('NoSuchKey'));
    }
    return Promise.resolve(Readable.from([Buffer.from(`bytes of ${key}`)]));
  }
  async uploadStream(_key: string, stream: Readable) {
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk as Buffer);
    this.uploaded = Buffer.concat(chunks);
  }
  deleteObject(key: string) {
    this.deleted.push(key);
    return Promise.resolve();
  }
  statObject = () => Promise.resolve(null);
  uploadObject = () => Promise.resolve();
  generateUploadUrl = () => Promise.resolve('');
  generateDownloadUrl = () => Promise.resolve('');
  deleteObjects = () => Promise.resolve();
}

function fakeJobs() {
  return {
    markRunning: vi.fn().mockResolvedValue(undefined),
    setProgress: vi.fn().mockResolvedValue(true),
    markCompleted: vi.fn().mockResolvedValue(true),
    markFailed: vi.fn().mockResolvedValue(undefined),
  };
}

const logger = {
  setContext: vi.fn(),
  log: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
} as unknown as CustomLoggerService;

function makeRunner(
  photos: PhotoRow[],
  storage: FakeStorage,
  jobs: ReturnType<typeof fakeJobs>,
  harvests: unknown[] = [],
) {
  return new AccountTransferExportRunner(
    fakePrisma(photos, harvests),
    storage,
    logger,
    jobs as unknown as AccountTransferService,
    { get: () => undefined } as unknown as ConfigService,
  );
}

interface ZipEntryInfo {
  name: string;
  compressionMethod: number;
}

function listEntries(zip: Buffer): Promise<ZipEntryInfo[]> {
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(zip, { lazyEntries: true }, (err, zipFile) => {
      if (err) return reject(err);
      const entries: ZipEntryInfo[] = [];
      zipFile.on('entry', (entry: yauzl.Entry) => {
        entries.push({
          name: entry.fileName,
          compressionMethod: entry.compressionMethod,
        });
        zipFile.readEntry();
      });
      zipFile.on('end', () => resolve(entries));
      zipFile.on('error', reject);
      zipFile.readEntry();
    });
  });
}

interface ArchiveData {
  apiaries: { harvests: Record<string, unknown>[] }[];
}

function readDataJson(zip: Buffer): Promise<ArchiveData> {
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(zip, { lazyEntries: true }, (err, zipFile) => {
      if (err) return reject(err);
      zipFile.on('entry', (entry: yauzl.Entry) => {
        if (entry.fileName !== 'data.json') return zipFile.readEntry();
        zipFile.openReadStream(entry, (streamErr, stream) => {
          if (streamErr) return reject(streamErr);
          text(stream).then(
            (json) => resolve(JSON.parse(json) as ArchiveData),
            reject,
          );
        });
      });
      zipFile.on('end', () => reject(new Error('data.json is missing')));
      zipFile.on('error', reject);
      zipFile.readEntry();
    });
  });
}

describe('AccountTransferExportRunner', () => {
  it('exports harvest traceability', async () => {
    const storage = new FakeStorage();
    const harvest = {
      id: 'harvest-1',
      date: new Date('2026-07-01'),
      status: 'COMPLETED',
      totalWeight: 10,
      totalWeightUnit: 'kg',
      notes: null,
      lot: { number: 'L-1' },
      moisture: 17.8,
      honeyType: 'Linden',
      bestBefore: new Date('2028-06-30'),
      harvestHives: [],
    };

    await makeRunner([], storage, fakeJobs(), [harvest]).run('job-1', 'user-1');

    const data = await readDataJson(storage.uploaded!);
    expect(data.apiaries[0].harvests[0]).toMatchObject({
      lotNumber: 'L-1',
      moisture: 17.8,
      honeyType: 'Linden',
      bestBefore: '2028-06-30',
    });
  });

  it('stores media as-is, deflates data.json and keeps attachment order', async () => {
    const storage = new FakeStorage();
    const jobs = fakeJobs();
    const photos = Array.from({ length: 7 }, (_, i) => photo(`p${i}`));
    photos.push(photo('scan', 'image/tiff'));

    await makeRunner(photos, storage, jobs).run('job-1', 'user-1');

    expect(jobs.markFailed).not.toHaveBeenCalled();
    expect(jobs.markCompleted).toHaveBeenCalledWith(
      'job-1',
      expect.objectContaining({
        summary: expect.objectContaining({ attachmentsExported: 8 }),
      }),
    );
    const entries = await listEntries(storage.uploaded!);
    expect(entries).toEqual([
      ...photos.slice(0, 7).map((p) => ({
        name: `attachments/photos/${p.id}.jpg`,
        compressionMethod: ZIP_STORE,
      })),
      { name: 'attachments/photos/scan.jpg', compressionMethod: ZIP_DEFLATE },
      { name: 'data.json', compressionMethod: ZIP_DEFLATE },
    ]);
  });

  it('skips attachments that cannot be read', async () => {
    const storage = new FakeStorage(new Set(['photos/gone']));
    const jobs = fakeJobs();

    await makeRunner(
      [photo('a'), photo('gone'), photo('b')],
      storage,
      jobs,
    ).run('job-1', 'user-1');

    const entries = await listEntries(storage.uploaded!);
    expect(entries.map((e) => e.name)).toEqual([
      'attachments/photos/a.jpg',
      'attachments/photos/b.jpg',
      'data.json',
    ]);
    expect(jobs.markCompleted).toHaveBeenCalledWith(
      'job-1',
      expect.objectContaining({
        summary: expect.objectContaining({ attachmentsExported: 2 }),
      }),
    );
  });

  it('stops without uploading once the sweeper has failed the job', async () => {
    const storage = new FakeStorage();
    const jobs = fakeJobs();
    jobs.setProgress.mockResolvedValue(false);

    await makeRunner([photo('a')], storage, jobs).run('job-1', 'user-1');

    expect(storage.uploaded).toBeNull();
    expect(jobs.markCompleted).not.toHaveBeenCalled();
    expect(jobs.markFailed).not.toHaveBeenCalled();
  });

  it('deletes the upload when the job was failed while uploading', async () => {
    const storage = new FakeStorage();
    const jobs = fakeJobs();
    jobs.markCompleted.mockResolvedValue(false);

    await makeRunner([photo('a')], storage, jobs).run('job-1', 'user-1');

    expect(storage.deleted).toEqual([
      'account-transfer/exports/user-1/job-1.zip',
    ]);
    expect(jobs.markFailed).not.toHaveBeenCalled();
  });
});
