#!/usr/bin/env bash
# Nightly MemPalace backup to Cloudflare R2. Runs on the server from cron, e.g.:
#   15 3 * * * cd ~/mempalace && ./backup.sh >> backup.log 2>&1
#
# Stops the mempalace container for a few seconds so ChromaDB and the knowledge
# graph are copied in a consistent state, then starts it again.
set -euo pipefail
cd "$(dirname "$0")"
set -a; source .env; set +a

STAMP=$(date -u +%Y%m%d-%H%M%S)
PROJECT=$(basename "$PWD")
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"; docker compose start mempalace >/dev/null 2>&1 || true' EXIT

docker compose stop mempalace
docker run --rm \
  -v "${PROJECT}_palace-data:/data:ro" \
  -v "${PROJECT}_palace-home:/home-mp:ro" \
  -v "$WORK:/out" \
  alpine sh -c "tar czf /out/palace-$STAMP.tgz -C / data home-mp"
docker compose start mempalace

R2_ENDPOINT="https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"
RCLONE=(docker run --rm -v "$WORK:/out"
  -e RCLONE_CONFIG_R2_TYPE=s3 -e RCLONE_CONFIG_R2_PROVIDER=Cloudflare
  -e RCLONE_CONFIG_R2_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID"
  -e RCLONE_CONFIG_R2_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY"
  -e RCLONE_CONFIG_R2_ENDPOINT="$R2_ENDPOINT"
  -e RCLONE_CONFIG_R2_NO_CHECK_BUCKET=true
  rclone/rclone:1.68.2)

"${RCLONE[@]}" copy "/out/palace-$STAMP.tgz" "r2:${R2_BUCKET}/"
"${RCLONE[@]}" delete --min-age "${BACKUP_KEEP_DAYS:-14}d" "r2:${R2_BUCKET}/"
echo "$(date -u) backup palace-$STAMP.tgz uploaded"
