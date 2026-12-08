#!/bin/sh
set -eu
DOMAIN=${1:?Usage: run-domain.sh western|tcm}
case "$DOMAIN" in western) PORT=8001;; tcm) PORT=8002;; *) exit 2;; esac
REPO_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$REPO_ROOT"
# Separate env files are operator-controlled shell configuration.
if [ -f "$REPO_ROOT/deploy/$DOMAIN.env" ]; then
    set -a
    . "$REPO_ROOT/deploy/$DOMAIN.env"
    set +a
fi
export CDSS_RUNTIME_ROOT=${CDSS_RUNTIME_ROOT:-"$REPO_ROOT/var/$DOMAIN"}
export CDSS_FRONTEND_ROOT=${CDSS_FRONTEND_ROOT:-"$REPO_ROOT/var/$DOMAIN-web"}
exec python3 -m uvicorn "src.apps.$DOMAIN:app" --host "${CDSS_HOST:-127.0.0.1}" --port "${CDSS_PORT:-$PORT}"
