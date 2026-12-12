# CINC — Context de proiect

> Fișier de context comun pentru toată echipa (și pentru Claude Code). Se actualizează la finalul fiecărei faze.

## Identitate

- **Hackathon:** MEDFAM (UMFCD), provocarea 27 „Trimiterea în circuit închis”
- **Cod echipă:** PH_27_CINC
- **Nume oficial:** „Urmărirea în circuit închis a trimiterilor din medicina de familie, de la biletul de trimitere la scrisoarea medicală, cu agent vocal AI pentru pacienți (CINC)”
- **Produs în UI:** **CINC** — slogan **„Electronic nu înseamnă urmărit”**
- **Idee vizuală centrală:** bucla care se închide. O trimitere pleacă de la medicul de familie și se întoarce ca scrisoare medicală. Logo = cerc care se închide (SVG simplu, generat).
- **Prezentare:** live, sâmbătă la 17:00, în fața unui juriu de medici.
- **Priorități:** (1) demo-ul merge impecabil de la cap la coadă; (2) arată excepțional.

## Context de domeniu

- De la **1 ianuarie 2027**, biletele de trimitere și scrisorile medicale devin electronice în **PIAS** (platforma CNAS). Biletul se marchează „ocupat” la programare și iese din circuit după efectuare.
- Din ce s-a publicat până acum, medicul de familie **nu primește nicio notificare** și nu află dacă pacientul a ajuns la specialist sau dacă a venit scrisoarea.
- Probleme: trimiterile urgente și oncologice se pierd; biletele (valabile **30 de zile**) expiră cât pacientul stă pe lista de așteptare; scrisorile medicale nu se întorc la medicul de familie.
- Utilizatori: **medicul de familie și asistenta**. Secundar: **pacientul** (des vârstnic, fără smartphone → telefon, nu aplicație).

## Ce construim

### 1. Dashboard cabinet (UI în română, cu diacritice)
- Lista trimiterilor cu stări: `emisă → programată → efectuată → scrisoare primită` (+ `expirată`, `blocată`).
- Prioritizare automată:
  - 🔴 **ROȘU** = urgentă sau oncologică, neprogramată după 7 zile.
  - 🟡 **GALBEN** = expiră în ≤5 zile fără programare, SAU serviciu efectuat fără scrisoare după 10 zile.
  - 🟢 **VERDE** = circuit închis.
- Fișa pacientului cu timeline-ul fiecărei trimiteri (toate evenimentele, inclusiv apelurile).
- Timp real prin **SSE**: la schimbarea unei stări, cardul se mută vizibil, animat.

### 2. Agent vocal AI (ElevenLabs Agents + Twilio, apel outbound real)
- Butonul „Sună pacientul” → API-ul ElevenLabs de outbound call via Twilio, cu variabile dinamice: nume pacient, specialitate, data trimiterii, data expirării, numele medicului.
- Agentul vorbește română, **spune din prima frază că este asistentul AI al cabinetului**, **NU dă niciodată sfaturi medicale**, face doar logistică: amintește de trimitere, întreabă ce l-a blocat, propune un loc disponibil, programează. Simptome noi / agravare → **predă imediat** cazul medicului.
- Server tools expuse de aplicație printr-un tunel public: `cauta_locuri_disponibile`, `programeaza`, `noteaza_bariera` (listă de așteptare / transport / cost / nu a înțeles / alta), `escaladeaza_la_medic`. Fiecare apel actualizează live dashboard-ul.
- Webhook post-apel: transcript + rezumat intră în fișă.
- Panou „Apel în curs” spectaculos: starea apelului, evenimente live, transcript (live dacă platforma permite, altfel imediat după apel).
- Fallback: același agent în browser (web SDK, microfonul laptopului) dacă pică telefonia; SMS dacă pacientul nu răspunde.
- **Înainte de orice cod ElevenLabs: citește documentația actuală** (skill-urile din `.agents/skills/` + docs). Nu ghici API-ul.

