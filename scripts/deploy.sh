#!/usr/bin/env bash
set -euo pipefail

mode=${1:---dry-run}
if [ "$#" -gt 1 ] || { [ "$mode" != --dry-run ] && [ "$mode" != --apply ]; }; then
  echo 'Uso: scripts/deploy.sh [--dry-run|--apply]' >&2
  exit 2
fi

git rev-parse --show-toplevel >/dev/null
status=$(git status --porcelain --untracked-files=normal)
if [ -n "$status" ]; then
  echo 'El árbol tiene cambios sin commit.' >&2
  exit 1
fi
[ "$mode" != --apply ] || git fetch origin main
main=$(git rev-parse --verify refs/heads/main)
origin=$(git rev-parse --verify refs/remotes/origin/main)
if [ "$main" != "$origin" ]; then
  echo 'main local no coincide con origin/main.' >&2
  exit 1
fi

remote='set -eu
cd /opt/libreta-y-chicharra
mkdir .deploy.lock
printf "%s" "$DEPLOY_TOKEN" > .deploy.lock/owner
stage=
cleanup() {
  if [ -n "$stage" ] && [ -d "$stage/previous" ] && [ ! -e app/chicharra ]; then
    mv "$stage/previous" app/chicharra || return 1
  fi
  [ -z "$stage" ] || rm -rf "$stage"
}
trap cleanup EXIT
stage=$(mktemp -d "$PWD/.deploy.XXXXXX")
[ -d app/chicharra ]
tar -x -C "$stage"
[ -d "$stage/chicharra" ]
mv app/chicharra "$stage/previous"
mv "$stage/chicharra" app/chicharra'
printf '%s\n' 'git fetch origin main (solo --apply)' \
  "git archive -o <archivo temporal> $origin chicharra" \
  'ssh somas-vps (preparar y activar versión desde el archivo temporal)' \
  'ssh somas-vps /opt/libreta-y-chicharra/sync-env.sh' \
  'curl -fsS https://chicharra.169.58.159.184.sslip.io/health'
[ "$mode" = --apply ] || exit 0

archive=$(mktemp "${TMPDIR:-/tmp}/chicharra-deploy.XXXXXX")
token=${archive##*/}
release='
# release-lock
cd /opt/libreta-y-chicharra
if [ -f .deploy.lock/owner ] && [ "$(cat .deploy.lock/owner)" = "$DEPLOY_TOKEN" ]; then
  [ -d app/chicharra ] || exit 1
  rm .deploy.lock/owner
  rmdir .deploy.lock
fi'
cleanup_local() {
  result=$?
  trap - EXIT
  ssh somas-vps "DEPLOY_TOKEN=$token; $release" || result=1
  rm -f "$archive"
  exit "$result"
}
trap cleanup_local EXIT
git archive -o "$archive" "$origin" chicharra
ssh somas-vps "DEPLOY_TOKEN=$token; $remote" < "$archive"
ssh somas-vps /opt/libreta-y-chicharra/sync-env.sh
curl -fsS --max-time 15 https://chicharra.169.58.159.184.sslip.io/health | python3 -c 'import json, sys; sys.exit(0 if json.load(sys.stdin).get("ok") is True else 1)'
