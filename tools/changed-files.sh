#!/usr/bin/env bash
# Lists files changed since the last deployed commit (git tag "deployed"), for pushing via the GitHub connector.
cd "$(dirname "$0")/.."
if git rev-parse -q --verify refs/tags/deployed >/dev/null; then
  echo "# added/modified:"; git diff --name-only --diff-filter=AM deployed HEAD
  echo "# deleted:"; git diff --name-only --diff-filter=D deployed HEAD
else
  echo "# first deploy: push everything tracked"; git ls-files
fi
