# CINC — Electronic nu înseamnă urmărit

**Urmărirea în circuit închis a trimiterilor din medicina de familie, de la biletul de trimitere la scrisoarea medicală, cu agent vocal AI pentru pacienți (CINC)**

Hackathon MEDFAM (UMFCD) · Provocarea 27 „Trimiterea în circuit închis” · Echipa **PH_27_CINC**

> Toate datele din acest repository sunt **sintetice**. Nu există date reale de pacienți.

![Panoul CINC](docs/screenshots/panou.png)

## Problema

De la 1 ianuarie 2027, biletele de trimitere și scrisorile medicale devin electronice în PIAS (platforma CNAS). Din ce s-a publicat, **medicul de familie nu primește nicio notificare**: nu află dacă pacientul a ajuns la specialist și nici dacă scrisoarea s-a întors. Trimiterile urgente și oncologice se pierd, biletele (valabile 30 de zile) expiră cât pacientul stă pe lista de așteptare, iar scrisorile nu ajung înapoi la cabinet.

## Ce face CINC

CINC urmărește fiecare trimitere pe tot circuitul **emisă → programată → efectuată → scrisoare primită** și arată medicului și asistentei unde trebuie să acționeze.

| Capabilitate | Ce înseamnă concret |
|---|---|
| **Panou cu priorități** | Fiecare trimitere are o culoare calculată automat, cu iconiță și etichetă (nu doar culoare). |
| **Agent vocal AI** | Sună pacientul, se prezintă din prima frază ca asistent AI, face doar logistică (nu dă sfaturi medicale), găsește un loc și programează. Simptome noi → predă imediat medicului. |
| **Conector HL7 v2 → FHIR** | Primește ADT^A03 și MDM^T02/ORU^R01, creează resurse FHIR R4 și generează rezumatul „Ce s-a schimbat”, pe care medicul îl validează. |
| **Timp real** | La orice schimbare de stare, cardul se mută animat în coloana potrivită (SSE). |
| **Securitate și audit** | Roluri medic/asistent, jurnal de audit înlănțuit prin hash cu verificare de integritate. |

### Regulile de alertă

- 🔴 **Roșu** — trimitere urgentă sau oncologică, neprogramată după 7 zile (sau predată de agent medicului).
- 🟡 **Galben** — expiră în ≤ 5 zile fără programare, sau serviciu efectuat fără scrisoare după 10 zile. O trimitere urgentă/oncologică programată, dar încă neefectuată, rămâne galbenă („în urmărire”).
- 🟢 **Verde** — circuit închis (scrisoarea s-a întors și medicul a validat).

## Ecrane

| Ecran | Rol |
|---|---|
| **Panou** | Cele patru coloane ale circuitului, bucla vie cu toate trimiterile, rezumatul priorităților, căutare, banda „Ieșite din circuit fără scrisoare”. |
| **Trimiteri** | Tabel cu filtre și „Trimitere nouă”. |
| **Pacienți / Fișă** | Lista pacienților; fișa are timeline-ul complet al fiecărei trimiteri (inclusiv apelurile), medicația, afecțiunile, note și SMS manual. |
| **Apeluri** | Istoric al apelurilor cu transcript și rezumat. |
| **Mesaje HL7** | Lista mesajelor primite; ecranul unui mesaj arată HL7 brut în stânga și resursele FHIR în dreapta, cu legăturile evidențiate. |
| **Raport** | Indicatori calculați live: scrisori întoarse, trimiteri pierdute, zile până la programare și până la scrisoare, pâlnia circuitului, motive de blocare, statistici ale agentului. |
| **Audit** *(medic)* | Jurnalul de audit și butonul „Verifică integritatea jurnalului”. |
| **Securitate și conformitate** | Fapte live despre date, roluri, limitele agentului AI, ce lipsește pentru un cabinet real. |
| **Sistem** | Verificare înainte de prezentare: baza de date, FHIR, tunel, agent, telefon, AI, secrete, audit. |
| **Inbox** *(clopoțelul)* | Predările agentului (escaladări, întrebări, reapelări) și scrisorile de validat. |

Taste: **D** = panou demo ascuns, **P** = mod prezentare (fonturi mari, contrast maxim).

## Pornire rapidă

