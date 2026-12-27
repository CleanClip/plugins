#!/bin/sh
# 把 dist/ 整个写到 dist 分支。不切换当前分支，也不动工作区
set -eu
export GIT_INDEX_FILE="$(mktemp -d)/index"
git --work-tree=dist add --all --force .
commit=$(git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit-tree "$(git write-tree)" -m "Publish $(git rev-parse --short HEAD)")
git push --quiet --force origin "$commit:refs/heads/dist"
