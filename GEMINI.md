# GEMINI Memory

## Current State
- This is a GitHub profile repository (`juninmd/juninmd`).
- `README.md` has dynamic sections (repository count, plus optional top-repo and language sections) rewritten between `<!--NAME:START/END-->` markers by `scripts/update-readme.mjs`; `assets/banner-light.svg`, `assets/banner-dark.svg` and `devcard.svg` are static visual assets. `scripts/update-readme.mjs` never includes `tokenix` in highlighted repo sections.
- Active workflows in `.github/workflows/`:
  - `validate.yml`: reusable validation from `juninmd/base-actions` on pull requests and pushes to `main`/`master`.
  - `update-readme.yml`: weekly schedule (`0 6 * * 1`) plus `workflow_dispatch`; runs tests, refreshes the README and commits with `[skip ci]`.
  - `release-drafter.yml`: updates release drafts on pushes and pull requests.
  - `sast.yml` and `security.yml`: reusable SAST and security scans from `juninmd/base-actions`.
- Node.js scripts use the built-in `node --test` runner; package manager is npm (`package-lock.json`).
- `devDependencies` exist only for semantic-release tooling; no workflow in this repository runs semantic-release.

## Learnings
- Older `main.yml`, `metrics.yml`, `snake.yml`, `release.yml` and `ci.yml` workflows were removed; do not reference them.
- Keep generated README sections intact; `update-readme.yml` commits changes to the default branch on its own.
- Keep YAML files valid UTF-8; encoding corruption breaks workflow/config parsers.
- The README updater relies only on Node built-ins and GitHub's REST API; tests cover the pure rendering functions without network access.

## Roadmap Adjustments
- Focus on maintaining workflow stability and least-privilege permissions.
- Keep the `README.md` visually consistent and functional.
- Run `npm test` and YAML validation before merging changes to scripts or workflows.
