#!/usr/bin/env bash
# One-off fix for an already-provisioned site: Remedy's own header snippet copied
# geolocation=() from nostr01's shared headers, so "Use my approximate area" always
# failed. Allow it for this site only (same origin); every other site is untouched.
# Usage: sudo [DRY_RUN=1] bash fix-geolocation.sh
set -euo pipefail
HDR=/etc/nginx/snippets/security-headers-remedy.conf
DRY_RUN="${DRY_RUN:-0}"
[ -f "$HDR" ] || { echo "No $HDR: run setup-checker.sh instead"; exit 1; }
if grep -q 'geolocation=(self)' "$HDR"; then echo "Already allowed: $(grep -io 'geolocation=([^)]*)' "$HDR")"; exit 0; fi
grep -q 'geolocation=()' "$HDR" || { echo "No geolocation=() in $HDR; nothing to change"; exit 1; }
if [ "$DRY_RUN" = 1 ]; then
  echo "[dry-run] would change in $HDR:"; sed 's/geolocation=()/geolocation=(self)/' "$HDR" | grep -i permissions-policy | sed 's/^/  /'; exit 0
fi
stamp="$(date +%Y%m%d-%H%M%S)"
cp -a "$HDR" "$HDR.bak-geo-$stamp"
rollback() { echo "ROLLING BACK"; cp -a "$HDR.bak-geo-$stamp" "$HDR"; nginx -t && systemctl reload nginx; exit 1; }
sed -i 's/geolocation=()/geolocation=(self)/' "$HDR"
nginx -t || rollback
mark="$(wc -l < /var/log/nginx/error.log)"
systemctl reload nginx; sleep 2
if tail -n "+$((mark+1))" /var/log/nginx/error.log | grep -qi emerg; then echo "reload DID NOT APPLY"; rollback; fi
echo "Location allowed on Remedy (backup: $HDR.bak-geo-$stamp)"
