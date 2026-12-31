---
name: design-audit
description:
  Visual design checklist for a Hive Pal screen, component or screenshot,
  aligned with the app's Tailwind tokens. Covers visual hierarchy, icons,
  color, spacing, type scale, glass and interaction states. Use when asked to
  audit or review the design of something, to fix one visual aspect ("just fix
  the spacing", "check the colors"), or when choosing tokens or text styles for
  new UI. For a full page clean-up including React code, use ui-polish-pass.
---

# Design audit (Hive Pal frontend)

Layout is in scope: tidying classes on a page whose layout wastes space leaves
it just as dull. That includes a shared component (e.g. the timeline) when it
is what makes the page weak: find every page that uses it, keep their behaviour,
and look at each of them afterwards. Don't restyle `components/ui/*` or
unrelated pages; note those in the report instead.

## How to run it

1. Write one sentence naming the user's main task on this screen (e.g. "see
   which hives need attention today"). Judge every decision against it.
2. If the app is running, look at the page in light, dark and mobile as well as
   the code. Wrapping, misalignment and clipped content only show there.
3. Run the checks in order, since hierarchy decides what the later ones
   emphasise. If only one check was asked for, run only that one.
4. Report findings before changing anything:

   ```
   Main task: <one sentence>

   Layout     — <blocks that waste space, what the first screen should show>
   Hierarchy  — <finding> → <fix>
   Icons      — <finding> → <fix>
   Color      — <finding> → <fix>
   Spacing    — <finding> → <fix>
   Type       — <finding> → <fix>
   Glass      — <finding> → <fix>  (or "n/a")
   States     — <finding> → <fix>

   Proposed removals/moves: <element, reason>
   ```

5. If fixes were asked for, apply them, then run `pnpm typecheck` and
   `pnpm lint` from `apps/frontend`. For a screenshot or mockup without code,
   give a revised spec instead (tokens, classes, layout).
6. Say briefly what changed and flag trade-offs.

## Checks

### 1. Visual hierarchy

- Rank elements by how much they help the main task. The top-ranked content
  gets the most space and the strongest contrast.
- Every block earns its space. For each full-width section, ask what the user
  learns from it. One or two short values don't get a full-width card: put them
  in a row of facts, a side column or a one-line strip.
- Empty content shrinks: no placeholder image block, no boxed "nothing here"
  next to an input that already says so.
- The first screen answers the main task. Prefer facts with meaning ("6 days
  ago", a trend line, "3 of 12 kg") over bare values, and use data the page
  already loads.
- No card inside a card.
- Say each thing once. A date in a group heading isn't repeated on its rows; a
  row has one marker, not a coloured dot plus an icon; a pill doesn't repeat its
  section's name; the user's own name isn't printed on their own entries.
- In lists, the row's subject comes first and is the only emphasised text. Date,
  time and author are quiet and sit in fixed places, so the eye can run down a
  column. Give each row one control in a fixed spot (a "more" menu or a toggle)
  instead of buttons that appear on hover, which touch screens don't have.
- Empty space should separate groups, not pad out rows. If a list leaves half
  its width empty while rows run to three lines, move the short facts up beside
  the title and let them wrap on mobile.
- One clear headline and one primary CTA (`Button` default variant) per screen;
  other actions are `outline`, `secondary` or `ghost`.
- Move secondary content lower or behind a tap (sheet, "more" menu,
  collapsible `DashboardSection`).
- Removing, hiding or moving content changes behaviour: list it under "Proposed
  removals/moves" with the reason and do it only once approved. If the user has
  already given you a free hand with the layout, do it and list it afterwards.

### 2. Icons

- `lucide-react` only. Replace emoji used as UI with a lucide icon (or
  `components/common/bee-icon.tsx` for the bee). Emoji in user content stays.
- Size with `size-*`: `size-4` inline, `size-3.5` in pills, `size-5`/`size-6`
  standalone. Keep lucide's default stroke; no per-icon `strokeWidth`
  (chart line widths are not icons; leave them).
- Icons inherit the colour of the text beside them (`currentColor`) and align
  optically with it.
- Touch targets are at least 44 × 44 px on mobile. shadcn buttons are smaller
  (`h-9`, `size-9`), so pad the hit area at the call site, e.g. `relative
  after:absolute after:-inset-1`, without overlapping a neighbour's target.

### 3. Color

Use the tokens in `apps/frontend/src/index.css` (`:root`, `.dark`,
`@theme inline`). Reuse, don't invent:

| Token | Use for |
|---|---|
| `background`, `card`, `popover`, `muted`, `border` | surfaces and dividers |
| `foreground`, `muted-foreground` | primary and secondary text |
| `primary` | the primary CTA (near-black in light, near-white in dark), via `Button` |
| `accent` | neutral hover/selected surface. This is shadcn's grey, **not** the brand accent |
| `honey` | the brand accent: active states, highlights, icon circles, key data |
| `success` / `warning` / `info` | status only |
| `destructive` | danger |
| `score-good` / `score-fair` / `score-poor` | score levels, always with an icon or label |
| `chart-1` … `chart-8` | chart series only |
| `cream`, `forest` | public marketing pages only |

`honey`, `success`, `warning` and `info` each come in three shades:

- `honey-muted`: tinted background.
- `honey-foreground`: text and icons, on the tint or on a card.
- `honey`: fills, dots, borders and large icons. Not text: in light mode the
  base shades miss 4.5:1.

Danger text is `text-destructive-foreground`; `text-destructive` is too dark to
read in dark mode. On a solid `bg-destructive` fill, text is white.

- Swap hardcoded colours: `stone`/`gray`/`slate` → neutrals, `amber` → `honey`
  (or `warning` if it signals a status), `sky`/`blue` → `info`,
  `emerald`/`green` → `success`, `red`/`rose` → `destructive`. A palette colour
  with a `dark:` twin is a smell, since the token handles both modes.
- `honey` and `warning` currently have the same values, so a warning always
  needs an icon or label as well.
- Only add a token if nothing above fits, and add it to all three blocks. Don't
  change existing token values as part of an audit; report the problem. Don't
  run prettier on `index.css`.
- Colour in a list marks what needs attention or the one main kind of entry, not
  every category; the icon's shape already tells kinds apart. A plain value is
  plain text: a yellow pill around "Honey 8" reads as a warning.
- Mostly neutral surface, with colour on roughly 10% of the page. Tone down
  whatever competes with the content.
- No decorative gradients; scrims that keep text readable over a photo are fine.
- Text meets WCAG AA (4.5:1, or 3:1 for large text) in light **and** dark.
  Measure it with a checker, don't eyeball it.

### 4. Spacing and shape

- 8-point rhythm for layout: 8/16/24/32/48 px (`2`/`4`/`6`/`8`/`12`). `1`,
  `1.5` and `3` are allowed only inside a component (pill padding, icon-label
  gaps, dense rows). No arbitrary values such as `p-[13px]`.
- Proximity: gaps between groups are clearly larger than gaps within a group.
- One screen margin across the page. Consistent section rhythm (`space-y-8`
  between sections, same header component everywhere). No stray `mt-*` inside
  `space-y-*`.
- One radius scale: cards `rounded-xl` (via `Card`), rows/inputs `rounded-md`,
  pills `rounded-full`.

### 5. Type scale

Map every text element to one of four styles:

| Style | Classes |
|---|---|
| Title | `text-2xl font-semibold` (`font-display` only for large headlines) |
| Headline | `text-lg font-semibold` (`text-base` inside cards) |
| Body | `text-sm` |
| Caption | `text-xs text-muted-foreground` (`font-overline` for small caps labels) |

- Exceptions: `EditorialCardTitle` (the detail-page title, up to `text-4xl`),
  `Metric` values, and `text-base` on mobile inputs (stops iOS
  zooming on focus). No other one-off sizes, no `text-[10px]`.
- Build hierarchy with size and colour first, weight last. `font-semibold` for
  titles and headlines, `font-medium` for labels and controls, normal for the
  rest; avoid `font-bold`.
- Line height about 1.2 for titles, 1.5 for body.
- If two adjacent styles look nearly the same, merge them.
- Count the distinct size, weight and colour combinations inside one repeating
  row. More than three or four reads as noise.

### 6. Glass (floating layer only)

Skip unless the page already has translucent floating UI (sticky header, FAB
menu, floating toolbar) or the user asks for a glassy look.

- `backdrop-blur-*` only on the floating layer; content cards stay solid, and
  so does the primary CTA.
- Translucent token surface (`bg-background/80`) with a 1 px `border`, and no
  drop shadow on glass. Nested corners are concentric: inner radius = outer
  radius − padding.
- Text meets AA against the worst-case content scrolling behind it, and stays
  readable where `backdrop-filter` is unsupported.

### 7. States and interaction

- Skeletons shaped like the final layout instead of `Loading...`; gate on the
  right `isPending`/`isLoading` so empty states never flash.
- Every empty state has a CTA.
- `focus-visible:ring-2 focus-visible:ring-ring` on every clickable surface;
  `active:scale-[0.98]` on cards/menu items.
- No `<button>` inside `<a>`: use the stretched-link card pattern (title `Link`
  with `after:absolute after:inset-0`, interactive bits in a `relative z-10`
  layer).
- Navigation = `Link`, not `navigate()` in onClick. No `alert()`.
