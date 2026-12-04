#!/usr/bin/env bash
set -euo pipefail

# ============================================================
# CRM Frontend — clear the application log on the DEPLOY SERVER
#
# The application writes to stdout/stderr and docker-compose.yml
# sets no `logging:` limits — the default json-file driver keeps
# the whole history in one file that grows without bound:
#   /var/lib/docker/containers/<id>/<id>-json.log
# (`docker logs` reads exactly this file).
#
# The log file is held open by the running container, so it is
# TRUNCATED (`truncate -s 0`), never removed: truncation frees
# the space immediately and keeps the open file descriptor valid,
# while `rm` would keep the data on disk until the container is
# recreated and make `docker logs` fail in the meantime.
#
# Usage:
#   scripts/docker-logs-clear.sh   # no parameters, no prompts:
#                                  # resolves the log path, prints
#                                  # the size before/after, truncates
# ============================================================

# ---------------------------------------------------------------
# CONSTANTS — deploy server (same as the deploy scripts)
# ---------------------------------------------------------------
REMOTE_USER="crm_admin"
REMOTE_HOST="94.198.217.127"
REMOTE_PORT="22"
CONTAINER_NAME="crm-frontend"

# ---------------------------------------------------------------
# COLORS for output
# ---------------------------------------------------------------
RED='\033[0;31m'
GREEN='\033[0;32m'
CYAN='\033[0;36m'
NC='\033[0m'

info() { echo -e "${CYAN}[INFO]${NC}  $*"; }
ok()   { echo -e "${GREEN}[OK]${NC}    $*"; }
fail() { echo -e "${RED}[FAIL]${NC}  $*"; exit 1; }

# ---------------------------------------------------------------
# MAIN
# ---------------------------------------------------------------
main() {
  echo ""
  echo -e "${CYAN}============================================${NC}"
  echo -e "${CYAN}  CRM Frontend — Clear Application Log${NC}"
  echo -e "${CYAN}  server: $REMOTE_USER@$REMOTE_HOST:$REMOTE_PORT${NC}"
  echo -e "${CYAN}  container: $CONTAINER_NAME${NC}"
  echo -e "${CYAN}============================================${NC}"
  echo ""

  command -v ssh >/dev/null 2>&1 || fail "ssh is not available."

  # Fail fast with a clear message when the server is unreachable
  # (missing ssh key / network) instead of ssh's raw error.
  info "Checking ssh connection..."
  if ! ssh -o BatchMode=yes -o ConnectTimeout=10 -o StrictHostKeyChecking=accept-new \
       -p "$REMOTE_PORT" "$REMOTE_USER@$REMOTE_HOST" "true" 2>/dev/null; then
    fail "Cannot connect to $REMOTE_USER@$REMOTE_HOST:$REMOTE_PORT via ssh key.\n" \
         "  The deploy uses the same channel (scripts/deploy-remote.sh) — make sure\n" \
         "  your public key is added to the server's ~/.ssh/authorized_keys."
  fi
  ok "ssh connection OK."

  # Every remote command runs via sudo, like in docker-logs.sh and
  # docker-cleanup-remote.sh. The command strings are built from
  # constants and docker's own output only (no user input) — safe
  # to interpolate.
  run_ssh() {
    ssh -p "$REMOTE_PORT" "$REMOTE_USER@$REMOTE_HOST" "$1"
  }

  # Where the json-file log of the container actually lives.
  info "Resolving the log file of '$CONTAINER_NAME'..."
  log_path="$(run_ssh "sudo docker inspect --format '{{.LogPath}}' $CONTAINER_NAME" 2>/dev/null)" \
    || fail "Cannot read the log path of '$CONTAINER_NAME' — is the container running on $REMOTE_HOST?"
  [[ -n "$log_path" ]] || fail "docker inspect returned an empty log path for '$CONTAINER_NAME'."
  ok "Log file: $log_path"

  size_before="$(run_ssh "sudo du -h '$log_path' | cut -f1")" \
    || fail "Cannot read the size of '$log_path'."
  info "Log size (before): $size_before"

  info "Truncating the log file..."
  run_ssh "sudo truncate -s 0 '$log_path'" \
    || fail "truncate failed on $REMOTE_HOST — check that sudo allows it there."

  size_after="$(run_ssh "sudo du -h '$log_path' | cut -f1")" \
    || fail "Cannot read the size of '$log_path' after truncation."
  ok "Log size (after): $size_after"
  ok "Application log cleared. docker logs now starts from fresh entries."
}

main "$@"
