#!/usr/bin/env bash
# Pushes the current branch and opens a NEW PR into main (CLAUDE.md rule 3). `gh pr create` fails in this setup,
# so the REST API is used. Prints the PR URL.
# Usage: bash pr.sh "<title>" <body-file.md>
set -euo pipefail
REPO=ptm-warehouse/CLC-WH-Loading-Calculator
title=${1:?title}; body=${2:?body file}
branch=$(git rev-parse --abbrev-ref HEAD)
[ "$branch" = "main" ] && { echo "refusing: on main, create a branch first"; exit 1; }
git fetch -q origin main
base=$(git merge-base HEAD origin/main); main=$(git rev-parse origin/main)
[ "$base" = "$main" ] || echo "WARNING: branch is not based on the latest origin/main (rebase before review)"
git push -q -u origin "$branch"
gh api "repos/$REPO/pulls" -f title="$title" -f head="$branch" -f base=main -F body=@"$body" --jq '.html_url'