Cerințe: Node 20+, [pnpm](https://pnpm.io). Docker e opțional (doar pentru HAPI FHIR local; fără el se folosește serverul FHIR integrat).

```bash
pnpm install
cp .env.example .env        # lipsa cheilor nu blochează: se folosesc variante simulate
# opțional: HAPI FHIR R4 local → colima start && docker compose up -d   (http://localhost:8090/fhir)
#            altfel: FHIR_INTERNAL=1 în .env folosește serverul FHIR integrat (Postgres, /fhir)
pnpm setup                  # datele sintetice (baza Postgres locală, PGlite, se creează singură)
pnpm dev                    # http://localhost:3000
```

Pentru o prezentare folosește build-ul de producție, mai rapid și mai stabil: `pnpm build && pnpm start`.

Autentificare: utilizatorii `medic` și `asistent`. Parolele se setează în `.env` (`DEMO_MEDIC_PASSWORD`, `DEMO_ASISTENT_PASSWORD`); fără ele se folosesc valori de dezvoltare, afișate pe ecranul de login.

### Comenzi utile

| Comandă | Ce face |
|---|---|
| `pnpm demo:reset` | Readuce datele la starea inițială (~1–2 s, Postgres + FHIR); **nu** șterge jurnalul de audit. Cu PGlite local nu-l rula cât timp serverul e pornit (folosește butonul Reset din panoul D). |
| `pnpm demo:fresh` | Recreează și baza de date locală, deci și un jurnal de audit curat. |
| `pnpm db:setup` | Aplică schema pe baza din `DATABASE_URL` (Supabase). |
| `pnpm test` | Teste unitare (Vitest). |
| `pnpm e2e` | Teste end-to-end (Playwright, 1920×1080), inclusiv scenariul demo complet. |
| `pnpm typecheck` / `pnpm lint` | Verificări de tip și stil. |
| `pnpm tsx scripts/shot.ts / test-results/x.png [taste]` | Screenshot 1920×1080 al aplicației. |

## Scenariul demo

Dna **Elena Ionescu**, 64 de ani, are un test FIT pozitiv la screening și o trimitere **urgentă** la gastroenterologie.

1. **Panoul D → Ceas +14 zile**: trimiterea e neprogramată de 14 zile → alertă **roșie**.
2. **Sună pacientul**: pacienta spune că i s-a dat loc peste 3 luni; agentul caută un loc în 5 zile și o programează → cardul devine **galben**.
3. **Ceas +7 zile → Trimite mesajul HL7**: ajung ADT^A03 și MDM^T02; se creează resursele FHIR și rezumatul „Ce s-a schimbat”.
4. **Revizuiește și validează** (doar medicul) → cardul devine **verde**, circuitul se închide cu animația buclei.

Panoul D conține și un scenariu ghidat în patru pași, butoane pentru modul apelului (telefon / browser / simulat), simulări („simptome noi”, „pacientul nu răspunde”), alterarea și restabilirea jurnalului de audit, și resetarea demo-ului.

| | |
|---|---|
| ![Alertă roșie](docs/screenshots/alerta-rosie.png) | ![Apel în curs](docs/screenshots/apel-in-curs.png) |
| ![HL7 și FHIR](docs/screenshots/hl7-fhir.png) | ![Rezumat „Ce s-a schimbat”](docs/screenshots/rezumat-hl7.png) |
| ![Circuit închis](docs/screenshots/circuit-inchis.png) | ![Raport](docs/screenshots/raport.png) |
| ![Jurnal de audit](docs/screenshots/audit.png) | ![Pe laptop de 13 inchi](docs/screenshots/laptop-13.png) |

## Agentul vocal (ElevenLabs Agents + Twilio)

Fără chei, „Sună pacientul” rulează un **apel simulat**, cu același flux și aceleași unelte. Pentru un apel real:

1. Pornește un tunel public: `pnpm tunnel` (cloudflared; actualizează `PUBLIC_BASE_URL` și agentul). `pnpm tunnel:watch` îl repornește automat dacă pică. URL-ul se schimbă la fiecare pornire.
2. Completează în `.env`: `ELEVENLABS_API_KEY`, `TOOLS_SHARED_SECRET` (un șir aleator), apoi rulează `pnpm elevenlabs:setup` (creează uneltele și agentul, idempotent) și pune `ELEVENLABS_AGENT_ID`.
3. În ElevenLabs → Phone numbers: importă numărul Twilio, asignează-l agentului și pune ID-ul în `ELEVENLABS_AGENT_PHONE_NUMBER_ID`. Alternativ, un SIP trunk (`ELEVENLABS_PHONE_PROVIDER=sip_trunk`, `pnpm elevenlabs:import-sip`).
4. `DEMO_PATIENT_PHONE` = numărul tău de test (format +407…), legat de pacienta Elena Ionescu. Opțional, `DEMO_PATIENT_PHONE_2` = un al doilea număr real, legat de pacienta Rodica Diaconu (trimiterea `r-004`).
5. Opțional: webhook post-apel către `<PUBLIC_BASE_URL>/api/webhooks/elevenlabs` (secretul în `ELEVENLABS_WEBHOOK_SECRET`). Fără webhook, transcriptul și rezumatul se completează prin polling.
6. Opțional, SMS real: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_SMS_FROM` (de exemplu expeditorul alfanumeric `CINC`, SMS într-un singur sens, util când numărul Twilio nu poate trimite SMS). Altfel SMS-ul este simulat în timeline.

**Siguranță:** apelurile și SMS-urile reale pleacă **doar** către `DEMO_PATIENT_PHONE` și `DEMO_PATIENT_PHONE_2` (și numerele din `CALL_ALLOWLIST`, dacă e setat). Orice alt pacient sintetic este sunat în mod simulat, niciodată pe un telefon real.

Agentul are 7 unelte: `cauta_locuri_disponibile`, `programeaza`, `noteaza_bariera`, `escaladeaza_la_medic`, `detalii_trimitere`, `noteaza_intrebare`, `solicita_reapelare`. Le poți testa fără telefon: `pnpm tsx scripts/agent-chat.ts "replică" …`.

Dacă telefonia pică în demo: panoul D → **Browser** (același agent, cu microfonul laptopului) sau **Simulat**.

## Conectorul HL7 v2 → FHIR

- Endpoint: `POST /api/hl7` (text/plain ER7) → răspuns ACK (`MSA|AA` / `MSA|AE`). Acceptă sesiune sau secretul partajat.
- **ADT^A03** (externare) → `Encounter` + `Condition`, trimiterea devine „efectuată”.
- **MDM^T02 / ORU^R01** (scrisoare) → `DocumentReference` + `MedicationStatement`, plus rezumatul „Ce s-a schimbat”.
- La validarea medicului: fișa se actualizează, `ServiceRequest` și `Task` devin `completed`, trimiterea devine verde.
- Resursele create înainte de validare poartă eticheta `NEVALIDAT`. Mesajele cu nume sau dată de naștere nepotrivite față de CNP sunt respinse.
- **Rezumatul** vine de la Claude (`claude-sonnet-5-5`, prin OpenRouter dacă există `OPENROUTER_API_KEY`, altfel `ANTHROPIC_API_KEY`), ca JSON structurat. Fără chei, rezumatul e calculat local și marcat ca atare. **Ce se aplică în fișă vine din calculul determinist (`computeChanges`), nu din textul liber al modelului**, iar ecranul arată dacă rezumatul e consistent cu mesajul. Rezumatul nu conține sfaturi medicale; medicul decide.

## Securitate și conformitate

- **Doar date sintetice**: ~40 de pacienți cu nume românești; CNP-urile sunt marcate „SINTETIC” și au cifra de control invalidă intenționat.
- **Roluri**: sesiune în cookie HttpOnly semnat HMAC (12 h). Doar medicul validează rezumatele, vede jurnalul de audit și mută manual starea; asistentul vede scrisoarea, dar butoanele sunt dezactivate și API-ul răspunde 403.
- **Jurnal de audit append-only**: triggerele din baza de date resping UPDATE și DELETE; fiecare intrare conține hash-ul precedentei (`sha256`), iar „Verifică integritatea jurnalului” recalculează tot lanțul și indică intrarea ruptă. În jurnal intră doar id-uri și categorii de date, **niciodată CNP sau conținut clinic**.
- **Rute publice protejate separat**: `/api/tools/*` cu antetul `x-cinc-secret`, `/api/webhooks/*` cu HMAC ElevenLabs. Restul API-ului cere sesiune.
- **Secrete doar în `.env`** (în `.gitignore`); `.env.example` are chei goale.
- Ce lipsește pentru un cabinet real (autentificare cu MFA, integrare PIAS reală, evaluare GDPR/DPIA, găzduire conformă) este descris pe ecranul **Securitate și conformitate**.

## Arhitectură

```
Browser ──SSE/HTTP──► Next.js 16 (App Router) ──► Postgres (Supabase; PGlite local): stare, sloturi, apeluri, audit, evenimente live
                         │  │
                         │  └──► FHIR R4: HAPI (Docker, local) sau serverul FHIR integrat pe Postgres (/fhir, pe Vercel)
                         │
ElevenLabs Agents ◄──────┴──────► /api/tools/*  (server tools, prin tunel public)
Spital (HL7 v2) ──────────────► POST /api/hl7
```

- **Next.js 16.5** (App Router), React 19, TypeScript, Tailwind 4, shadcn/ui, Motion. `src/proxy.ts` înlocuiește `middleware.ts`.
- **Postgres + Drizzle** (`src/lib/db/schema.ts`, DDL în `src/lib/db/ddl.ts`) = starea aplicației: Supabase prin `pg` (pooler în modul tranzacție) când există `DATABASE_URL`, altfel PGlite local. **FHIR R4** = sursa de adevăr clinică (ID-uri deterministe: `p-001`, `sr-001`, `t-001`): HAPI local sau serverul FHIR integrat (`/fhir`: transaction, read, search, metadata; cere sesiune sau `x-cinc-secret`). Dacă FHIR e indisponibil, aplicația rămâne funcțională. Tot codul care atinge baza e asincron.
- **Timp demo**: toate datele sunt stocate în „timp demo” (ora reală + decalaj în zile, `src/lib/time.ts`), de aceea ceasul se poate muta din panoul D.
- **Timp real**: evenimentele se scriu în tabela `live_events` și `GET /api/stream` (SSE) o citește, deci funcționează între instanțe serverless; un singur `EventSource` partajat în client.

Structură:

```
src/app/            pagini și rute API
src/components/     panoul, fișa, ecranul HL7, panoul de apel, raport, inbox…
src/lib/alerts*.ts  regulile și motorul de alerte
src/lib/voice/      agentul: unelte, ciclul apelului, simulare, ElevenLabs, SMS, prompt
src/lib/hl7/        parser, HL7→FHIR, rezumat, primire și validare
src/lib/audit.ts    jurnalul înlănțuit prin hash
src/lib/seed/       datele sintetice și resetarea demo
scripts/            demo-reset, elevenlabs-setup, tunnel, shot…
tests/              unit (Vitest) și e2e (Playwright)
video/              clipul demo (proiect Remotion separat)
```

## Teste

- `pnpm test`: 47 de teste unitare pentru alerte, motorul de alerte, seed, agent (inclusiv lista de numere permise), webhook, HL7 și securitate/audit.
- `pnpm e2e`: 27 de teste Playwright la 1920×1080 pe pagini, apel, ceas, securitate și **scenariul demo complet** de la roșu la verde.
- Testele unitare rulează pe PGlite în memorie. Testele e2e merg pe orice server cu `E2E_BASE_URL=<url>` (și parolele în `DEMO_MEDIC_PASSWORD` / `DEMO_ASISTENT_PASSWORD`). Dacă rulezi mai multe procese în paralel, folosește porturi și baze diferite: testele și `demo:reset` resetează baza.

## Publicare (Vercel + Supabase)

Demo live: https://cinc-neon.vercel.app (login cu parolele din variabilele de mediu). Repo-ul e pe GitHub (`YouFoundTheDev/cinc`, privat) și legat de Vercel (funcții în `fra1`, lângă baza de date). Pe Vercel: Supabase (Postgres) prin `DATABASE_URL` (pooler, portul 6543), serverul FHIR integrat, apeluri reale ElevenLabs + Twilio cu uneltele agentului pe URL-ul Vercel (`PUBLIC_BASE_URL=<url> pnpm elevenlabs:setup`) și SMS cu expeditor alfanumeric (`TWILIO_SMS_FROM`). Variabilele de mediu se setează în Vercel; schema se aplică o dată cu `pnpm db:setup`. Pentru varianta locală cu HAPI și tunel vezi CLAUDE.md.

## Videoclipul demo

`video/` este un proiect [Remotion](https://remotion.dev) separat (cu `npm`), care redă clipuri înregistrate din aplicația reală (apel simulat), cu vocea generată de ElevenLabs. Rezultatul este `video/out/cinc-demo.mp4`, ~80 s, 1920×1080. Detalii în [video/README.md](video/README.md).

## Limite cunoscute

- Prototip de hackathon: nu este conectat la PIAS și nu este un dispozitiv medical.
- Pe Vercel nu rulează HAPI: FHIR e servit de serverul FHIR integrat (subset: transaction, read, search, metadata), pe Postgres. Local se poate folosi HAPI din Docker.
- Apelul telefonic real cere ca uneltele agentului să fie accesibile public: pe Vercel e adresa Vercel, local un tunel cu URL schimbător (`pnpm tunnel`). Verifică ecranul **Sistem** înainte de prezentare.
- Textul rezumatului „Ce s-a schimbat” e generat de un model de limbaj; ce intră în fișă vine din calcul determinist și trebuie oricum validat de medic.
- SMS-ul real pleacă cu expeditor alfanumeric (fără răspuns) și doar către numerele de demo.

## Documentație pentru echipă

[CLAUDE.md](CLAUDE.md) conține contextul complet al proiectului: deciziile de stack, scenariul demo, regulile de alertă și detaliile de implementare.
