#!/usr/bin/env bash
# Supraveghează tunelul public: dacă nu mai răspunde (de 2 ori la rând), îl repornește și actualizează agentul ElevenLabs.
# Rulează în paralel cu aplicația în timpul prezentării:  pnpm tunnel:watch
cd "$(dirname "$0")/.."
fails=0
echo "Supraveghez tunelul (Ctrl+C pentru oprire)…"
while true; do
  URL=$(grep '^PUBLIC_BASE_URL=' .env | cut -d= -f2)
  code=$(curl -s -o /dev/null -m 10 -w "%{http_code}" "$URL/login" || echo 000)
  if [ "$code" = "200" ] || [ "$code" = "307" ]; then fails=0; else fails=$((fails+1)); echo "$(date +%H:%M:%S) tunel: HTTP $code (eșec $fails)"; fi
  if [ "$fails" -ge 2 ]; then
    echo "$(date +%H:%M:%S) repornesc tunelul…"
    bash scripts/tunnel.sh || true
    fails=0
  fi
  sleep 20
done
