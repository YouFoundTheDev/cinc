# Videoclip demo CINC (Remotion)

1920×1080, 30 fps, în română. Totul se regenerează din comenzi:

1. **Clipuri din aplicația reală** (date sintetice): pornește aplicația cu `SIM_SPEED=2 pnpm start` în rădăcina repo-ului, apoi `npm run record`. Rulează `pnpm demo:reset` și scenariul dnei Ionescu; apelul AI rulează în mod simulat (nu sună niciun telefon real). Ies `public/clips/*.mp4` și `src/clips.json`.
2. **Voce**: textul din `scripts/narration.ts` → `npm run voice` (ElevenLabs text-to-speech, cheia din `../.env`). Un fișier audio pe scenă în `public/audio/`, plus timpii reali în `src/timeline.json`. Scenele se potrivesc după voce.
3. **Muzică**: `npm run music` (ElevenLabs Music, instrumentală) → `public/music/fundal.mp3`.
4. **Previzualizare**: `npm run dev` (Remotion Studio). **Export**: `npm run render` → `out/cinc-demo.mp4`.

Compoziția: `src/Demo.tsx` (scene, zoom, subtitrări arse, ducking al muzicii, carton final cu „Voce generată cu AI”).
Remotion este gratuit pentru echipe de până la 3 persoane; verifică licența pentru uz comercial.
