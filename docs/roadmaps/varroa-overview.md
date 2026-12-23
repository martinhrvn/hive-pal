# Varroa overview: ideas from VarroaSystem

> Research notes for #349. [VarroaSystem](https://github.com/jberthing/VarroaSystem)
> (MIT) is a Danish, local-first app for tracking natural mite drop. We took
> ideas from it, no code. Reviewed from its source and screenshots, not by
> using the app.

## Comparison

| VarroaSystem                                                      | Hive Pal                               | Verdict                                                                               |
| ----------------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------- |
| Dashboard of all hives, highest load first, with trend            | Only per hive                          | **Prototyped** on this branch                                                         |
| Average mites/day per year, warning under 12 sampled days         | None                                   | **Prototyped**, showing the number of counts instead of a warning                     |
| Fixed bands at 3 / 5 / 10 mites/day                               | One configurable threshold per unit    | **Adapted**: "watch" from 50% of the apiary's threshold                               |
| One chart with a line per hive                                    | Chart per hive                         | **Adapted**: small charts on a shared scale; many lines in one chart are hard to read |
| Count sheet: one date and number of days, one mite field per hive | Bulk Add has counts, but no such sheet | **Next** (below)                                                                      |
| Import of VarroDetector results (mites counted from board photos) | None                                   | **Later**, if users ask                                                               |
| Start and end date for biotechnical measures                      | `days` on `VARROA_CONTROL`             | Covered                                                                               |
| Natural drop only                                                 | Natural drop and bee samples           | Hive Pal does more                                                                    |
| Weekly / monthly / moving average, log scale, chart download      | None                                   | Skip: counts are usually too sparse                                                   |

## Prototype

The apiary's **Varroa** tab opens with a tile per active hive that has a count
in the past year. Members who are not owners see it too; the settings below it
stay owner-only.

- Order: above threshold, watch, treated since, treatment drop, low, outdated.
  Within a group by load divided by threshold, so % infestation and mites/day
  can be ranked together. They are never converted into each other.
- A natural drop within 14 days of a treatment gets no rating or trend and is
  left out of the average.
- Counts older than 60 days show "Count again".
- Hives without a count in the past year are listed below the tiles.

It reads existing endpoints; there are no backend changes.

## Open questions

- Is 50% of the threshold the right point for "watch"? It is our guess, not
  published guidance. So is the 14-day window: long treatments (strips) keep
  mites falling for longer.
- Should thresholds vary by season? Guidance differs between spring and late
  summer.
- Should the dashboard show the most urgent hives across all apiaries?

## Next step

A count sheet in Bulk Add: date, method and days (or sample size) once at the
top, then one mite field per hive. The bulk inspection sheet (#354) already has
the grid.
