#!/usr/bin/env bash
set -e
if ! git remote get-url upstream >/dev/null 2>&1; then
  git remote add upstream https://github.com/SillyTavern/SillyTavern.git
fi
git fetch upstream
git checkout main
git rebase upstream/main
echo "[ok] 已 rebase 到最新 upstream/main，请检查冲突后 git push origin main"