### 3. Conector HL7 v2 → FHIR
- Endpoint HTTP pentru **ADT^A03** (externare) și **MDM^T02 / ORU^R01** (scrisoare medicală).
- Parsare + validare → creare în FHIR R4: `Encounter`, `Condition`, `MedicationStatement`, `DocumentReference`; `ServiceRequest` → `completed`; `Task` (circuitul) se închide.
- Ecran „Mesaj HL7 primit”: HL7 brut stânga, resurse FHIR dreapta, cu evidențierea legăturilor dintre ele.
- Claude (**`claude-sonnet-5-5`**, prin OpenRouter `anthropic/claude-sonnet-5.5` când există `OPENROUTER_API_KEY`) generează rezumatul „Ce s-a schimbat” (diagnostic nou, medicație oprită/începută/modificată față de lista din cabinet), **output JSON structurat**. **Medicul validează** rezumatul înainte să intre în fișă.

### 4. Securitate și conformitate (punctaj juriu)
- **Doar date sintetice:** ~40 de pacienți cu nume românești; CNP-uri sintetice marcate vizibil **„SINTETIC”**, cu cifra de control **invalidă intenționat**.
- Roluri **medic / asistent**, login simplu.
- Jurnal de audit **append-only, înlănțuit prin hash** (fiecare intrare conține hash-ul precedentei) + buton „Verifică integritatea jurnalului”. Se loghează: cine, când, ce date, în ce scop — pentru fiecare deschidere de fișă, apel, mesaj HL7 și validare.
- Secrete **doar în `.env`** (în `.gitignore`); `.env.example` cu chei goale.

## Stack (decis — nu se schimbă fără motiv serios)

- Next.js (App Router) + TypeScript + Tailwind + shadcn/ui + Motion; **pnpm**
- **HAPI FHIR R4** în Docker (`docker compose`) = sursa de adevăr clinică
- **SQLite (Drizzle)** = starea aplicației, locurile simulate la specialiști, audit
- **SSE** pentru timp real
- **Vitest** (unit) + **Playwright** (e2e)

## Comenzi

```
pnpm install
cp .env.example .env        # completează cheile (lipsa lor => mock, nu blochează)
colima start                # pe acest Mac, Docker rulează prin Colima
docker compose up -d        # HAPI FHIR R4 pe http://localhost:8090/fhir (pornește în ~60 s)
pnpm setup                  # db:push + demo:reset (prima rulare)
pnpm dev                    # aplicația pe http://localhost:3000
pnpm test                   # Vitest
pnpm e2e                    # Playwright (1920×1080)
pnpm demo:reset             # starea inițială (~1–2 s, SQLite + FHIR)
pnpm tsx scripts/shot.ts / test-results/x.png [taste]   # screenshot 1920×1080
```

## Note tehnice

- **Next.js 16.5** (nu cel din training): citește `node_modules/next/dist/docs/` înainte de cod nou (vezi AGENTS.md). Am dezactivat Cache Components (`next.config.ts`) fiindcă aplicația e live; paginile cu date folosesc `export const dynamic = "force-dynamic"`. `proxy.ts` înlocuiește `middleware.ts`.
- SQLite: `better-sqlite3` + Drizzle; schema în `src/lib/db/schema.ts`; fișier `data/cinc.db` (ignorat de git). Datele calendaristice sunt în **timp demo** (`src/lib/time.ts`: ora reală + decalaj în zile).
- HAPI: ID-uri deterministe (Patient `p-001`, ServiceRequest `sr-001`, Task `t-001`), resurse scrise cu PUT într-un Bundle transaction; `demo:reset` rescrie tot și șterge resursele derivate din fluxul HL7 (`derivedResourceUrls`). Dacă HAPI e oprit, aplicația rămâne funcțională (SQLite = starea dashboard-ului).
- Skill-uri în proiect: `.claude/skills/frontend-design`, `.claude/skills/webapp-testing`, `.agents/skills/*` (ElevenLabs; nu sunt în repo — se reinstalează din `skills-lock.json`).

## Agent vocal — cum e construit (faza 3)

