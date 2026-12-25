# Harvest Traceability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Record lot number, moisture, honey type and best-before date per harvest, and list them in the report page, CSV and PDF.

**Architecture:** Four nullable columns on `Harvest`, written through a dedicated `PUT /harvests/:id/traceability` endpoint so the existing "completed harvests are locked" rule in `update()` stays untouched. One mapping helper converts between database rows and JSON for the harvest API, reports and account transfer. Reports gain a `harvests` array that the page, CSV and PDF all read.

**Tech Stack:** NestJS, Prisma 7 / PostgreSQL, Zod, pdfkit, Vitest; React 19, React Hook Form, React Query, Playwright component tests.

**Spec:** `docs/superpowers/specs/2026-12-23-harvest-traceability-design.md`

## Global Constraints

- Field names everywhere: `lotNumber`, `moisture`, `honeyType`, `bestBefore`. All optional.
- Moisture is 0-100 inclusive. `lotNumber` max 100 characters, `honeyType` max 200 (plan's choice).
- `bestBefore` is a calendar date: `@db.Date` in the database, `YYYY-MM-DD` in JSON, never a timestamp.
- Only these four fields may change on a COMPLETED harvest. Saving them never changes status or actions.
- Do not add the fields to `shares.service.ts` or the harvest wizard.
- Translations go in `en` and `sk` only. Display dates with `useDateFormat()`.
- Work on branch `feat/harvest-traceability` in its worktree (stacked on `feat/treatment-withdrawal-records`, PR #361; the migration must sort after `20261223200000_add_treatment_record_fields`). Commit after each task, staging only that task's files, with the session's attribution lines. Do not push.
- Use the throwaway test database (`pnpm db:up:test`, `.env.test`) for everything. Do not touch the owner's dev database.
- Zod is v4: use `z.uuid()`, `z.iso.date()`, `z.looseObject()`.
- After changing `packages/shared-schemas`, run `pnpm --filter shared-schemas build`; the apps import its `dist`.

## Review Focus

1. Best-before viewed in a timezone west of UTC: shows the day entered, not the day before (Task 4).
2. Clearing a saved field: it is stored as null and shows as empty, not `0`, `""` or the old value (Tasks 1, 4).
3. Moisture of `0`, or a decimal such as `17.8`: kept exactly, not treated as missing (Tasks 1, 3).
4. Honey type or lot containing commas or quotes: the CSV columns stay aligned (Task 3).
5. Viewer without write access to a shared apiary: the save is rejected (Task 1).

---

### Task 1: Store and edit the fields

**Files:**
- Modify: `apps/backend/prisma/schema.prisma` (model `Harvest`)
- Create: `apps/backend/prisma/migrations/20261223210000_add_harvest_traceability/migration.sql`
- Modify: `packages/shared-schemas/src/harvests/harvest.schema.ts`
- Create: `apps/backend/src/harvests/harvest-traceability.ts`
- Modify: `apps/backend/src/harvests/harvests.service.ts`, `apps/backend/src/harvests/harvests.controller.ts`
- Test: `apps/backend/src/harvests/harvest-traceability.spec.ts`, `apps/backend/test/harvest.e2e-spec.ts`

**Interfaces:**
- Produces, from `shared-schemas`: `updateHarvestTraceabilitySchema`, type `UpdateHarvestTraceability` = `{ lotNumber?: string | null; moisture?: number | null; honeyType?: string | null; bestBefore?: string | null }`; `HarvestResponse` gains the same four fields as `.optional()` (no null).
- Produces, from `harvest-traceability.ts`:
  - `interface TraceabilityJson { lotNumber: string | null; moisture: number | null; honeyType: string | null; bestBefore: string | null }`
  - `toTraceabilityJson(row: { lotNumber: string | null; moisture: number | null; honeyType: string | null; bestBefore: Date | null }): TraceabilityJson`
  - `toTraceabilityData(input: UpdateHarvestTraceability)`: Prisma data; `undefined` stays `undefined` (unchanged), `null` stays `null` (cleared), `bestBefore` becomes a UTC-midnight `Date`.
- Produces: `HarvestsService.updateTraceability(harvestId: string, userId: string, dto: UpdateHarvestTraceability): Promise<HarvestResponse>`

- [ ] **Step 1: Write the failing helper tests**

```ts
it('keeps the calendar date and exact moisture in both directions', () => {
  const data = toTraceabilityData({ lotNumber: 'L-1', moisture: 17.8, honeyType: 'Linden', bestBefore: '2028-06-30' });
  expect(data.bestBefore).toEqual(new Date('2028-06-30T00:00:00.000Z'));
  expect(toTraceabilityJson({ lotNumber: 'L-1', moisture: 17.8, honeyType: 'Linden', bestBefore: data.bestBefore as Date }))
    .toEqual({ lotNumber: 'L-1', moisture: 17.8, honeyType: 'Linden', bestBefore: '2028-06-30' });
});
it('separates cleared fields from untouched ones', () => {
  const data = toTraceabilityData({ lotNumber: null, bestBefore: null, moisture: 0 });
  expect(data).toMatchObject({ lotNumber: null, bestBefore: null, moisture: 0 });
  expect(data.honeyType).toBeUndefined();
});
```

- [ ] **Step 2: Run them.** `cd apps/backend && pnpm vitest run --project unit src/harvests`. Expected: FAIL, module not found.
- [ ] **Step 3: Add the Prisma fields** `lotNumber String?`, `moisture Float?`, `honeyType String?`, `bestBefore DateTime? @db.Date`. Write the migration by hand: one `ALTER TABLE "Harvest"` adding `"bestBefore" DATE`, `"honeyType" TEXT`, `"lotNumber" TEXT`, `"moisture" DOUBLE PRECISION`. Run `pnpm db:up:test`, `pnpm exec dotenvx run -f .env.test -- prisma migrate deploy`, then `pnpm exec dotenvx run -f .env.test -- prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`; it must show no `Harvest` changes. Run `pnpm prisma:generate`.
- [ ] **Step 4: Add the shared schemas.** Strings are trimmed and an empty string becomes `null`. `bestBefore` accepts only real dates: `2027-02-30` and full timestamps fail. Build the package.
- [ ] **Step 5: Implement the helper.** Re-run Step 2. Expected: PASS.
- [ ] **Step 6: Write the failing e2e tests** in `test/harvest.e2e-spec.ts`, using the setup and cleanup pattern of `test/split.e2e-spec.ts`. Create a COMPLETED harvest with one hive and one linked HARVEST action. Tests and assertions:
  - `saves all four fields on a completed harvest`: PUT returns 200 with the exact values; a following GET returns the same; status is still `COMPLETED` and the action still exists.
  - `clears a field sent as null and leaves omitted fields alone`: after `{ lotNumber: null }`, `lotNumber` is absent from the response and `moisture` is unchanged.
  - `rejects invalid values`: `moisture: 101`, `moisture: -1` and `bestBefore: '2027-02-30'` each return 400.
  - `rejects a user without write access`: an `ApiaryMember` with the read-only role, and an unrelated user, each get 404 and the row is unchanged.
  - `still locks other fields`: `PUT /harvests/:id` with `{ notes: 'x' }` on the completed harvest returns 400.
- [ ] **Step 7: Run them.** With the test database still up, `pnpm exec dotenvx run -f .env.test -- vitest run --project e2e test/harvest.e2e-spec.ts`. Expected: the new-endpoint tests FAIL with 404.
- [ ] **Step 8: Implement `updateTraceability` and `@Put(':id/traceability')`.** Look up with `apiaryWriteAccessWhere(userId)`, throw `NotFoundException` as `update()` does, and skip the status check. Extend `mapToResponse` using the helper, converting null to undefined.
- [ ] **Step 9: Re-run Step 7, then `pnpm typecheck`.** Expected: PASS.
- [ ] **Final step: Commit** as `feat(harvests): store and edit traceability fields (#351)`.

### Task 2: Carry the fields through account transfer

**Files:**
- Modify: `packages/shared-schemas/src/account-transfer/account-transfer.schema.ts` (`harvestExportSchema`)
- Modify: `apps/backend/src/account-transfer/account-transfer.export.runner.ts` (harvest mapping), `account-transfer.import.runner.ts` (`tx.harvest.create`)
- Test: `apps/backend/src/account-transfer/account-transfer.harvest.spec.ts` (new), `account-transfer.export.runner.spec.ts` (existing)

**Interfaces:**
- Consumes: `toTraceabilityJson`, `toTraceabilityData` from Task 1.
- Produces: `harvestExportSchema` is exported and gains the four fields as `.nullable().optional()`. The export version is unchanged.

- [ ] **Step 1: Write the failing tests**
  - `round-trips traceability`: `harvestExportSchema.parse({ ...base, ...toTraceabilityJson(row) })` passed to `toTraceabilityData` equals the original four row values.
  - `accepts archives made before the fields existed`: parsing `base` alone succeeds and all four values from `toTraceabilityData` are `undefined`.
  - `rejects a wrongly typed field`: `moisture: 'wet'` fails to parse.
  - In the export runner spec, `exports harvest traceability`: `fakePrisma` returns one harvest with all four fields, and `data.json` in the uploaded zip contains them, with `bestBefore` as `2028-06-30`.
- [ ] **Step 2: Run them.** `pnpm vitest run --project unit src/account-transfer`. Expected: FAIL, `harvestExportSchema` is not exported.
- [ ] **Step 3: Implement.** Extend and export the schema, rebuild the package, then spread `toTraceabilityJson(h)` into the export mapping and `toTraceabilityData(h)` into the import create.
- [ ] **Step 4: Re-run Step 2 and `pnpm typecheck`.** Expected: PASS. Then read both runners to confirm they use the helpers; no test runs the import runner.
- [ ] **Final step: Commit** as `feat(account-transfer): carry harvest traceability (#351)`.

### Task 3: Harvests in report data, CSV and PDF

**Files:**
- Modify: `packages/shared-schemas/src/reports/report.schema.ts`, `apps/backend/src/reports/dto/apiary-statistics.dto.ts`
- Create: `apps/backend/src/reports/harvest-report.ts`
- Modify: `apps/backend/src/reports/reports.service.ts`
- Test: `apps/backend/src/reports/harvest-report.spec.ts`, `apps/backend/src/reports/reports.service.spec.ts` (existing; add `harvests: []` to its fixture), `apps/backend/test/harvest.e2e-spec.ts`

**Interfaces:**
- Consumes: `toTraceabilityJson` from Task 1.
- Produces, from `shared-schemas`: `harvestReportRowSchema`, type `HarvestReportRow` = `{ harvestId: string; date: string; weightKg: number | null } & TraceabilityJson fields`; `ApiaryStatistics` and `ApiaryStatisticsDto` gain `harvests: HarvestReportRow[]`, newest first.
- Produces, from `harvest-report.ts`: `escapeCsv(value: string | number | null | undefined): string` (moved out of `exportCsv` unchanged, including its formula protection), `harvestCsvLines(rows: HarvestReportRow[]): string[]`, `harvestPdfLines(row: HarvestReportRow): string[]`.

- [ ] **Step 1: Write the failing tests**

```ts
const row = { harvestId: 'h1', date: '2026-07-01T10:00:00.000Z', weightKg: 12.5, lotNumber: 'L-1',
  moisture: 0, honeyType: 'Linden, "forest"', bestBefore: '2028-06-30' };
const empty = { ...row, weightKg: null, lotNumber: null, moisture: null, honeyType: null, bestBefore: null };

expect(harvestCsvLines([row, empty])).toEqual([
  'Harvests',
  'Date,Weight (kg),Lot Number,Moisture (%),Honey Type,Best Before',
  '2026-07-01,12.5,L-1,0,"Linden, ""forest""",2028-06-30',
  '2026-07-01,,,,,',
]);
expect(harvestPdfLines(row)).toEqual(['Weight: 12.5 kg', 'Lot Number: L-1', 'Moisture: 0%',
  'Honey Type: Linden, "forest"', 'Best Before: 2028-06-30']);
expect(harvestPdfLines(empty)).toEqual([]);
expect(harvestCsvLines([{ ...row, lotNumber: '=1+1' }])[2]).toContain(",'=1+1,");
```

- [ ] **Step 2: Run them.** `pnpm vitest run --project unit src/reports`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement the schemas and helpers.** Rebuild the package and re-run. Expected: PASS.
- [ ] **Step 4: Write the failing e2e test** `lists completed harvests in the period`: with one COMPLETED harvest now, one DRAFT now and one COMPLETED two years ago, `GET /reports/statistics?period=1month` (with `x-apiary-id`) returns exactly the first in `harvests` with its four fields. A harvest of 10 `lb` reports `weightKg` 4.54. The CSV export contains its lot number, and the PDF export returns 200 with a body starting `%PDF`.
- [ ] **Step 5: Run it** with the Task 1 Step 7 command. Expected: FAIL, `harvests` undefined.
- [ ] **Step 6: Wire it into `ReportsService`.** Replace the `harvest.count` call with one `findMany` (same filter, `orderBy: { date: 'desc' }`) that supplies both `totalHarvests` and `harvests`. Use `convertToKg`, rounded to 2 decimals. In both exports add the section after Hive Details, only when there are rows; PDF rows use the harvest's `YYYY-MM-DD` date as their heading.
- [ ] **Step 7: Re-run Steps 2 and 5, then `pnpm typecheck`.** Expected: PASS.
- [ ] **Final step: Commit** as `feat(reports): list harvests with traceability in report exports (#351)`.

### Task 4: Traceability card on the harvest page

**Files:**
- Modify: `apps/frontend/src/api/hooks/useHarvests.ts`
- Create: `apps/frontend/src/pages/harvest/components/harvest-traceability-card.tsx`, with `.story.tsx` and `.spec.tsx` beside it
- Modify: `apps/frontend/src/pages/harvest/harvest-detail-page.tsx` (render between the info and hives cards)
- Modify: `apps/frontend/public/locales/{en,sk}/harvest.json`
- Modify: `docs/docs/user-guide/harvest.md`

**Interfaces:**
- Consumes: `UpdateHarvestTraceability`, `updateHarvestTraceabilitySchema`, `HarvestResponse`.
- Produces: `useUpdateHarvestTraceability()`, a mutation taking `{ harvestId: string; data: UpdateHarvestTraceability }`; on success it invalidates the harvest detail, harvest lists and `['reports', 'statistics']`.
- Produces: `HarvestTraceabilityCard({ harvest }: { harvest: HarvestResponse })`.
- Produces locale keys `harvest:traceability.{title,lotNumber,moisture,honeyType,honeyTypePlaceholder,bestBefore,saved,saveFailed,invalidMoisture}`. Slovak: "Vysledovateľnosť", "Číslo šarže", "Vlhkosť (%)", "Druh medu / zdroj znášky", "napr. lipový, kvetový", "Minimálna trvanlivosť do", "Údaje boli uložené", "Údaje sa nepodarilo uložiť", "Zadajte hodnotu od 0 do 100".

- [ ] **Step 1: Write the story and failing component tests.** Stories: `Completed` (all four set, `bestBefore: '2028-06-30'`) and `Empty`. Route the PUT and capture its body. Tests:
  - `shows the best-before day in a western timezone`: with `test.use({ timezoneId: 'America/Los_Angeles' })`, the page shows `06/30/2028`.
  - `edits a completed harvest`: Edit is visible; changing the lot and saving sends all four fields, with moisture as a number and `bestBefore` as `2028-06-30`; the form then closes.
  - `sends null for cleared fields`: clearing moisture and best-before sends `null` for both.
  - `blocks moisture over 100`: entering `101` shows the `invalidMoisture` text and sends nothing.
  - `keeps the form open when saving fails`: a 500 response shows the `saveFailed` toast and the typed values remain.
  - `shows empty fields as not set`: `Empty` shows the existing `harvest:detail.notSet` text four times.
- [ ] **Step 2: Run them.** `cd apps/frontend && pnpm test:ct harvest-traceability-card`. Expected: FAIL.
- [ ] **Step 3: Implement the hook, card and strings.** React Hook Form with `Input` (`type="number" step="0.1"` for moisture, `type="date"` for best-before) and labels tied to inputs. Reset the form from `harvest` each time Edit is pressed. Reuse `common:actions.{edit,save,cancel}`. Render the card for every status.
- [ ] **Step 4: Re-run Step 2.** Expected: PASS.
- [ ] **Step 5: Add a "Traceability" section to the user guide** after "Finalizing the Harvest": the four fields, that they stay editable after finalizing, and that they appear in reports and exports.
- [ ] **Final step: Commit** as `feat(harvests): add traceability card to the harvest page (#351)`.

### Task 5: Harvest table on the report page, and final checks

**Files:**
- Create: `apps/frontend/src/pages/reports/components/tables/harvest-table.tsx`, with `.story.tsx` and `.spec.tsx` beside it
- Modify: `apps/frontend/src/pages/reports/reports-page.tsx` (Overview tab, below `HiveComparisonTable`)
- Modify: `apps/frontend/public/locales/{en,sk}/common.json`

**Interfaces:**
- Consumes: `HarvestReportRow`, `ApiaryStatistics['harvests']`.
- Produces: `HarvestTable({ harvests, isLoading }: { harvests: HarvestReportRow[] | undefined; isLoading: boolean })`.
- Produces locale keys `common:reports.harvests.{title,date,weight,lotNumber,moisture,honeyType,bestBefore}`; Slovak title "Medobrania", other terms as in Task 4.

- [ ] **Step 1: Write the story and failing tests**
  - `lists harvests with their traceability`: the row shows `12.5 kg`, `L-1`, `0%`, `Linden` and `06/30/2028`.
  - `marks missing values`: a row with nulls shows `—` in five cells.
  - `shows the no-data message`: an empty array shows `messages.noData`.
- [ ] **Step 2: Run them.** `pnpm test:ct harvest-table`. Expected: FAIL.
- [ ] **Step 3: Implement the table** with `DataTable` and `useDataTable` as in `hive-comparison-table.tsx` (sorting on, date newest first, `InlineEmptyState`), the existing `reports.table.kgValue` key and `useDateFormat()`. Re-run. Expected: PASS.
- [ ] **Step 4: Do the CLAUDE.md component pass** on touched frontend files: i18n, the `composition-patterns` and `react-best-practices` skills, and the SonarCloud query. Fix findings in the code this plan touches; report larger existing ones instead of refactoring the detail page.
- [ ] **Step 5: Run the full checks.** Frontend: `pnpm typecheck`, `pnpm lint`, `pnpm test:ct`. Backend: `pnpm typecheck`, `pnpm test:unit`, `pnpm test:e2e`, and `pnpm exec eslint` on touched files (the `lint` script rewrites files across the whole tree). Run `pnpm exec prettier --check` on touched files, including the locale JSON, and `pnpm weblate:format:check` from the root. Report any failure that existed before this work separately.
- [ ] **Final step: Commit** as `feat(reports): show harvests on the report page (#351)`.
