#!/usr/bin/env bash
# 同步上游 (merge) 并推送当前 fork 的 main
set -euo pipefail

echo "[sync] 确认位于仓库根目录 ..."
REPO_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || true)
if [ -z "$REPO_ROOT" ]; then
  echo "未检测到 git 仓库" >&2
  exit 1
fi
cd "$REPO_ROOT"

CURRENT_BRANCH=$(git rev-parse --abbrev-ref HEAD)
if [ "$CURRENT_BRANCH" != "main" ]; then
  echo "当前分支: $CURRENT_BRANCH -> 切换 main" && git checkout main
fi

if ! git remote get-url upstream >/dev/null 2>&1; then
  echo "[sync] 添加 upstream 远程"
  git remote add upstream https://github.com/SillyTavern/SillyTavern.git
fi

echo "[sync] 获取最新 upstream/main 与 origin/main"
git fetch upstream main --quiet
(git fetch origin main --quiet || true)

echo "[sync] 合并 upstream/main -> main (使用 --no-edit)"
if ! git merge --no-edit upstream/main; then
  echo "[sync] 合并冲突, 请解决冲突后: git add . && git commit && ./scripts/sync-and-push.sh 重新执行" >&2
  exit 2
fi

echo "[sync] 准备推送到 origin/main"
if git diff --quiet origin/main..main 2>/dev/null; then
  echo "[sync] 无需推送 (origin 已最新)"
else
  git push origin main
  echo "[sync] 已推送"
fi

echo "[sync] 完成"
