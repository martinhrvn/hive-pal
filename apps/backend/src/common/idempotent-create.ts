import { BadRequestException, ConflictException } from '@nestjs/common';
import { z } from 'zod';
import { Prisma } from '@/prisma/client';

const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

const idInUse = (id: string) =>
  new ConflictException(`ID ${id} is already in use`);

interface IdempotentCreate<T> {
  /** Id chosen by the client; without one this is a plain create. */
  id: string | undefined;
  /** The row with this id, if the caller may write to it. */
  find: (id: string) => Promise<T | null>;
  create: () => Promise<T>;
  /**
   * Whether any row has this id, in or out of the caller's scope. Give it when
   * `create` has effects before the insert (a storage write), so a taken id is
   * refused before they happen.
   */
  isTaken?: (id: string) => Promise<boolean>;
}

/**
 * Create that is safe to repeat. A client that queues writes while offline
 * picks the id itself and may send the same create more than once (a lost
 * response, a retry after reconnecting). The repeat returns the row the first
 * attempt stored and does nothing else.
 *
 * An id that belongs to a row outside the caller's write scope is a 409; the
 * row itself is never returned.
 */
export async function createOrGetExisting<T>({
  id,
  find,
  create,
  isTaken,
}: IdempotentCreate<T>): Promise<T> {
  if (!id) return create();

  const existing = await find(id);
  if (existing) return existing;
  if (await isTaken?.(id)) throw idInUse(id);

  try {
    return await create();
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // Lost a race with the same request, or the id is someone else's.
    const stored = await find(id);
    if (stored) return stored;
    throw idInUse(id);
  }
}

/**
 * Reads the optional client id of a multipart upload. Upload ids end up in
 * storage keys, so anything that is not a UUID is rejected.
 */
export function parseClientId(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw new BadRequestException('id must be a UUID');
  return parsed.data;
}
