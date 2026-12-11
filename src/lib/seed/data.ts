import type { MedicationEntry } from "../db/schema";

/** DATE SINTETICE. Nume și situații inventate; fără legătură cu persoane reale. */

export const CABINET = {
  name: "Cabinet Medicină de Familie Dr. Dumitrescu",
  doctorId: "dr-dumitrescu",
  doctorName: "Dr. Mihaela Dumitrescu",
  nurseName: "As. Cristina Rusu",
  city: "București",
};

export const SPECIALTIES = [
  "Gastroenterologie", "Cardiologie", "Oncologie", "Endocrinologie", "Neurologie", "ORL",
  "Oftalmologie", "Ortopedie", "Dermatologie", "Urologie", "Pneumologie", "Reumatologie",
  "Ginecologie", "Nefrologie",
] as const;

const M = {
  amlodipina: { name: "Amlodipină", dose: "5 mg", schedule: "1 comprimat dimineața" },
  perindopril: { name: "Perindopril", dose: "5 mg", schedule: "1 comprimat dimineața" },
  metformin: { name: "Metformin", dose: "1000 mg", schedule: "de 2 ori pe zi, cu mesele" },
  atorva: { name: "Atorvastatină", dose: "20 mg", schedule: "1 comprimat seara" },
  levo: { name: "Levotiroxină", dose: "50 µg", schedule: "dimineața, pe stomacul gol" },
  aspirina: { name: "Aspirină", dose: "75 mg", schedule: "1 comprimat la prânz" },
  bisoprolol: { name: "Bisoprolol", dose: "5 mg", schedule: "1 comprimat dimineața" },
  furosemid: { name: "Furosemid", dose: "40 mg", schedule: "1 comprimat dimineața" },
  salbutamol: { name: "Salbutamol", dose: "100 µg", schedule: "spray, la nevoie" },
  budesonid: { name: "Budesonid", dose: "200 µg", schedule: "de 2 ori pe zi" },
  paracetamol: { name: "Paracetamol", dose: "500 mg", schedule: "la nevoie, max. 3/zi" },
  omeprazol: { name: "Omeprazol", dose: "20 mg", schedule: "1 capsulă dimineața" },
} satisfies Record<string, MedicationEntry>;

type Profile = { conditions: string[]; meds: MedicationEntry[] };
const P: Record<string, Profile> = {
  hta: { conditions: ["Hipertensiune arterială"], meds: [M.amlodipina, M.perindopril] },
  dz: { conditions: ["Diabet zaharat tip 2"], meds: [M.metformin] },
  htaDz: { conditions: ["Hipertensiune arterială", "Diabet zaharat tip 2"], meds: [M.perindopril, M.metformin, M.atorva] },
  dislip: { conditions: ["Dislipidemie"], meds: [M.atorva] },
  tiroida: { conditions: ["Hipotiroidism"], meds: [M.levo] },
  astm: { conditions: ["Astm bronșic"], meds: [M.salbutamol, M.budesonid] },
  ic: { conditions: ["Insuficiență cardiacă"], meds: [M.bisoprolol, M.furosemid, M.aspirina] },
  artroza: { conditions: ["Gonartroză"], meds: [M.paracetamol] },
  gastrita: { conditions: ["Gastrită cronică"], meds: [M.omeprazol] },
  sanatos: { conditions: [], meds: [] },
  elena: { conditions: ["Hipertensiune arterială", "Diabet zaharat tip 2"], meds: [M.perindopril, M.metformin, M.atorva, M.aspirina] },
};

export type PatientSeed = {
  id: string; lastName: string; firstName: string; sex: "F" | "M"; birthDate: string;
  city: string; profile: keyof typeof P; conditions: string[]; meds: MedicationEntry[];
};

