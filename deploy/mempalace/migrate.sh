#!/usr/bin/env bash
# One-off: move the palace from the local Docker container to the Hetzner server.
# Run from the repo root on the Mac:
#   deploy/mempalace/migrate.sh root@<server-ip>
#
# What it does:
#   1. Copies the app code + compose files to ~/mempalace on the server.
#   2. Stops the LOCAL mempalace container (so the copy is consistent).
#   3. Packs the drawers (volume) + knowledge graph (/root/.mempalace in the container).
#   4. Starts the local container again — it keeps working until you switch clients over.
#   5. Unpacks both into the server's volumes and starts the stack.
# The server's .env must already exist (copy .env.example, fill in).
set -euo pipefail

SERVER=${1:?usage: migrate.sh user@server-ip}
LOCAL_CONTAINER=pixel-agents-mempalace-1
LOCAL_VOLUME=pixel-agents_mempalace-data
REPO_ROOT=$(git rev-parse --show-toplevel)
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"; docker start "$LOCAL_CONTAINER" >/dev/null 2>&1 || true' EXIT

echo "==> Checking server has ~/mempalace/.env"
ssh "$SERVER" 'test -f ~/mempalace/.env' || { echo "Create ~/mempalace/.env on the server first"; exit 1; }

echo "==> Syncing app + compose files"
rsync -a --delete "$REPO_ROOT/vendor/mempalace-sse/" "$SERVER:mempalace/app/"
rsync -a "$REPO_ROOT/deploy/mempalace/docker-compose.yml" "$REPO_ROOT/deploy/mempalace/backup.sh" "$SERVER:mempalace/"

echo "==> Stopping local container and packing data"
docker stop "$LOCAL_CONTAINER" >/dev/null
docker cp "$LOCAL_CONTAINER:/root/.mempalace" "$WORK/home-mp"
# Skip old .corrupt-* / .drift-* repair leftovers; they are not used at runtime.
docker run --rm -v "$LOCAL_VOLUME:/data:ro" -v "$WORK:/out" alpine \
  tar czf /out/data.tgz -C / --exclude='*.corrupt-*' --exclude='*.drift-*' data/palace
tar czf "$WORK/home-mp.tgz" -C "$WORK" home-mp
docker start "$LOCAL_CONTAINER" >/dev/null
echo "    local container running again"

echo "==> Uploading ($(du -sh "$WORK/data.tgz" | cut -f1) drawers, $(du -sh "$WORK/home-mp.tgz" | cut -f1) knowledge graph)"
scp -q "$WORK/data.tgz" "$WORK/home-mp.tgz" "$SERVER:mempalace/"

echo "==> Restoring on server and starting"
ssh "$SERVER" bash -s <<'REMOTE'
set -euo pipefail
cd ~/mempalace
docker compose down >/dev/null 2>&1 || true
docker compose create mempalace >/dev/null   # creates the named volumes
P=$(basename "$PWD")
docker run --rm -v "${P}_palace-data:/data" -v "$PWD:/in:ro" alpine sh -c 'rm -rf /data/palace && tar xzf /in/data.tgz -C /'
docker run --rm -v "${P}_palace-home:/home-mp" -v "$PWD:/in:ro" alpine sh -c 'rm -rf /home-mp/* && tar xzf /in/home-mp.tgz -C / '
rm -f data.tgz home-mp.tgz
chmod +x backup.sh
docker compose up -d --build
REMOTE

echo "==> Done. Check: curl https://mempalace.salesfactory.dev/healthz"
