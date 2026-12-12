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
    { say: "Dar electronic nu înseamnă și urmărit:", show: "Dar electronic nu înseamnă și urmărit:" },
    { say: "medicul nu află dacă pacientul a ajuns la specialist, nici dacă s-a întors scrisoarea.", show: "medicul nu află dacă pacientul a ajuns la specialist, nici dacă s-a întors scrisoarea." },
  ] },
  { id: "s2-solutia", chunks: [
    { say: "Aplicația Cinc închide circuitul, de la biletul de trimitere până la scrisoarea medicală,", show: "Aplicația CINC închide circuitul, de la biletul de trimitere până la scrisoarea medicală," },
    { say: "iar medicul vede imediat unde trebuie să acționeze.", show: "iar medicul vede imediat unde trebuie să acționeze." },
  ] },
  { id: "s3-rosu", chunks: [
    { say: "Doamna Ionescu, șaizeci și patru de ani, are un test fit pozitiv,", show: "Doamna Ionescu, 64 de ani, are un test FIT pozitiv," },
    { say: "iar trimiterea ei urgentă nu are programare după paisprezece zile.", show: "iar trimiterea ei urgentă nu are programare după 14 zile." },
    { say: "Aplicația o marchează roșu.", show: "Aplicația o marchează roșu." },
  ] },
  { id: "s4-apel", chunks: [
    { say: "Cu un clic, un agent vocal AI o sună pe pacientă.", show: "Cu un clic, un agent vocal AI o sună pe pacientă." },
    { say: "Se prezintă ca asistent AI și nu dă sfaturi medicale.", show: "Se prezintă ca asistent AI și nu dă sfaturi medicale." },
    { say: "Doamna are loc abia peste trei luni,", show: "Doamna are loc abia peste trei luni," },
    { say: "așa că agentul îi găsește unul în cinci zile și o programează.", show: "așa că agentul îi găsește unul în 5 zile și o programează." },
  ] },
  { id: "s5-programata", chunks: [
    { say: "Panoul se actualizează live:", show: "Panoul se actualizează live:" },
    { say: "trimiterea este programată.", show: "trimiterea este programată." },
  ] },
  { id: "s6-hl7", chunks: [
    { say: "După consult, spitalul trimite mesajul H L șapte.", show: "După consult, spitalul trimite mesajul HL7." },
    { say: "Sistemul îl transformă în resurse fair", show: "Sistemul îl transformă în resurse FHIR" },
    { say: "și pregătește rezumatul: ce diagnostic nou a apărut și ce medicamente s-au schimbat.", show: "și pregătește rezumatul: ce diagnostic nou a apărut și ce medicamente s-au schimbat." },
  ] },
  { id: "s7-validare", chunks: [
    { say: "Medicul validează, iar circuitul se închide,", show: "Medicul validează, iar circuitul se închide," },
    { say: "în douăzeci și una de zile.", show: "în 21 de zile." },
  ] },
  { id: "s8-audit", chunks: [
    { say: "Totul rămâne într-un jurnal de audit, legat prin hash.", show: "Totul rămâne într-un jurnal de audit, legat prin hash." },
  ] },
  { id: "s9-final", chunks: [
    { say: "Cinc. Circuit închis pentru fiecare trimitere.", show: "CINC. Circuit închis pentru fiecare trimitere." },
  ] },
];
