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
    { say: "Dar electronic nu înseamnă și urmărit.", show: "Dar electronic nu înseamnă și urmărit." },
    { say: "Medicul de familie nu află dacă pacientul a ajuns la specialist, nici dacă s-a întors scrisoarea medicală.", show: "Medicul de familie nu află dacă pacientul a ajuns la specialist, nici dacă s-a întors scrisoarea medicală." },
  ] },
  { id: "s2-solutia", chunks: [
    { say: "Aplicația Cinc închide circuitul, de la biletul de trimitere până la scrisoarea medicală.", show: "Aplicația CINC închide circuitul, de la biletul de trimitere până la scrisoarea medicală." },
    { say: "Fiecare trimitere devine un punct pe buclă,", show: "Fiecare trimitere devine un punct pe buclă," },
    { say: "iar medicul vede imediat unde trebuie să acționeze.", show: "iar medicul vede imediat unde trebuie să acționeze." },
  ] },
  { id: "s3-rosu", chunks: [
    { say: "Doamna Ionescu, șaizeci și patru de ani, are un test fit pozitiv.", show: "Doamna Ionescu, 64 de ani, are un test FIT pozitiv." },
    { say: "Trimiterea ei urgentă, la gastroenterologie, nu are programare nici după paisprezece zile.", show: "Trimiterea ei urgentă, la gastroenterologie, nu are programare nici după 14 zile." },
    { say: "Aplicația o marchează roșu.", show: "Aplicația o marchează roșu." },
  ] },
  { id: "s4-apel", chunks: [
    { say: "Cu un singur clic, un agent vocal AI o sună pe pacientă.", show: "Cu un singur clic, un agent vocal AI o sună pe pacientă." },
    { say: "Se prezintă ca asistent AI și nu dă niciodată sfaturi medicale.", show: "Se prezintă ca asistent AI și nu dă niciodată sfaturi medicale." },
    { say: "Doamna spune că a primit loc abia peste trei luni,", show: "Doamna spune că a primit loc abia peste trei luni," },
    { say: "așa că agentul îi găsește un loc în cinci zile și o programează.", show: "așa că agentul îi găsește un loc în 5 zile și o programează." },
  ] },
  { id: "s5-programata", chunks: [
    { say: "Panoul se actualizează live.", show: "Panoul se actualizează live." },
    { say: "Trimiterea este programată și rămâne în urmărire.", show: "Trimiterea este programată și rămâne în urmărire." },
  ] },
  { id: "s6-hl7", chunks: [
    { say: "După consult, spitalul trimite mesajul H L șapte.", show: "După consult, spitalul trimite mesajul HL7." },
    { say: "Sistemul îl transformă în resurse fair", show: "Sistemul îl transformă în resurse FHIR" },
    { say: "și pregătește un rezumat: ce diagnostic nou a apărut și ce medicamente s-au schimbat.", show: "și pregătește un rezumat: ce diagnostic nou a apărut și ce medicamente s-au schimbat." },
  ] },
  { id: "s7-validare", chunks: [
    { say: "Medicul validează, iar circuitul se închide:", show: "Medicul validează, iar circuitul se închide:" },
    { say: "de la bilet până la scrisoare, în douăzeci și una de zile.", show: "de la bilet până la scrisoare, în 21 de zile." },
  ] },
  { id: "s8-audit", chunks: [
    { say: "Totul rămâne într-un jurnal de audit,", show: "Totul rămâne într-un jurnal de audit," },
    { say: "legat prin hash, ca să nu poată fi modificat pe ascuns.", show: "legat prin hash, ca să nu poată fi modificat pe ascuns." },
  ] },
  { id: "s9-final", chunks: [
    { say: "Cinc. Circuit închis pentru fiecare trimitere.", show: "CINC. Circuit închis pentru fiecare trimitere." },
  ] },
];
