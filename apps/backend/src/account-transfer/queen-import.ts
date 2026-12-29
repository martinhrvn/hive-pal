import { Prisma } from '@/prisma/client';
import type { ExportEnvelope, QueenExport } from 'shared-schemas';
import { QueenMovementService } from '../queens/queen-movement.service';

type ApiaryExport = ExportEnvelope['apiaries'][number];

/** Every queen of an exported apiary, with the hive she is in, if any. */
export const queensOf = (
  apiary: ApiaryExport,
): { queen: QueenExport; hiveId: string | null }[] => [
  ...apiary.hives.flatMap((hive) =>
    hive.queens.map((queen) => ({ queen, hiveId: hive.id })),
  ),
  ...apiary.queens.map((queen) => ({ queen, hiveId: null })),
];

const toDate = (value: string | null | undefined) =>
  value ? new Date(value) : null;

export const toQueenData = (q: QueenExport) => ({
  name: q.name ?? null,
  marking: q.marking ?? null,
  color: q.color ?? null,
  clipped: q.clipped ?? false,
  year: q.year ?? null,
  source: q.source ?? null,
  status: q.status as never,
  installedAt: toDate(q.installedAt),
  replacedAt: toDate(q.replacedAt),
  // Older exports have no timestamp: keep the default (now)
  statusChangedAt: toDate(q.statusChangedAt) ?? undefined,
  cellCappedAt: toDate(q.cellCappedAt),
  emergedAt: toDate(q.emergedAt),
  notes: q.notes ?? null,
  breeder: q.breeder ?? null,
  line: q.line ?? null,
  matingType: (q.matingType ?? null) as never,
  matingStation: q.matingStation ?? null,
  matedAt: toDate(q.matedAt),
  gentleness: q.gentleness ?? null,
  hygiene: q.hygiene ?? null,
  swarmResistance: q.swarmResistance ?? null,
  honeyProduction: q.honeyProduction ?? null,
});

/** Exported ids to the ids of the rows created for them. */
export type ImportedIds = {
  hives: Map<string, { id: string; apiaryId: string }>;
  queens: Map<string, string>;
};

/**
 * Movements and mothers can point at any apiary, so they are added once all
 * apiaries are in. References to what was not imported keep their name only.
 */
export class QueenLinksImport {
  private readonly names = new Map<string, { hive: string; apiary: string }>();

  constructor(
    envelope: ExportEnvelope,
    private readonly ids: ImportedIds,
    private readonly movements: QueenMovementService,
  ) {
    for (const apiary of envelope.apiaries) {
      for (const hive of apiary.hives) {
        this.names.set(hive.id, { hive: hive.name, apiary: apiary.name });
      }
    }
  }

  async add(tx: Prisma.TransactionClient, queen: QueenExport): Promise<void> {
    const queenId = this.ids.queens.get(queen.id);
    if (!queenId) return;

    const motherQueenId =
      queen.motherQueenId && this.ids.queens.get(queen.motherQueenId);
    if (motherQueenId) {
      await tx.queen.update({
        where: { id: queenId },
        data: { motherQueenId },
      });
    }
    await tx.queenMovement.createMany({
      data: queen.movements.map((m) => {
        const from = this.place(m.fromHiveId, m.fromHiveName, m.fromApiaryName);
        const to = this.place(m.toHiveId, m.toHiveName, m.toApiaryName);
        return {
          queenId,
          fromHiveId: from.hiveId,
          fromHiveName: from.hiveName,
          fromApiaryId: from.apiaryId,
          fromApiaryName: from.apiaryName,
          toHiveId: to.hiveId,
          toHiveName: to.hiveName,
          toApiaryId: to.apiaryId,
          toApiaryName: to.apiaryName,
          movedAt: new Date(m.movedAt),
          createdAt: m.createdAt ? new Date(m.createdAt) : undefined,
          reason: m.reason ?? null,
          notes: m.notes ?? null,
        };
      }),
    });
    // Completes a history that does not lead to her hive (older exports)
    await this.movements.load(tx, queenId);
  }

  private place(
    oldHiveId: string | null,
    hiveName: string | null | undefined,
    apiaryName: string | null | undefined,
  ) {
    const hive = oldHiveId ? this.ids.hives.get(oldHiveId) : undefined;
    const names = oldHiveId ? this.names.get(oldHiveId) : undefined;
    return {
      hiveId: hive?.id ?? null,
      hiveName: hiveName ?? names?.hive ?? null,
      apiaryId: hive?.apiaryId ?? null,
      apiaryName: apiaryName ?? names?.apiary ?? null,
    };
  }
}
