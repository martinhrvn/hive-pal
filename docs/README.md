# Documentation site

The source of [docs.hivepal.app](https://docs.hivepal.app), built with [Docusaurus](https://docusaurus.io/). Pages are in `docs/docs/`; `docs/sidebars.ts` sets their order.

```bash
pnpm install               # from the repository root
pnpm --filter docs start   # local preview with live reload
pnpm --filter docs build   # production build; fails on broken links
```

Pushing changes under `docs/` to `main` publishes the site (`.github/workflows/docs.yml`).

`docs/docs/_docker-compose.mdx` is the example setup shown on the installation, quick start and Docker setup pages. The root `README.md` has its own copy, so change both together.
