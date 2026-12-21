---
name: clc-release
description: >-
  Ships one CLC app change as a new version: branch from the latest main, bump the version in
  package.json / sw.js / README.md with the new test registered, run npm test, open a NEW PR into main,
  wait for CI, and merge only with the user's permission. Use for every change to index.html,
  supabase.js, sw.js or any other app file. Don't use for docs-only or .claude/ changes (no version
  bump: branch + PR only, steps 1, 4, 5).
---

# CLC release (one change = one version = one PR)

> [!CAUTION]
> - Never commit to `main`; never base a branch on another PR's branch (PR #54 went wrong that way).
> - Never merge without the user's permission for this PR (CLAUDE.md rule 4). `ci_merge.sh` only
>   merges with `--merge`, and only the commit CI tested.
> - Layout-logic changes also need `clc-layout-measure` to pass before the PR.

## Steps

1. **Branch from the latest main**
   ```bash
   git fetch -q origin && git checkout -q -b <feat|fix>/v<X.Y>-<topic> origin/main
   ```
2. **Change + test.** Write `tests/<topic><XYZ>.test.js` (jsdom, same style as the existing tests) before bumping.
3. **Bump** (next version after `package.json`; the test file must exist):
   ```bash
   node .claude/skills/clc-release/scripts/bump.js <X.Y.Z> tests/<file>.test.js "<หัวข้อภาษาไทย>"
   ```
   Then replace the README `TODO` line with what changed, before/after numbers, migration name.
   If the calculation changed, also raise `CLC_CALC_VERSION` in supabase.js (it must stay ≤ the app version).
4. **Test**: `npm test` must pass (≈ 70 files; `palletpattern` speed test can be run alone).
   Commit with the attribution lines the session gives (CLAUDE.md rule 7).
5. **PR**: write the body to a file (what / why / numbers / migration / test list, then the attribution
   footer), then `bash .claude/skills/clc-release/scripts/pr.sh "v<X.Y.Z>: <title>" /tmp/pr.md`.
6. **CI**: `bash .claude/skills/clc-release/scripts/ci_merge.sh <PR#>` waits for the `npm-test`
   check (6-17 min). Add `--merge` only when the user has allowed merging this PR.
7. **Tell the user** (Thai): what changed, numbers, limits; after merge remind them to press
   **Ctrl+Shift+R** then **"↻ Recalculate from Master"**.
