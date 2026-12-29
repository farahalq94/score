import { nameKey } from "./games";

/** What people type, made comparable: spelling variants, case and Arabic digits. */
export const searchTerms = (q: string) =>
  nameKey(q)
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[،,]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

const cache = new Map<string, Set<string>>();

/** Every way to write a day ("2026-12-28"): 28, 28/12, December, dec, ديسمبر, Monday, الاثنين… */
function dayWords(day: string): Set<string> {
  const known = cache.get(day);
  if (known) return known;
  const at = new Date(`${day}T12:00:00`);
  const [y, m, d] = day.split("-").map(Number);
  const words = new Set([day, String(y), String(d), `${d}/${m}`, `${d}/${m}/${y}`, `${d}/${m}/${y % 100}`]);
  for (const loc of ["en-GB", "ar-KW-u-nu-latn"])
    for (const opts of [{ weekday: "long" }, { month: "long" }] as const) {
      const w = nameKey(new Intl.DateTimeFormat(loc, opts).format(at));
      words.add(w);
      if (w.startsWith("ال")) words.add(w.slice(2));
    }
  cache.set(day, words);
  return words;
}

/** Numbers must match exactly (2 isn't 28); names match from their first letters. */
export function dayHas(day: string, term: string): boolean {
  const words = dayWords(day);
  if (/^\d/.test(term)) {
    const plain = /^\d{4}-/.test(term) ? term : term.replace(/[-.]/g, "/").split("/").map((n) => n.replace(/^0+(?=\d)/, "")).join("/");
    return words.has(plain);
  }
  return term.length > 1 && [...words].some((w) => w.startsWith(term));
}
