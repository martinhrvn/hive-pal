---
name: ui-polish-pass
description:
  Polish + React-hygiene pass over one Hive Pal frontend page and its component
  tree. Audits with design-audit, composition-patterns and
  react-best-practices, then applies layout fixes, theme tokens, shared
  primitives, perf/bug fixes, composition cleanups and i18n. Use when
  asked to "polish", "clean up", "tidy" or "go down the tree" of a page such as
  the dashboard, hive detail, inspections or apiary pages.
---

# UI polish pass (Hive Pal frontend)

Repeatable version of the dashboard pass (commit `28ba0e2b`). Goal: the page
looks consistent and finished, and its component tree is fast and idiomatic.
Layout changes are welcome where the audit shows wasted space or weak
hierarchy; a new visual style or a rewrite is not the goal.

## 0. Scope first

1. Identify the page entry (`apps/frontend/src/pages/...`) and walk every
   component it renders, down to leaves. Skip `components/ui/*` (shadcn
   registry files — don't customize them).
2. Read the companion skills: [`design-audit`](../design-audit/SKILL.md) for
   tokens and visual rules, `/composition-patterns` and
   `/react-best-practices` for code.
3. Run the audit (an Explore/Plan agent per subtree works well) and group
   findings into: visual (the `design-audit` report), shared primitives, perf +
   real bugs, composition, timeline-like big components, i18n.
4. Ask the user which groups are in scope (AskUserQuestion, multiSelect), then
   write a plan and get it approved before editing.

## 1. Visual design

Follow [`design-audit`](../design-audit/SKILL.md): hierarchy, icons, color
tokens, spacing, type scale, glass and interaction states. It is the single
source for those rules; don't restate them here. Get approval before removing
or moving content.

## 2. Shared primitives — use these before writing new markup

- `components/common/status-pill.tsx` — `StatusPill` (`tone`: neutral/success/
  warning/danger/info, `size`, `asChild` for button/Link with hover+press).
- `components/common/metric.tsx` — `Metric` (label/value/unit, `tone`,
  `size: md|lg`, `icon`, `adornment`).
- `utils/status-colors.ts` — single hive-status map: `getStatusTone`,
  `STATUS_DOT_CLASS`, `STATUS_TEXT_CLASS`, `hiveStatusLabelKey`.
- `components/dashboard/dashboard-section.tsx` — `DashboardSection`
  (collapsible `h2` section with `action` slot, persisted by `storageKey`).
- `components/dashboard/empty-state.tsx` — `EmptyState` (icon/title/description
  + CTA children) and `IconBadge` (honey/info, sm/md/lg).
- `components/dashboard/dashboard-skeleton.tsx` — pattern for layout-shaped
  skeletons.
- `components/sidebar` — `MenuItemLink` for navigation (real links),
  `MenuItemButton` for actions.
- `components/common/delete-confirm-dialog.tsx` — one dialog + a `pending` union state instead
  of N copies.
- `hooks/use-local-storage-boolean.ts` — key-change safe, try/catch storage.

If the same markup appears 2+ times, extract it next to these (cva for
variants, `asChild` via `radix-ui` Slot, keep variants object un-exported to
satisfy react-refresh lint).

## 3. Perf + real bugs (react-best-practices)

Look specifically for:

- **N+1 queries**: per-item `useHive`/`useX(id)` in list cards — check whether
  the list endpoint already returns the field (backend `*.service.ts`).
- Zustand: selector reads (`useStore(s => s.x)`), never whole-store destructure.
- `useMemo` whose input is recreated each render (filter outside memo) → move
  the work inside.
- Derived state in effects → compute during render, `key` reset, or lazy
  `useState` init. Prop→state sync effects in dialogs → `key={item?.id}`.
- Repeated lookups → `Map`; repeated date parsing in sort comparators →
  decorate once, then sort (TS lib is ES2022: `[...arr].sort`, no `toSorted`).
- `Intl.*Format` created per render/item → memoize per `i18n.language`.
- UTC `toISOString()` for "today" → `format(new Date(), 'yyyy-MM-dd')`.
- Effects duplicated across every caller of a hook → move into one
  sync component mounted once (see `useApiarySelectionSync`).
- Barrel imports of heavy modules → import the file directly.
- Mutations: optimistic `onMutate` + rollback for toggles; pending guard and
  error toast on submit; forms use `<form onSubmit>` typed
  `React.SubmitEvent<HTMLFormElement>`.

## 4. Composition (composition-patterns)

- Boolean props that every caller sets the same way → delete them.
- 10+ callback props → one `handlers` object or a context read with `use()`.
- `renderX` props / `headerSlot` → `children`.
- Components defined inside components / giant render functions → module-level
  components, `memo` for list rows.
- Mode booleans → explicit variant components (`MenuItemLink` vs
  `MenuItemButton`).

## 5. i18n

- Every user-visible string, `aria-label` and `alt` goes through `t`.
- Edit **only** `public/locales/en` and `public/locales/sk` (others are
  Weblate). Slovak plurals need `_one`/`_few`/`_many`/`_other`; English
  `_one`/`_other`.
- Relative dates via `Intl.RelativeTimeFormat`, not hand-built strings.
- Preserve each JSON file's trailing newline; prefer colons over em-dashes in
  copy.
- Leave the public/SEO `<title>` strings alone.

## 6. Verify (from `apps/frontend`)

```bash
pnpm typecheck            # never `npx tsc`
pnpm lint                 # or eslint on changed files
env -u LD_LIBRARY_PATH devenv shell -- sh -c 'cd apps/frontend && pnpm test:ct'
```

- Grep `packages/page-objects` and `apps/e2e` for selectors/text you changed
  (button labels, menu items) and keep them matching.
- Format changed TS/TSX with prettier via `xargs` (zsh doesn't word-split
  `$FILES`); never prettier `index.css`.
- If the dev stack is running, check light + dark, desktop + mobile, empty
  states, and the network tab for per-item requests.

## 7. Report

Summarise grouped by: bugs fixed, look & feel, composition, behaviour changes
the user will notice, i18n, and what was deliberately left (with the reason).
Don't commit or push unless asked.
