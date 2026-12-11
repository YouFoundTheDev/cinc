/**
 * CNP-uri SINTETICE. Structura S AA LL ZZ JJ NNN C este respectată, dar cifra de
 * control este calculată corect și apoi ÎNCĂLCATĂ intenționat (+1 mod 10), deci
 * niciun CNP generat aici nu este valid și nu poate aparține unei persoane reale.
 */
const KEY = [2, 7, 9, 1, 4, 6, 3, 5, 8, 2, 7, 9];

export function checkDigit(first12: string): number {
  const sum = [...first12].reduce((acc, ch, i) => acc + Number(ch) * KEY[i], 0);
  const r = sum % 11;
  return r === 10 ? 1 : r;
}

export function isValidCnp(cnp: string): boolean {
  return /^\d{13}$/.test(cnp) && checkDigit(cnp.slice(0, 12)) === Number(cnp[12]);
}

export function syntheticCnp(sex: "F" | "M", birthDate: string, county: number, serial: number): string {
  const [y, m, d] = birthDate.split("-");
  const century = Number(y) >= 2000 ? (sex === "M" ? "5" : "6") : sex === "M" ? "1" : "2";
  const first12 =
    century + y.slice(2) + m + d + String(county).padStart(2, "0") + String(serial).padStart(3, "0");
  const bad = (checkDigit(first12) + 1) % 10;
  return first12 + bad;
}
