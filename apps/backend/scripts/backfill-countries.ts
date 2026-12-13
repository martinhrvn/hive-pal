/**
 * Backfill country codes for existing data.
 *
 * 1. Apiaries with coordinates get `country` resolved offline from their
 *    latitude/longitude.
 * 2. Users without a country get the most common country among their owned
 *    apiaries (users can correct it later in settings).
 *
 * Safe to re-run: rows that already have a country are left untouched, and a
 * coordinate on open water simply stays unresolved.
 *
 * Usage:
 *   pnpm --filter backend db:backfill-countries
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { countryCodeForCoordinates } from '../src/common/country';

const BATCH_SIZE = 500;

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function backfillApiaryCountries(): Promise<number> {
  let cursor: string | undefined;
  let updated = 0;
  let scanned = 0;

  for (;;) {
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

    if (apiaries.length === 0) {
      break;
    }

    for (const apiary of apiaries) {
      scanned += 1;
      const country = countryCodeForCoordinates(
        apiary.latitude,
        apiary.longitude,
      );
      if (country) {
        await prisma.apiary.update({
          where: { id: apiary.id },
          data: { country },
        });
        updated += 1;
      }
    }

    cursor = apiaries[apiaries.length - 1].id;
    console.log(
      `Apiaries: scanned ${scanned}, resolved ${updated} (through ${cursor})`,
    );
  }

  return updated;
}

async function backfillUserCountries(): Promise<number> {
  const users = await prisma.user.findMany({
    where: { country: null },
    select: {
      id: true,
      apiaries: {
        where: { country: { not: null } },
        select: { country: true },
      },
    },
  });

  let updated = 0;
  for (const user of users) {
    const counts = new Map<string, number>();
    for (const apiary of user.apiaries) {
      if (apiary.country) {
        counts.set(apiary.country, (counts.get(apiary.country) ?? 0) + 1);
      }
    }

    const mostCommon = [...counts.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    )[0]?.[0];

    if (mostCommon) {
      await prisma.user.update({
        where: { id: user.id },
        data: { country: mostCommon },
      });
      updated += 1;
    }
  }

  return updated;
}

async function main() {
  console.log('Backfilling apiary countries...');
  const apiaries = await backfillApiaryCountries();
  console.log(`Resolved ${apiaries} apiary countries.`);

  console.log('Backfilling user countries from their apiaries...');
  const users = await backfillUserCountries();
  console.log(`Resolved ${users} user countries.`);
}

main()
  .catch((error) => {
    console.error('Country backfill failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