// [nume, prenume, sex, data nașterii, oraș, profil]
const RAW: [string, string, "F" | "M", string, string, keyof typeof P][] = [
  ["Ionescu", "Elena", "F", "1962-03-14", "București", "elena"],
  ["Popescu", "Maria", "F", "1951-07-02", "București", "hta"],
  ["Popa", "Gheorghe", "M", "1948-11-23", "Voluntari", "ic"],
  ["Constantinescu", "Ion", "M", "1957-01-30", "București", "htaDz"],
  ["Dumitru", "Ana", "F", "1969-05-18", "Popești-Leordeni", "tiroida"],
  ["Stan", "Vasile", "M", "1944-09-09", "București", "ic"],
  ["Gheorghe", "Florica", "F", "1955-12-04", "Chiajna", "artroza"],
  ["Marin", "Nicolae", "M", "1960-04-27", "București", "dz"],
  ["Radu", "Ioana", "F", "1975-08-15", "București", "astm"],
  ["Matei", "Constantin", "M", "1952-02-11", "Bragadiru", "hta"],
  ["Stoica", "Mihai", "M", "1966-06-21", "București", "dislip"],
  ["Diaconu", "Rodica", "F", "1949-10-05", "București", "hta"],
  ["Neagu", "Petre", "M", "1958-03-08", "Otopeni", "gastrita"],
  ["Barbu", "Aurelia", "F", "1946-01-19", "București", "artroza"],
  ["Lungu", "Dan", "M", "1981-09-30", "București", "sanatos"],
  ["Tudor", "Cristina", "F", "1972-11-12", "Voluntari", "tiroida"],
  ["Dobre", "Victor", "M", "1954-05-25", "București", "htaDz"],
  ["Sandu", "Carmen", "F", "1968-02-02", "București", "dz"],
  ["Munteanu", "Alexandru", "M", "1990-07-14", "București", "astm"],
  ["Ilie", "Georgeta", "F", "1943-08-28", "Chitila", "ic"],
  ["Preda", "Sorin", "M", "1963-12-17", "București", "dislip"],
  ["Anghel", "Luminița", "F", "1959-06-06", "București", "hta"],
  ["Cristea", "Emil", "M", "1950-03-22", "Măgurele", "artroza"],
  ["Voicu", "Doina", "F", "1971-10-10", "București", "gastrita"],
  ["Moldovan", "Teodor", "M", "1956-09-01", "București", "dz"],
  ["Ene", "Silvia", "F", "1984-04-04", "Pantelimon", "sanatos"],
  ["Mocanu", "Radu", "M", "1947-12-29", "București", "ic"],
  ["Pavel", "Mariana", "F", "1961-07-19", "București", "hta"],
  ["Nistor", "Ștefan", "M", "1953-01-07", "Buftea", "htaDz"],
  ["Rusu", "Viorica", "F", "1945-05-13", "București", "artroza"],
  ["Șerban", "Costel", "M", "1970-11-26", "București", "dislip"],
  ["Toma", "Lenuța", "F", "1950-09-16", "Jilava", "hta"],
  ["Zaharia", "Adrian", "M", "1978-02-23", "București", "sanatos"],
  ["Baciu", "Eugenia", "F", "1957-08-08", "București", "tiroida"],
  ["Ciobanu", "Iulian", "M", "1965-10-31", "Voluntari", "dz"],
  ["Dragomir", "Paula", "F", "1974-03-03", "București", "astm"],
  ["Enache", "Marius", "M", "1959-12-12", "București", "hta"],
  ["Oprea", "Steluța", "F", "1948-06-24", "Popești-Leordeni", "ic"],
  ["Savu", "Claudiu", "M", "1986-01-15", "București", "sanatos"],
  ["Zamfir", "Nina", "F", "1953-04-20", "București", "gastrita"],
];

export const PATIENTS: PatientSeed[] = RAW.map(([lastName, firstName, sex, birthDate, city, profile], i) => ({
  id: `p-${String(i + 1).padStart(3, "0")}`,
  lastName, firstName, sex, birthDate, city, profile,
  conditions: P[profile].conditions,
  meds: P[profile].meds,
}));

/**
 * Trimiteri. `ago` = zile în urmă față de ziua 0 a demo-ului (momentul reset-ului).
 * `sched` = zile de la ziua 0 până la programare (pozitiv = viitor), `perf` = zile când s-a efectuat.
 */
export type ReferralSeed = {
  patient: number; // index 1-based în PATIENTS
  specialty: (typeof SPECIALTIES)[number];
  priority: "normala" | "urgenta" | "oncologica";
  reason: string;
  ago: number;
  state: "emisa" | "programata" | "efectuata" | "scrisoare_primita" | "expirata" | "blocata";
  sched?: number; perf?: number; letter?: number;
  place?: string; blocked?: string; barrier?: string; barrierNote?: string;
};

