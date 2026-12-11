# CINC — Electronic nu înseamnă urmărit

**Urmărirea în circuit închis a trimiterilor din medicina de familie, de la biletul de trimitere la scrisoarea medicală, cu agent vocal AI pentru pacienți (CINC)**

Hackathon MEDFAM (UMFCD) · Provocarea 27 „Trimiterea în circuit închis” · Echipa **PH_27_CINC**

Prototip care arată medicului de familie și asistentei unde se află fiecare trimitere (emisă → programată → efectuată → scrisoare primită), semnalează automat cazurile urgente sau care expiră, sună pacientul cu un agent vocal AI pentru logistică (fără sfaturi medicale) și închide circuitul când scrisoarea medicală se întoarce, prin HL7 v2 → FHIR R4.

> Toate datele sunt **sintetice**. Nu există date reale de pacienți în acest repository.

Contextul complet, deciziile de stack și scenariul demo: [CLAUDE.md](CLAUDE.md).

## Pornire rapidă

```bash
pnpm install && cp .env.example .env
colima start            # sau Docker Desktop
docker compose up -d    # HAPI FHIR R4 → http://localhost:8090/fhir
pnpm setup              # schema SQLite + date sintetice
pnpm dev                # http://localhost:3000   (tasta D = panou demo, P = mod prezentare)
```

## Agentul vocal (ElevenLabs Agents + Twilio)

Fără chei, „Sună pacientul” rulează un **apel simulat** (același flux, aceleași unelte). Pentru apelul real:

1. Pornește un tunel public către `localhost:3000` (ex. `cloudflared tunnel --url http://localhost:3000`) și pune URL-ul în `PUBLIC_BASE_URL`.
2. Completează în `.env`: `ELEVENLABS_API_KEY`, `TOOLS_SHARED_SECRET` (un șir aleator).
3. `pnpm elevenlabs:setup` creează cele 4 server tools și agentul (română, fără sfaturi medicale). Pune `ELEVENLABS_AGENT_ID` în `.env`.
4. În ElevenLabs → Phone numbers: importă numărul Twilio, asignează-l agentului și pune ID-ul în `ELEVENLABS_AGENT_PHONE_NUMBER_ID`. `DEMO_PATIENT_PHONE` = numărul tău de test (format +407…).
5. În ElevenLabs → Settings → Webhooks: webhook post-apel către `<PUBLIC_BASE_URL>/api/webhooks/elevenlabs`; secretul în `ELEVENLABS_WEBHOOK_SECRET`.
6. Opțional SMS real: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_SMS_FROM` (altfel SMS-ul este simulat în timeline).

Dacă telefonia pică în demo: tasta **D** → „Browser” (același agent, microfonul laptopului) sau „Simulat”.
