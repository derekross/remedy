#!/usr/bin/env bash
# Set up the Remedy checker on nostr01, AFTER setup-site.sh has created <domain>.
# Run as root:  sudo DRY_RUN=1 bash setup-checker.sh <domain>   (prints, changes nothing)
#               sudo bash setup-checker.sh <domain> 2>&1 | tee /tmp/setup-remedy-checker.log
# Idempotent. Rolls back the nginx change if nginx -t or the reload fails.
set -euo pipefail

DOMAIN="${1:?usage: setup-checker.sh <domain>}"
DRY_RUN="${DRY_RUN:-0}"
HERE="$(cd "$(dirname "$0")" && pwd)"
NODE_MAJOR=24
VHOST="/etc/nginx/sites-available/$DOMAIN"
SNIP="/etc/nginx/snippets/remedy-api.conf"
APP_DIR=/opt/remedy-checker
ENV_DIR=/etc/remedy-checker

say() { printf '%s\n' "$*"; }
run() { if [ "$DRY_RUN" = 1 ]; then say "  [dry-run] $*"; else "$@"; fi; }

[ "$(id -u)" = 0 ] || { say "Run with sudo."; exit 1; }
[ -f "$VHOST" ] || { say "No vhost $VHOST. Run setup-site.sh $DOMAIN first."; exit 1; }
grep -q "listen 443" "$VHOST" || { say "$VHOST has no 443 server block yet."; exit 1; }

say "=== Latest Node.js $NODE_MAJOR in /opt/node (checksum-verified) ==="
# Re-run this script to pick up a Node security release: deploys never touch /opt/node.
base="https://nodejs.org/dist/latest-v$NODE_MAJOR.x"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
curl -fsSL "$base/SHASUMS256.txt" -o "$tmp/SHASUMS256.txt"
file="$(grep -oE "node-v[0-9.]+-linux-x64\.tar\.xz" "$tmp/SHASUMS256.txt" | head -1)"
latest="${file#node-}"; latest="${latest%-linux-x64.tar.xz}"
current="$(/opt/node/bin/node --version 2>/dev/null || true)"
if [ "$current" = "$latest" ]; then
  say "  $current already installed, and it is the latest"
elif [ "$DRY_RUN" = 1 ]; then
  say "  [dry-run] would replace ${current:-nothing} with $latest and restart the checker if it is running"
