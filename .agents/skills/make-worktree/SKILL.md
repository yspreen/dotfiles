---
name: make-worktree
description: Only use when the user says 'make worktree'
---

I'm asking you to make a branch: from a clean `dev` at the same commit as this checkout, run `git worktree add --user-asked-for-it --no-checkout -b <task> ~/.cache/manten-<task> dev`. Then fill it with APFS clones, never real copies: `git ls-files -z | xargs -0 -n1 dirname | sort -u | (cd ~/.cache/manten-<task> && xargs mkdir -p)` and `git ls-files -z | xargs -0 -P8 -n300 sh -c 'for f; do cp -cRP "$f" ~/.cache/manten-<task>/"$f"; done' _`, plus `cp -cR expo/node_modules` and `cp -c` of the three `.env*.local` files. Run `git reset -q` there. Do all reading, editing and committing only in that tree, never `npm ci` there, and `git worktree remove` it when done.
