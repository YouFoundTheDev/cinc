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
    { say: "Din două mii douăzeci și șapte, trimiterile devin electronice.", show: "Din 2027, trimiterile devin electronice." },
    { say: "Dar electronic nu înseamnă urmărit:", show: "Dar electronic nu înseamnă urmărit:" },
    { say: "medicul nu află dacă pacientul a ajuns la specialist, nici dacă s-a întors scrisoarea.", show: "medicul nu află dacă pacientul a ajuns la specialist, nici dacă s-a întors scrisoarea." },
  ] },
  { id: "s2-solutia", chunks: [
    { say: "Aplicația Cinc închide circuitul, de la bilet până la scrisoarea medicală.", show: "CINC închide circuitul, de la bilet până la scrisoarea medicală." },
  ] },
  { id: "s3-rosu", chunks: [
    { say: "Doamna Ionescu, șaizeci și patru de ani, are un test pozitiv la screening.", show: "Doamna Ionescu, 64 de ani, are un test pozitiv la screening." },
    { say: "Trimiterea ei urgentă nu are programare de paisprezece zile.", show: "Trimiterea ei urgentă nu are programare de 14 zile." },
    { say: "Aplicația o marchează roșu.", show: "CINC o marchează roșu." },
  ] },
  { id: "s4-apel", chunks: [
    { say: "Cu un clic, un agent vocal o sună pe pacientă.", show: "Cu un clic, un agent vocal o sună pe pacientă." },
    { say: "Se prezintă ca asistent artificial și nu dă sfaturi medicale.", show: "Se prezintă ca asistent AI și nu dă sfaturi medicale." },
    { say: "Doamna are loc abia peste trei luni;", show: "Doamna are loc abia peste trei luni;" },
    { say: "agentul îi găsește unul în cinci zile și o programează.", show: "agentul îi găsește unul în 5 zile și o programează." },
  ] },
  { id: "s5-programata", chunks: [
    { say: "Panoul se schimbă pe loc: trimiterea este programată.", show: "Panoul se schimbă pe loc: trimiterea este programată." },
  ] },
  { id: "s6-hl7", chunks: [
    { say: "După consult, spitalul trimite mesajul H L șapte.", show: "După consult, spitalul trimite mesajul HL7." },
    { say: "Aplicația îl transformă în resurse fair", show: "CINC îl transformă în resurse FHIR" },
    { say: "și pregătește rezumatul: ce diagnostic nou a apărut și ce medicamente s-au schimbat.", show: "și pregătește rezumatul: ce diagnostic nou a apărut și ce medicamente s-au schimbat." },
  ] },
  { id: "s7-validare", chunks: [
    { say: "Medicul validează,", show: "Medicul validează," },
    { say: "iar circuitul se închide, în douăzeci și una de zile.", show: "iar circuitul se închide, în 21 de zile." },
  ] },
  { id: "s8-extra", chunks: [
    { say: "Predările agentului, indicatorii pe loc", show: "Predările agentului, indicatorii pe loc" },
    { say: "și un jurnal de audit legat prin hash.", show: "și un jurnal de audit legat prin hash." },
  ] },
  { id: "s9-final", chunks: [
    { say: "Cinc. Circuit închis pentru fiecare trimitere.", show: "CINC. Circuit închis pentru fiecare trimitere." },
  ] },
];
