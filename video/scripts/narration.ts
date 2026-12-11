/**
 * Textul de narațiune, pe scene. Fiecare scenă are bucăți (chunk-uri):
 *  - `say`  = ce rostește vocea (cifrele și abrevierile scrise cum se pronunță);
 *  - `show` = ce apare în subtitrare (grafia corectă).
 * Bucățile se leagă între ele cu spațiu; sincronizarea subtitrărilor vine din timpii reali ai vocii.
 */
export type Chunk = { say: string; show: string };
export type SceneText = { id: string; chunks: Chunk[] };

export const SCENES: SceneText[] = [
  { id: "s1-problema", chunks: [
    { say: "Din două mii douăzeci și șapte, biletele de trimitere devin electronice.", show: "Din 2027, biletele de trimitere devin electronice." },
    { say: "Dar electronic nu înseamnă urmărit:", show: "Dar electronic nu înseamnă urmărit:" },
    { say: "medicul nu află dacă pacientul a ajuns la specialist, nici dacă scrisoarea s-a întors.", show: "medicul nu află dacă pacientul a ajuns la specialist, nici dacă scrisoarea s-a întors." },
  ] },
  { id: "s2-solutia", chunks: [
    { say: "CINC închide circuitul, de la biletul de trimitere la scrisoarea medicală.", show: "CINC închide circuitul, de la biletul de trimitere la scrisoarea medicală." },
    { say: "Fiecare trimitere e un punct pe buclă:", show: "Fiecare trimitere e un punct pe buclă:" },
    { say: "medicul vede imediat ce cere acțiune.", show: "medicul vede imediat ce cere acțiune." },
  ] },
  { id: "s3-rosu", chunks: [
    { say: "Doamna Ionescu, șaizeci și patru de ani, test fit pozitiv:", show: "Doamna Ionescu, 64 de ani, test FIT pozitiv:" },
    { say: "trimitere urgentă la gastroenterologie, neprogramată după paisprezece zile.", show: "trimitere urgentă la gastroenterologie, neprogramată după 14 zile." },
    { say: "CINC o marchează roșu.", show: "CINC o marchează roșu." },
  ] },
  { id: "s4-apel", chunks: [
    { say: "Cu un clic, un agent vocal AI sună pacienta.", show: "Cu un clic, un agent vocal AI sună pacienta." },
    { say: "Se prezintă ca asistent AI și nu dă sfaturi medicale.", show: "Se prezintă ca asistent AI și nu dă sfaturi medicale." },
    { say: "I s-a dat loc peste trei luni;", show: "I s-a dat loc peste trei luni;" },
    { say: "agentul găsește unul în cinci zile și o programează.", show: "agentul găsește unul în 5 zile și o programează." },
  ] },
  { id: "s5-programata", chunks: [
    { say: "Panoul se actualizează live:", show: "Panoul se actualizează live:" },
    { say: "trimiterea e programată, în urmărire.", show: "trimiterea e programată, în urmărire." },
  ] },
  { id: "s6-hl7", chunks: [
    { say: "Spitalul trimite mesajul H L șapte;", show: "Spitalul trimite mesajul HL7;" },
    { say: "CINC îl transformă în resurse fair", show: "CINC îl transformă în resurse FHIR" },
    { say: "și pregătește rezumatul: diagnostic nou, medicație schimbată.", show: "și pregătește rezumatul: diagnostic nou, medicație schimbată." },
  ] },
  { id: "s7-validare", chunks: [
    { say: "Medicul validează și circuitul se închide:", show: "Medicul validează și circuitul se închide:" },
    { say: "de la bilet la scrisoare, în douăzeci și una de zile.", show: "de la bilet la scrisoare, în 21 de zile." },
  ] },
  { id: "s8-audit", chunks: [
    { say: "Totul rămâne într-un jurnal de audit, legat prin hash.", show: "Totul rămâne într-un jurnal de audit, legat prin hash." },
  ] },
  { id: "s9-final", chunks: [
    { say: "CINC. Circuit închis pentru fiecare trimitere.", show: "CINC. Circuit închis pentru fiecare trimitere." },
  ] },
];
