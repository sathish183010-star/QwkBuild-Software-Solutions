#!/usr/bin/env bash
set -Eeuo pipefail

deploy_id="${1:-}"
site_host="${2:-}"
if [[ ! "$deploy_id" =~ ^[0-9a-f]{40}-[0-9]+-[0-9]+$ ]]; then
  echo "Invalid deployment identifier." >&2
  exit 2
fi
if [[ ! "$site_host" =~ ^[A-Za-z0-9.-]+$ ]]; then
  echo "Invalid site host." >&2
  exit 2
fi

stage="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
expected_stage="${RUNNER_TEMP:-}/qwkbuild-release-${deploy_id}"
if [[ -z "${RUNNER_TEMP:-}" || "$stage" != "$expected_stage" ]]; then
  echo "Deployment artifact is not in the expected runner temporary directory." >&2
  exit 2
fi

backup="/tmp/qwkbuild-deploy-backup-${deploy_id}"
api_dir="/opt/qwkbuild/api"
web_dir="/var/www/qwkbuild"
service_file="/etc/systemd/system/qwkbuild-api.service"
nginx_file="/etc/nginx/conf.d/qwkbuild.conf"

for required in \
  "$stage/api/QwkBuild.Api" \
  "$stage/site/index.html" \
  "$stage/qwkbuild-api.service" \
  "$stage/nginx-qwkbuild.conf"; do
  if [[ ! -f "$required" ]]; then
    echo "Missing deployment input: $required" >&2
    exit 1
  fi
done
if [[ ! -x "$stage/api/QwkBuild.Api" ]]; then
  echo "The published API executable lost its executable permission." >&2
  exit 1
fi

if [[ ! -d "$api_dir" || ! -d "$web_dir" || ! -f "$service_file" || ! -f "$nginx_file" ]]; then
  echo "Expected existing QwkBuild deployment paths were not found." >&2
  exit 1
fi

sudo -n true
sudo install -d -o root -g root -m 0700 "$backup"
sudo rsync -a --delete "$api_dir/" "$backup/api/"
sudo rsync -a --delete "$web_dir/" "$backup/site/"
sudo cp -a "$service_file" "$backup/qwkbuild-api.service"
sudo cp -a "$nginx_file" "$backup/nginx-qwkbuild.conf"

rollback() {
  local status=$?
  trap - ERR
  echo "Deployment failed; restoring the previous files and service configuration." >&2
  sudo systemctl stop qwkbuild-api
  sudo rsync -a --delete "$backup/api/" "$api_dir/"
  sudo rsync -a --delete "$backup/site/" "$web_dir/"
  sudo cp -a "$backup/qwkbuild-api.service" "$service_file"
  sudo cp -a "$backup/nginx-qwkbuild.conf" "$nginx_file"
  sudo chown -R qwkbuild:qwkbuild "$api_dir"
  sudo chown -R nginx:nginx "$web_dir"
  sudo restorecon -RF "$api_dir" "$web_dir"
  sudo restorecon -F "$service_file" "$nginx_file"
  sudo systemctl daemon-reload
  sudo nginx -t
  sudo systemctl start qwkbuild-api
  sudo systemctl reload nginx
  echo "Rollback completed." >&2
  exit "$status"
}
trap rollback ERR

sudo systemctl stop qwkbuild-api
sudo rsync -a --delete "$stage/api/" "$api_dir/"
sudo rsync -a --delete "$stage/site/" "$web_dir/"
sudo install -m 0644 "$stage/qwkbuild-api.service" "$service_file"
sudo install -m 0644 "$stage/nginx-qwkbuild.conf" "$nginx_file"
sudo chown -R qwkbuild:qwkbuild "$api_dir"
sudo chown -R nginx:nginx "$web_dir"
sudo restorecon -RF "$api_dir" "$web_dir"
sudo restorecon -F "$service_file" "$nginx_file"
sudo systemctl daemon-reload
sudo nginx -t
sudo systemctl start qwkbuild-api
sudo systemctl reload nginx
curl -fsS --max-time 15 http://127.0.0.1:5080/health > /dev/null
curl -fsS --max-time 15 -H "Host: ${site_host}" http://127.0.0.1/health > /dev/null
curl -fsS --max-time 15 -H "Host: ${site_host}" http://127.0.0.1/ > /dev/null

trap - ERR
sudo rm -rf "$backup"
rm -rf "$stage"
echo "DEPLOY_SUCCESS=${deploy_id}"