- `src/lib/voice/`: `tools.ts` (4 server tools, apelate de ElevenLabs prin `/api/tools/<nume>` cu antet `x-cinc-secret`), `calls.ts` (ciclul apelului: telefon / browser / simulat), `simulated.ts` (apel scriptat, folosit când lipsesc cheile — **mock**), `elevenlabs.ts` (outbound Twilio, signed URL, citire conversație), `sms.ts`, `agent-config.ts` (prompt RO + definiții tools).
- Fără chei ElevenLabs/Twilio → modul efectiv devine `simulat` automat. `SIM_SPEED` accelerează simularea (testele e2e folosesc 5; `0` = instant în Vitest).
- Webhook post-apel: `/api/webhooks/elevenlabs`, verificare HMAC proprie (aceeași schemă ca SDK). Transcript „aproape live” prin polling la `conversations.get` (telefon) sau transcript live din web SDK (browser).
- **Verificat cu chei reale (11 dec.):** `pnpm elevenlabs:setup` (4 tools + agent create în contul ElevenLabs, idempotent — se poate rula din nou când se schimbă URL-ul tunelului), tunelul public (secretul blochează fără antet; restul API-ului cere login), `signedUrl` pentru fallback-ul din browser, rezumatul HL7 prin OpenRouter. **Neverificat:** apelul telefonic outbound (lipsește numărul Twilio importat în ElevenLabs → `ELEVENLABS_AGENT_PHONE_NUMBER_ID`), webhook-ul post-apel real (se configurează în dashboard-ul ElevenLabs), conversația efectivă în browser (necesită microfon).
- URL-ul `trycloudflare.com` se schimbă la fiecare pornire: actualizează `PUBLIC_BASE_URL` și rulează `pnpm elevenlabs:setup`.

## Conector HL7 v2 → FHIR (faza 4)

- `src/lib/hl7/`: `parser.ts` (ER7 + validare + ACK), `samples.ts` (mesajele demo ADT^A03 și MDM^T02, generate din starea curentă), `fhir.ts` (HL7→FHIR + legături segment↔resursă pentru evidențiere), `summary.ts` (Claude `claude-sonnet-5-5`, JSON structurat prin `zodOutputFormat`; fallback local determinist), `ingest.ts` (primire, validare identitate, creare resurse, validarea medicului).
- Endpoint: `POST /api/hl7` (text/plain ER7) → ACK HL7 (`MSA|AA` / `MSA|AE`). Ecran: `/hl7/[id]` (HL7 brut stânga, FHIR dreapta). Panoul demo (D) trimite ADT^A03 + MDM^T02 și deschide ecranul scrisorii.
- Fluxul: ADT → Encounter + Condition, trimiterea devine „efectuată”; MDM → DocumentReference + MedicationStatement, rezumat „Ce s-a schimbat” → medicul validează → fișa (medicație/afecțiuni) se actualizează, ServiceRequest + Task `completed`, trimiterea devine **verde**, animația buclei (`circuit-closed.tsx`, eveniment SSE `circuit.closed`). Resursele create înainte de validare poartă eticheta `NEVALIDAT`.
- **Siguranță:** ce se aplică în fișă vine din calculul determinist (`computeChanges`), nu din textul liber al modelului; ecranul arată dacă rezumatul Claude e consistent cu mesajul. Mesajele cu nume/dată naștere nepotrivite față de CNP sunt respinse. Fără `ANTHROPIC_API_KEY` rezumatul e calculat local și marcat ca atare. Apelul Claude **nu a fost testat cu cheie reală** (doar schema și fluxul local).

## Securitate (faza 5)

