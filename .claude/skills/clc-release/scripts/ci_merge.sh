#!/usr/bin/env bash
# Waits for the CI check-run "npm-test" (override with CHECK=<name>) on a PR's head commit, then (only with --merge) merges that exact commit.
# Merging needs the user's explicit permission for this PR (CLAUDE.md rule 4); without --merge it only reports.
# Usage: bash ci_merge.sh <pr-number> [--merge]
set -euo pipefail
REPO=ptm-warehouse/CLC-WH-Loading-Calculator
CHECK=${CHECK:-npm-test}
pr=${1:?pr number}; mode=${2:-}
sha=$(gh api "repos/$REPO/pulls/$pr" --jq '.head.sha')
echo "PR #$pr head $sha"
for i in $(seq 1 40); do   # up to ~20 min (CI usually takes 6-17 min)
  read -r status concl <<<"$(gh api "repos/$REPO/commits/$sha/check-runs" --jq '[.check_runs[]|select(.name=="'"$CHECK"'")][0]|"\(.status // "none") \(.conclusion // "-")"')"
  [ -n "${status:-}" ] || { echo "cannot read check-runs"; exit 1; }
  [ "$status" = "completed" ] && break
  sleep 30
done
echo "$CHECK: $status $concl"
[ "$concl" = "success" ] || { echo "not merging: CI is not green"; exit 1; }
if [ "$mode" = "--merge" ]; then
  gh api -X PUT "repos/$REPO/pulls/$pr/merge" -f merge_method=merge -f sha="$sha" --jq '.message'
else
  echo "CI green. Merge is the user's call (run again with --merge only after they say so)."
fi
