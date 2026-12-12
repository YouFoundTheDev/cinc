#!/usr/bin/env bash
# Pornește un tunel public (cloudflared) către aplicație, pune adresa în .env și actualizează uneltele agentului ElevenLabs.
# Rulează cu ~10 minute înainte de prezentare:  pnpm tunnel   (adresa se schimbă la fiecare pornire)
set -euo pipefail
cd "$(dirname "$0")/.."
pkill -f "cloudflared tunnel" 2>/dev/null || true
sleep 1
nohup cloudflared tunnel --url http://localhost:3000 > /tmp/cinc-tunnel.log 2>&1 &
URL=""
for _ in $(seq 1 30); do
  URL=$(grep -o "https://[a-z0-9-]*\.trycloudflare\.com" /tmp/cinc-tunnel.log | head -1 || true)
  [ -n "$URL" ] && break
  sleep 1
done
[ -z "$URL" ] && { echo "Nu am obținut adresa tunelului (vezi /tmp/cinc-tunnel.log)"; exit 1; }
sleep 4
if grep -q '^PUBLIC_BASE_URL=' .env; then sed -i '' "s|^PUBLIC_BASE_URL=.*|PUBLIC_BASE_URL=$URL|" .env; else echo "PUBLIC_BASE_URL=$URL" >> .env; fi
echo "✔ Tunel: $URL"
code=$(curl -s -o /dev/null -m 15 -w "%{http_code}" "$URL/login" || true)
echo "  verificare prin tunel: HTTP $code (așteptat 200 sau 307)"
pnpm elevenlabs:setup
echo "✔ Agentul ElevenLabs folosește acum $URL. Ține deschis acest tunel cât durează prezentarea."
