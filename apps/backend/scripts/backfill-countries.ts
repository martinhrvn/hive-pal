/**
 * Backfill country codes for existing apiaries.
 *
 * Apiaries with coordinates get `country` resolved offline from their
 * latitude/longitude. A user's countries are read from their apiaries, so
 * nothing is stored on the user.
 *
 * Safe to re-run: rows that already have a country are left untouched, and a
 * coordinate on open water simply stays unresolved.
 *
 * Usage:
 *   local:      pnpm --filter backend db:backfill-countries
 *   container:  node apps/backend/dist/bundle/backfill-countries.js
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { countryCodeForCoordinates } from '../src/common/country';

const BATCH_SIZE = 500;

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function backfillPage(cursor: string | undefined) {
  const apiaries = await prisma.apiary.findMany({
    where: {
      latitude: { not: null },
      longitude: { not: null },
      country: null,
    },
    select: { id: true, latitude: true, longitude: true },
    orderBy: { id: 'asc' },
    take: BATCH_SIZE,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });

  const idsByCountry = new Map<string, string[]>();
  for (const apiary of apiaries) {
    const country = countryCodeForCoordinates(
      apiary.latitude,
      apiary.longitude,
    );
    if (country) {
      idsByCountry.set(country, [
        ...(idsByCountry.get(country) ?? []),
        apiary.id,
      ]);
    }
  }

  // One statement per country on the page instead of one per apiary.
  const results = await Promise.all(
    [...idsByCountry.entries()].map(([country, ids]) =>
      prisma.apiary.updateMany({
        where: { id: { in: ids } },
        data: { country },
      }),
    ),
  );

  return {
    scanned: apiaries.length,
    resolved: results.reduce((sum, result) => sum + result.count, 0),
    lastId: apiaries.at(-1)?.id,
  };
}

interface Totals {
  scanned: number;
  resolved: number;
}

async function backfillApiaryCountries(
  totals: Totals,
  cursor?: string,
): Promise<Totals> {
  const page = await backfillPage(cursor);
  if (!page.lastId) {
    return totals;
  }

  const next = {
    scanned: totals.scanned + page.scanned,
    resolved: totals.resolved + page.resolved,
  };
  console.log(
    `Apiaries: scanned ${next.scanned}, resolved ${next.resolved} (through ${page.lastId})`,
  );
  return backfillApiaryCountries(next, page.lastId);
}

async function main() {
  console.log('Backfilling apiary countries...');
  const { scanned, resolved } = await backfillApiaryCountries({
    scanned: 0,
    resolved: 0,
  });
  console.log(
    `Resolved ${resolved} of ${scanned} apiaries with coordinates and no country.`,
  );
}

main()
  .catch((error) => {
    console.error('Country backfill failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