export const REFERRALS: ReferralSeed[] = [
  // ——— Scenariul demo: dna Elena Ionescu ———
  { patient: 1, specialty: "Gastroenterologie", priority: "urgenta", ago: 0, state: "emisa",
    reason: "Test FIT pozitiv la screeningul colorectal; colonoscopie diagnostică" },

  // ——— În curs, neprogramate ———
  { patient: 4, specialty: "Cardiologie", priority: "normala", ago: 6, state: "emisa", reason: "Dispnee de efort, evaluare cardiologică" },
  { patient: 9, specialty: "Pneumologie", priority: "normala", ago: 3, state: "emisa", reason: "Tuse cronică > 8 săptămâni" },
  { patient: 12, specialty: "Oftalmologie", priority: "normala", ago: 26, state: "emisa", reason: "Scăderea acuității vizuale, control fund de ochi",
    barrier: "listă de așteptare", barrierNote: "Prima dată liberă peste 6 săptămâni" },
  { patient: 17, specialty: "Endocrinologie", priority: "normala", ago: 8, state: "emisa", reason: "Diabet dezechilibrat, HbA1c 9,1%" },
  { patient: 22, specialty: "Ortopedie", priority: "normala", ago: 4, state: "emisa", reason: "Gonartroză bilaterală, evaluare ortopedică" },
  { patient: 26, specialty: "Dermatologie", priority: "normala", ago: 2, state: "emisa", reason: "Nev pigmentar cu modificări de formă" },
  { patient: 31, specialty: "Urologie", priority: "normala", ago: 5, state: "emisa", reason: "Simptome urinare obstructive, PSA crescut" },
  { patient: 36, specialty: "Neurologie", priority: "normala", ago: 1, state: "emisa", reason: "Cefalee recurentă, amețeli" },

  // ——— Programate ———
  { patient: 3, specialty: "Cardiologie", priority: "urgenta", ago: 9, state: "programata", sched: 6, place: "Ambulatoriul Clinic Central",
    reason: "Insuficiență cardiacă, agravare recentă a edemelor" },
  { patient: 7, specialty: "Reumatologie", priority: "normala", ago: 12, state: "programata", sched: 11, place: "Centrul Medical Ardeal",
    reason: "Dureri articulare inflamatorii la mâini" },
  { patient: 14, specialty: "Ortopedie", priority: "normala", ago: 15, state: "programata", sched: 3, place: "Ambulatoriul Clinic Central",
    reason: "Coxartroză dreaptă" },
  { patient: 19, specialty: "Pneumologie", priority: "normala", ago: 7, state: "programata", sched: 9, place: "Centrul Medical Ardeal",
    reason: "Astm necontrolat, spirometrie" },
  { patient: 24, specialty: "Gastroenterologie", priority: "oncologica", ago: 11, state: "programata", sched: 2, place: "Ambulatoriul Clinic Central",
    reason: "Anemie feriprivă, suspiciune neoplasm digestiv" },
  { patient: 33, specialty: "Endocrinologie", priority: "normala", ago: 10, state: "programata", sched: 8, place: "Policlinica Nord",
    reason: "Nodul tiroidian descoperit ecografic" },

  // ——— Efectuate, scrisoarea încă lipsește ———
  { patient: 6, specialty: "Cardiologie", priority: "normala", ago: 24, state: "efectuata", sched: -13, perf: -12, place: "Ambulatoriul Clinic Central",
    reason: "Control cardiologic periodic" },
  { patient: 16, specialty: "Endocrinologie", priority: "normala", ago: 18, state: "efectuata", sched: -5, perf: -4, place: "Policlinica Nord",
    reason: "Hipotiroidism, ajustare tratament" },
  { patient: 28, specialty: "Oncologie", priority: "oncologica", ago: 20, state: "efectuata", sched: -7, perf: -6, place: "Institutul Oncologic Metropolitan",
    reason: "Nodul sân BI-RADS 4, consult oncologic" },

  // ——— Circuit închis ———
  { patient: 2, specialty: "Cardiologie", priority: "normala", ago: 62, state: "scrisoare_primita", sched: -50, perf: -48, letter: -42, place: "Ambulatoriul Clinic Central", reason: "HTA rezistentă la tratament" },
  { patient: 5, specialty: "Endocrinologie", priority: "normala", ago: 70, state: "scrisoare_primita", sched: -55, perf: -53, letter: -46, place: "Policlinica Nord", reason: "Hipotiroidism, evaluare" },
  { patient: 8, specialty: "Oftalmologie", priority: "normala", ago: 58, state: "scrisoare_primita", sched: -40, perf: -39, letter: -33, place: "Centrul Medical Ardeal", reason: "Retinopatie diabetică, control" },
  { patient: 10, specialty: "Urologie", priority: "normala", ago: 80, state: "scrisoare_primita", sched: -60, perf: -58, letter: -50, place: "Ambulatoriul Clinic Central", reason: "Hematurie microscopică" },
  { patient: 13, specialty: "Gastroenterologie", priority: "normala", ago: 66, state: "scrisoare_primita", sched: -48, perf: -47, letter: -40, place: "Ambulatoriul Clinic Central", reason: "Dispepsie persistentă, endoscopie digestivă superioară" },
  { patient: 15, specialty: "ORL", priority: "normala", ago: 45, state: "scrisoare_primita", sched: -35, perf: -34, letter: -30, place: "Policlinica Nord", reason: "Hipoacuzie, audiogramă" },
  { patient: 18, specialty: "Nefrologie", priority: "normala", ago: 75, state: "scrisoare_primita", sched: -52, perf: -50, letter: -41, place: "Centrul Medical Ardeal", reason: "Scădere de filtrare glomerulară" },
  { patient: 20, specialty: "Cardiologie", priority: "urgenta", ago: 50, state: "scrisoare_primita", sched: -46, perf: -45, letter: -38, place: "Ambulatoriul Clinic Central", reason: "Palpitații, FiA paroxistică" },
  { patient: 21, specialty: "Dermatologie", priority: "normala", ago: 55, state: "scrisoare_primita", sched: -44, perf: -43, letter: -37, place: "Policlinica Nord", reason: "Dermatită cronică" },
  { patient: 23, specialty: "Reumatologie", priority: "normala", ago: 85, state: "scrisoare_primita", sched: -63, perf: -62, letter: -55, place: "Centrul Medical Ardeal", reason: "Artrită, evaluare" },
  { patient: 25, specialty: "Oncologie", priority: "oncologica", ago: 90, state: "scrisoare_primita", sched: -80, perf: -79, letter: -72, place: "Institutul Oncologic Metropolitan", reason: "Mamografie suspectă, consult oncologic" },
  { patient: 27, specialty: "Neurologie", priority: "normala", ago: 60, state: "scrisoare_primita", sched: -45, perf: -44, letter: -36, place: "Ambulatoriul Clinic Central", reason: "Parestezii membre inferioare" },
  { patient: 29, specialty: "Pneumologie", priority: "normala", ago: 48, state: "scrisoare_primita", sched: -36, perf: -35, letter: -29, place: "Centrul Medical Ardeal", reason: "BPOC, control spirometrie" },
  { patient: 30, specialty: "Ortopedie", priority: "normala", ago: 72, state: "scrisoare_primita", sched: -54, perf: -52, letter: -47, place: "Policlinica Nord", reason: "Gonartroză, infiltrații" },

  // ——— Expirate / blocate ———
  { patient: 32, specialty: "Oftalmologie", priority: "normala", ago: 41, state: "expirata", reason: "Control oftalmologic, glaucom suspectat",
    barrier: "transport", barrierNote: "Nu are cine să o însoțească" },
  { patient: 34, specialty: "Urologie", priority: "normala", ago: 38, state: "expirata", reason: "Litiază renală, control",
    barrier: "cost", barrierNote: "Nu și-a permis deplasarea" },
  { patient: 35, specialty: "Gastroenterologie", priority: "normala", ago: 14, state: "blocata", reason: "Reflux gastroesofagian refractar",
    blocked: "Pacient internat în alt serviciu; trimiterea se reia la externare" },
  { patient: 37, specialty: "Cardiologie", priority: "normala", ago: 9, state: "blocata", reason: "Evaluare preoperatorie",
    blocked: "Telefon inexistent; pacientul nu a putut fi contactat" },
];

export const SLOT_PLACES = [
  "Ambulatoriul Clinic Central", "Centrul Medical Ardeal", "Policlinica Nord", "Institutul Oncologic Metropolitan",
];
export const SLOT_DOCTORS: Record<string, string[]> = {
  Gastroenterologie: ["Dr. Radu Păun", "Dr. Ioana Vlad", "Dr. Sorin Câmpeanu"],
  Cardiologie: ["Dr. Alina Mareș", "Dr. Cezar Boboc"],
  Oncologie: ["Dr. Teodora Lazăr", "Dr. Andrei Mitu"],
  Endocrinologie: ["Dr. Monica Iacob"],
  Neurologie: ["Dr. Bogdan Sima"],
  ORL: ["Dr. Valentin Ursu"],
  Oftalmologie: ["Dr. Raluca Zota"],
  Ortopedie: ["Dr. Lucian Pătrașcu"],
  Dermatologie: ["Dr. Adriana Cojocaru"],
  Urologie: ["Dr. Fănel Tănase"],
  Pneumologie: ["Dr. Livia Dinu"],
  Reumatologie: ["Dr. Ștefana Roman"],
  Ginecologie: ["Dr. Oana Brătescu"],
  Nefrologie: ["Dr. Mircea Albu"],
};