- Login simplu cu **două roluri**: `medic` și `asistent` (parole în `.env`: `DEMO_MEDIC_PASSWORD`, `DEMO_ASISTENT_PASSWORD`; fără ele → valori de dezvoltare afișate pe ecranul de login). Sesiune = cookie HttpOnly semnat HMAC (`SESSION_SECRET`), 12 h. Poarta de autentificare e `src/proxy.ts` (Next 16 înlocuiește middleware-ul); excepții cu propriile secrete: `/api/tools/*` (antet `x-cinc-secret`), `/api/webhooks/*` (HMAC ElevenLabs), `POST /api/hl7` (sesiune **sau** secret).
- Doar **medicul** validează/respinge rezumatul HL7, vede jurnalul de audit și folosește endpoint-ul de mutare manuală a stării. Asistenta vede scrisoarea, dar butoanele sunt dezactivate (și API-ul răspunde 403).
- **Audit** (`src/lib/audit.ts`): tabel append-only (triggere SQLite resping UPDATE/DELETE), fiecare intrare = `sha256([seq, ts, cine, rol, acțiune, subiect, scop, date, hash_precedent])`. „Verifică integritatea jurnalului” recalculează tot lanțul și indică intrarea ruptă. Se loghează: login/logout, deschidere fișă, apel, acțiunile agentului (programare, barieră, escaladare), mesaj HL7 primit/respins, vizualizare HL7, validare/respingere, ceas demo, reset. În jurnal intră **doar id-uri și categorii de date, niciodată CNP sau conținut clinic**.
- `demo:reset` **nu șterge** jurnalul (altfel „append-only” ar fi o minciună). Pentru un jurnal curat înainte de prezentare: `pnpm demo:fresh` (recreează baza de date). Panoul D are „Alterează jurnalul / Restabilește” ca să arăți juriului că verificarea prinde manipularea.

## Ecrane (navigare în header)

Panou · Trimiteri (filtre + „Trimitere nouă”) · Pacienți · Apeluri (istoric + transcript) · Mesaje HL7 · Raport (indicatori live) · Audit (medic) · Mai mult → Securitate și conformitate, Sistem (verificare înainte de prezentare). Clopoțelul din header = **Inbox**: predările agentului AI (escaladări, întrebări, reapelări) și scrisorile de validat; „Marchează rezolvat” scoate o escaladare din alerta roșie. Inbox-ul e derivat din evenimente (nu are tabel propriu).
- Agentul are 7 unelte: `cauta_locuri_disponibile`, `programeaza`, `noteaza_bariera`, `escaladeaza_la_medic`, `detalii_trimitere`, `noteaza_intrebare`, `solicita_reapelare`. Test în mod text, fără telefon: `pnpm tsx scripts/agent-chat.ts "replică" …`.
- Tunel: `pnpm tunnel` (pornește + actualizează agentul), `pnpm tunnel:watch` (îl repornește automat dacă pică). Verificare completă: ecranul **Sistem**.

## Vercel, Supabase și GitHub (demo pe Vercel)

