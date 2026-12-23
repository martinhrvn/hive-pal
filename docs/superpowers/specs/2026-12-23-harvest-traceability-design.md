# Harvest traceability fields (#351)

Status: approved 2026-12-23

## Intent
Beekeepers who sell honey need to record traceability data per harvest. The
same data will later feed a label creator, so it must be stored as structured
fields.

## Goals
- Four optional fields per harvest: lot number, moisture (%), honey type /
  floral source, best-before date.
- Shown and editable on the harvest page, including after finalization.
- Listed per harvest in the report page, CSV and PDF.

## Non-goals
- Label creator, auto-generated lot numbers, calculated best-before dates.
- Exposing the fields on public share links.
- Changes to the harvest creation wizard.
- PDF font support for characters such as č and ľ (existing problem, separate fix).

## Approaches
1. **Nullable columns on `Harvest` (picked).** Simple, typed, easy for labels to
   read. One lot per harvest.
2. Separate lot table. Supports several lots per harvest and blends, but is more
   than was asked for.
3. Free-form field. Least work, but hard to use for labels.

## Design
- **Data:** nullable `lotNumber`, `moisture`, `honeyType` (free text) and
  `bestBefore` on `Harvest`, with a migration. Moisture is validated as 0-100.
  Fields can be cleared again. Shared Zod schemas cover input and response.
- **Finalized harvests:** only these four fields can be changed. Date, weight,
  hives and notes stay locked, and editing does not reopen the harvest or touch
  its actions. Existing apiary access rules apply.
- **Harvest page:** a "Traceability" card with one edit form.
- **Reports:** a "Harvests" table on the Overview tab and a matching CSV and PDF
  section: date, weight and the four fields, for completed harvests in the
  selected period.
- **Account transfer:** export and import carry the fields; older archives
  without them still import.
- **i18n:** `en` and `sk` only.
- **Tests:** backend tests for saving, clearing, the finalized rule, reports and
  transfer; component tests for the card and the report table.

## Left to the builder
Endpoint shape, component boundaries, column order and empty-value display.