else
  curl -fsSL "$base/$file" -o "$tmp/$file"
  (cd "$tmp" && grep " $file\$" SHASUMS256.txt | sha256sum -c -)
  # Root-owned, so no other account can replace the binary the checker runs.
  rm -rf /opt/node.new && install -d -o root -g root -m 0755 /opt/node.new
  tar -xJf "$tmp/$file" -C /opt/node.new --strip-components=1 --no-same-owner
  /opt/node.new/bin/node --version >/dev/null   # it must run here before it goes live
  rm -rf /opt/node.old; if [ -d /opt/node ]; then mv /opt/node /opt/node.old; fi
  mv /opt/node.new /opt/node
  say "  installed $(/opt/node/bin/node --version) (was ${current:-not installed})"
  # A running checker keeps the old Node in memory until it restarts.
  if systemctl is-active --quiet remedy-checker.service; then
    healthy() { curl -fsS -o /dev/null --retry 15 --retry-delay 1 --retry-all-errors --max-time 5 http://127.0.0.1:8787/health; }
    if systemctl restart remedy-checker.service && healthy; then
      say "  checker restarted and healthy on $latest"
    else
      say "  checker is NOT healthy on $latest"
      if [ -d /opt/node.old ]; then
        say "  ROLLING BACK to $current"
        rm -rf /opt/node && mv /opt/node.old /opt/node
        systemctl restart remedy-checker.service && healthy && say "  checker healthy again on $current" || say "  still unhealthy: journalctl -u remedy-checker -n 50"
      fi
      exit 1
    fi
  fi
fi

say "=== Service user and folders ==="
id remedy-checker >/dev/null 2>&1 || run useradd --system --no-create-home --shell /usr/sbin/nologin remedy-checker
# GitHub Actions (user deploy, group deployers) writes server.mjs here; the service only reads it.
run install -d -o root -g deployers -m 2775 "$APP_DIR"
run install -d -o root -g remedy-checker -m 0750 "$ENV_DIR"
if [ -f "$ENV_DIR/checker.env" ]; then
  say "  $ENV_DIR/checker.env exists, left as is"
elif [ "$DRY_RUN" != 1 ]; then
  sed "s/DOMAIN/$DOMAIN/g" "$HERE/checker.env.example" > "$ENV_DIR/checker.env"
  chown root:remedy-checker "$ENV_DIR/checker.env"; chmod 0640 "$ENV_DIR/checker.env"
  say "  wrote $ENV_DIR/checker.env: fill in CHECKER_AI_BASE_URL, CHECKER_AI_MODEL, CHECKER_AI_KEY"
fi

say "=== systemd units ==="
for u in remedy-checker.service remedy-checker-restart.service remedy-checker-restart.path; do
  run install -o root -g root -m 0644 "$HERE/$u" "/etc/systemd/system/$u"
done
run systemctl daemon-reload
run systemctl enable remedy-checker.service remedy-checker-restart.path
run systemctl start remedy-checker-restart.path

say "=== nginx: /api -> 127.0.0.1:8787 ==="
if grep -q "remedy-api.conf" "$VHOST"; then
  say "  already included in $VHOST"
elif [ "$DRY_RUN" = 1 ]; then
  say "  [dry-run] would install $SNIP and add 'include $SNIP;' before the first location in the 443 block of $VHOST:"
  sed 's/^/    /' "$HERE/remedy-api.conf"
else
  stamp="$(date +%Y%m%d-%H%M%S)"
  cp -a "$VHOST" "$VHOST.bak-$stamp"
  install -o root -g root -m 0644 "$HERE/remedy-api.conf" "$SNIP"
  # Insert before the first 'location' that follows 'listen 443' (the HTTPS server block).
  awk -v inc="    include $SNIP;" '
    /listen 443/ { in443 = 1 }
    in443 && !done && /^[[:space:]]*location[[:space:]]/ { print inc; print ""; done = 1 }
    { print }
  ' "$VHOST.bak-$stamp" > "$VHOST"
  rollback() { say "  ROLLING BACK nginx change"; cp -a "$VHOST.bak-$stamp" "$VHOST"; rm -f "$SNIP"; nginx -t && systemctl reload nginx; exit 1; }
  grep -q "include $SNIP;" "$VHOST" || { say "  could not find a location in the 443 block"; rollback; }
  nginx -t || rollback
  mark="$(wc -l < /var/log/nginx/error.log)"
  systemctl reload nginx; sleep 2
  if tail -n "+$((mark+1))" /var/log/nginx/error.log | grep -qi emerg; then say "  reload DID NOT APPLY"; rollback; fi
  say "  nginx reloaded (backup: $VHOST.bak-$stamp)"
fi

say "=== nginx: allow the camera and location on this site only ==="
# nostr01's shared headers set camera=() and geolocation=(), which block "Use live camera"
# and "Use my approximate area". This site gets its own copy with both set to (self);
# every other site keeps the shared one.
SHARED_HDR=/etc/nginx/snippets/security-headers.conf
SITE_HDR=/etc/nginx/snippets/security-headers-remedy.conf
HDR_SED='s/camera=()/camera=(self)/; s/geolocation=()/geolocation=(self)/'
if grep -q "security-headers-remedy.conf" "$VHOST"; then
  say "  already using $SITE_HDR (run fix-geolocation.sh if it still has geolocation=())"
elif [ "$DRY_RUN" = 1 ]; then
  say "  [dry-run] would write $SITE_HDR (shared headers with camera=(self), geolocation=(self)) and point $VHOST at it:"
  sed "$HDR_SED" "$SHARED_HDR" | grep -i permissions-policy | sed 's/^/    /'
else
  stamp="$(date +%Y%m%d-%H%M%S)"
  cp -a "$VHOST" "$VHOST.bak-cam-$stamp"
  sed "$HDR_SED" "$SHARED_HDR" > "$SITE_HDR"
  camrollback() { say "  ROLLING BACK camera header change"; cp -a "$VHOST.bak-cam-$stamp" "$VHOST"; rm -f "$SITE_HDR"; nginx -t && systemctl reload nginx; exit 1; }
  grep -q 'camera=(self)' "$SITE_HDR" || { say "  shared headers have no camera=() to change"; camrollback; }
  sed -i "s#include $SHARED_HDR;#include $SITE_HDR;#g" "$VHOST"
  nginx -t || camrollback
  mark="$(wc -l < /var/log/nginx/error.log)"
  systemctl reload nginx; sleep 2
  if tail -n "+$((mark+1))" /var/log/nginx/error.log | grep -qi emerg; then say "  reload DID NOT APPLY"; camrollback; fi
  say "  camera and location allowed for $DOMAIN (backup: $VHOST.bak-cam-$stamp)"
fi

say ""
say "Next:"
say "  1. sudoedit $ENV_DIR/checker.env   (AI endpoint, model, key)"
say "  2. Deploy server.mjs (GitHub Actions on merge to main, or copy it to $APP_DIR)"
say "  3. sudo systemctl restart remedy-checker && journalctl -u remedy-checker -n 20"
say "     The journal prints the checker pubkey: set it as the VITE_REMEDY_CHECKER_PUBKEYS repo variable."
say "Checker setup for $DOMAIN done."