- Cod: repo **privat** `github.com/YouFoundTheDev/cinc` (branch `main` = versiunea Postgres). Vercel: proiect `cinc`, scope personal, regiune funcții **`fra1`** (lângă baza de date; în SUA era de 20× mai lent). Adresă: **https://cinc-neon.vercel.app**. Parolele de pe Vercel sunt în variabilele de mediu (`DEMO_MEDIC_PASSWORD` / `DEMO_ASISTENT_PASSWORD`), nu cele de dezvoltare.
- **Baza de date = Postgres.** Pe Vercel: Supabase (proiect `cinc`, org `cinc-hackathon`, eu-central-1), `DATABASE_URL` = pooler în **modul tranzacție (6543)**, driver **`pg`** (postgres-js se bloca prin pooler). Local/teste fără `DATABASE_URL`: **PGlite** (Postgres în proces, `data/pglite`; teste în memorie). **PGlite e single-process:** nu rula `pnpm demo:reset` cât timp serverul local e pornit (folosește butonul Reset din panoul D sau `/api/demo/reset`); pentru scripturi + server în paralel setează `DATABASE_URL` la Supabase.
- Schema: `src/lib/db/ddl.ts` (aplicată automat pe PGlite; pe Supabase `pnpm db:setup`, cu `DATABASE_URL`). RLS activ pe toate tabelele (fără politici: accesibile doar prin conexiunea serverului). Jurnalul de audit e append-only prin trigger-e Postgres; lanțul de hash e serializat cu `pg_advisory_xact_lock`.
- **Tot codul care atinge baza e asincron** (`await`). ESLint are `no-floating-promises` activ: rulează `pnpm exec eslint src scripts tests` după orice modificare.
- **Stare comună între instanțe Vercel:** evenimentele live merg prin tabela `live_events` (SSE-ul o citește la ~0,8 s); ceasul demo, modul de apel etc. sunt în `app_state`. Apelul simulat și polling-ul ElevenLabs rulează în `waitUntil` (`src/lib/voice/background.ts`), cu verificare din DB înaintea fiecărui pas.
- Numere reale de demo: `DEMO_PATIENT_PHONE` = Elena Ionescu (scenariul principal), `DEMO_PATIENT_PHONE_2` = Rodica Diaconu (card `r-004`, un al doilea test cu apel real). Ambele sunt în lista permisă; restul pacienților sunt simulați. SMS real cu expeditor `CINC` (`TWILIO_SMS_FROM`).
- Fără HAPI pe Vercel (FHIR „indisponibil”, aplicația funcționează; ecranul HL7 arată resursele din bundle-ul salvat). Uneltele agentului ElevenLabs pointează spre Vercel (`PUBLIC_BASE_URL=https://cinc-neon.vercel.app pnpm elevenlabs:setup`); pentru varianta locală cu tunel rulează `pnpm tunnel` (repointează agentul).
- **Plan B local SQLite:** tag-ul git `local-sqlite-stable` (codul vechi, verificat). Testele e2e merg pe orice server cu `E2E_BASE_URL=<url> DEMO_MEDIC_PASSWORD=… pnpm e2e`.
- Layout responsive: sub 1600 px lățime (laptop 13") header/hero/carduri sunt compacte, banda „Ieșite din circuit” se închide singură sub 900 px înălțime; la ≥1600 px designul 1920×1080 rămâne neschimbat.

## Videoclip demo (Remotion, `video/`)

- 1920×1080, 30 fps, ~81 s, în română: `video/out/cinc-demo.mp4`. Proiect Remotion separat (`npm`, nu pnpm); detalii în `video/README.md`.
- **Vocea: Corina Ioana — „Clear, Friendly and Calm”** (ElevenLabs, id `gbLy9ep70G3JW53cTzFC`, `eleven_multilingual_v2`, viteză 0,97, fără accelerare artificială). `voice.ts` generează până la 4 variante pe scenă și o respinge pe cea cu bâlbâieli (verificare cu Scribe). „Cinc” se scrie „Aplicația Cinc…” în text ca să fie citit corect; subtitrarea arată „CINC”.
- Structură: fereastra aplicației reale (înclinare 3D ușoară, cameră cu zoom), bara de progres a circuitului în stânga (Ziua 0 → +14 → +21, ring-ul se închide când medicul validează), etichete ancorate pe elemente (`Callout`), `TransitionSeries` cu fade, efecte sonore (whoosh, clic, ding), montaj Inbox/Raport/Audit, carton final.
- Pipeline: `npm run record` (clipuri din aplicația REALĂ, apel AI simulat — nu sună telefoane; **rulează pe un server separat** `DATABASE_PATH=./data/video.db SIM_SPEED=3 next start -p 3100`, altfel alte procese resetează baza în timpul filmării), `npm run voice`, `npm run music`, `npm run render`. Marcajele (clic, replici, evenimente) se salvează în `video/src/clips.json` și sincronizează etichetele.
- `video/public/clips`, `video/out` și `video/node_modules` nu se comit (se regenerează).

## Rulare demo (sâmbătă, 17:00)

1. `colima start && docker compose up -d` (HAPI pornește în ~60 s) · `pnpm demo:fresh` · **`pnpm build && pnpm start`** (recomandat pentru prezentare: mai rapid și mai stabil decât `pnpm dev`, care s-a oprit o dată în sesiunea de dezvoltare).
2. Login medic. Tasta **P** = mod prezentare, **D** = panou demo.
3. Fir roșu: D → **+14 zile** (apare alerta roșie pe dna Ionescu) → **Sună pacientul** → apelul programează → D → **+7 zile** → D → **Trimite mesajul HL7** → ecranul HL7|FHIR → **Revizuiește și validează** → **Validează** → circuit închis.
4. Plan B telefonie: D → Browser (microfonul laptopului) sau Simulat. „Simulează apel cu simptome noi” arată predarea către medic; „pacientul nu răspunde” arată SMS-ul.
5. Între repetiții: D → Reset demo sau `pnpm demo:reset` (~1 s).

## Decizii de interpretare a regulilor de alertă

- ROȘU / GALBEN / VERDE exact ca în cerință, **plus**: o trimitere urgentă sau oncologică care a fost programată dar nu e încă efectuată rămâne **GALBEN („în urmărire”)** până la închiderea circuitului — așa cere scenariul demo (roșu → programată → galben → verde).

## Scenariul demo (fir roșu — totul trebuie să meargă exact așa)

1. **Dna Elena Ionescu, 64 ani**, test FIT pozitiv la screening → trimitere **urgentă** la gastroenterologie.
2. **Ziua +14**, neprogramată → **alertă ROȘIE** (pulsează discret).
3. **Apel AI** (Sună pacientul) → pacienta spune că i s-a dat loc peste 3 luni.
4. Agentul **găsește loc în 5 zile** și o programează → card **GALBEN**.
5. **Ziua +21**: sosește mesajul **HL7 v2** → resurse FHIR + rezumat „Ce s-a schimbat”.
6. **Medicul validează** → **VERDE**, circuit închis, **animația buclei care se închide** (momentul vizual principal).

### Modul demo
- **Tasta D** — panou ascuns: „Reset demo”, „Ceas demo” (+1 / +7 / +14 zile), „Trimite mesajul HL7 de externare”, „Comută pe fallback browser”.
- **Tasta P** — mod prezentare: fonturi mai mari, contrast maxim, elemente secundare ascunse.
- `pnpm demo:reset` → totul la starea inițială în **< 5 secunde**.

## Design

- Folosește skill-ul **frontend-design**. Direcție: calm, clinic, de încredere, dar memorabil. Un instrument premium pentru un medic obosit la 16:00.
- **Fără** look generic de template AI, **fără** gradiente mov.
- Optimizat pentru proiector **1920×1080** și laptop.
- Stările nu se citesc doar din culoare: **iconiță + etichetă** întotdeauna.
- Animații cu rost: alerta roșie pulsează discret; cardurile se mută între coloane; panoul de apel are formă de undă vie; închiderea circuitului = momentul principal.

## Plan pe faze

Se lucrează fază cu fază, după aprobare.

0. Schelet + docker compose + seed date sintetice
1. Dashboard + timeline + SSE
2. Motor de alerte + ceas demo
3. Agent vocal + server tools + webhook
4. Conector HL7 v2 → FHIR + rezumat Claude + ecran de validare
5. Audit înlănțuit prin hash + roluri
6. Mod demo, mod prezentare, lustruire vizuală

**La finalul fiecărei faze:** rulează testele → deschide aplicația cu Playwright → screenshot 1920×1080 → autocritică → repară ce arată slab → commit.

## Reguli de lucru

- **Fără chei lipsă care blochează:** dacă lipsește o cheie API/ID, placeholder în `.env`, mock, și mergem mai departe.
- **Doar date sintetice.** Niciodată date reale de pacienți, nici în teste, nici în prompturi.
- Agentul vocal și rezumatele Claude: **zero sfaturi medicale**; medicul decide.
- Nu comita `.env` sau secrete. Tunelul public expune doar rutele server-tools/webhook, protejate cu secret partajat.
- Textele din UI: română cu diacritice (ă, â, î, ș, ț).
- Documentația bibliotecilor: verifică-o (Context7 / docs oficiale) înainte să scrii cod care le folosește.
- Mesaje de commit: concise; fiecare fază se încheie cu un commit.
