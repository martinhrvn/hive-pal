import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@/prisma/client';
import { createOrGetExisting, parseClientId } from './idempotent-create';

const ID = '3f0c1a52-6d0e-4c53-9d6f-0f5e4b7a9c11';

const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });

describe('createOrGetExisting', () => {
  it('creates without looking anything up when no id is given', async () => {
    const find = vi.fn();
    const create = vi.fn().mockResolvedValue('new');

    await expect(
      createOrGetExisting({ id: undefined, find, create }),
    ).resolves.toBe('new');
    expect(find).not.toHaveBeenCalled();
  });

  it('creates when the id is free', async () => {
    const create = vi.fn().mockResolvedValue('new');

    await expect(
      createOrGetExisting({
        id: ID,
        find: vi.fn().mockResolvedValue(null),
        create,
      }),
    ).resolves.toBe('new');
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('returns the stored row and skips the create on a repeat', async () => {
    const create = vi.fn();

    await expect(
      createOrGetExisting({
        id: ID,
        find: vi.fn().mockResolvedValue('stored'),
        create,
      }),
    ).resolves.toBe('stored');
    expect(create).not.toHaveBeenCalled();
  });

  it('returns the row a concurrent request stored first', async () => {
    const find = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce('stored');

    await expect(
      createOrGetExisting({
        id: ID,
        find,
        create: vi.fn().mockRejectedValue(uniqueViolation()),
      }),
    ).resolves.toBe('stored');
  });

  it('answers 409 when the id belongs to a row out of scope', async () => {
    await expect(
      createOrGetExisting({
        id: ID,
        find: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockRejectedValue(uniqueViolation()),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses a taken id before the create runs', async () => {
    const create = vi.fn();

    await expect(
      createOrGetExisting({
        id: ID,
        find: vi.fn().mockResolvedValue(null),
        isTaken: vi.fn().mockResolvedValue(true),
        create,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(create).not.toHaveBeenCalled();
  });

  it('passes other errors through', async () => {
    const failure = new Error('database is down');

    await expect(
      createOrGetExisting({
        id: ID,
        find: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockRejectedValue(failure),
      }),
    ).rejects.toBe(failure);
  });
});

describe('parseClientId', () => {
  it('treats a missing or empty value as no id', () => {
    expect(parseClientId(undefined)).toBeUndefined();
    expect(parseClientId('')).toBeUndefined();
  });

  it('accepts a UUID', () => {
    expect(parseClientId(ID)).toBe(ID);
  });

  it('rejects anything else, since the id ends up in a storage key', () => {
    expect(() => parseClientId('../../etc/passwd')).toThrow(
      BadRequestException,
    );
  });
});
