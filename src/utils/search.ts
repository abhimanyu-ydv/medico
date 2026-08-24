/**
 * Ranked fuzzy matching used by every autocomplete in the app.
 *
 * Designed for the counter: a chemist types 3–4 characters of a brand name
 * ("dolo", "azith", "pcm") and expects the right box first. We therefore rank
 * exact > prefix > word-start > substring > subsequence, and search the salt
 * composition too so "paracetamol" surfaces Dolo/Calpol/Crocin.
 */

export const normalise = (s: string): string =>
  s.toLowerCase().replace(/[^a-z0-9\s%./-]/g, '').replace(/\s+/g, ' ').trim();

/** Returns a score 0..1 (0 = no match). */
export function matchScore(query: string, target: string): number {
  if (!query) return 0;
  const q = normalise(query);
  const t = normalise(target);
  if (!q || !t) return 0;

  if (t === q) return 1;
  if (t.startsWith(q)) return 0.92 - Math.min(0.1, (t.length - q.length) / 200);

  // start of any word: "amox 500" matches "Novamox 500"
  const words = t.split(' ');
  for (let i = 1; i < words.length; i++) {
    if (words[i].startsWith(q)) return 0.8 - i * 0.01;
  }

  const idx = t.indexOf(q);
  if (idx > -1) return 0.66 - Math.min(0.15, idx / 100);

  // subsequence fallback tolerates typos/omissions: "azthr" → "azithral"
  let qi = 0;
  let gaps = 0;
  let lastHit = -1;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      if (lastHit >= 0) gaps += ti - lastHit - 1;
      lastHit = ti;
      qi++;
    }
  }
  if (qi === q.length && q.length >= 3) {
    return Math.max(0.2, 0.5 - gaps * 0.02);
  }
  return 0;
}

export type Searchable = {
  name: string;
  composition?: string;
  manufacturer?: string;
  barcode?: string;
  aliases?: string[];
  form?: string;
  category?: string;
};

/**
 * What a customer asks for versus what the catalogue calls it.
 *
 * Nobody at the counter says "suspension" — they ask for a syrup, a liquid, a
 * tube, an ointment. Without this the search only ever matches brand names, and
 * since tablets are what people know by brand, everything else stays invisible.
 */
const FORM_WORDS: Record<string, string[]> = {
  tablet: ['tablet'],
  tab: ['tablet'],
  tabs: ['tablet'],
  strip: ['tablet', 'capsule'],
  capsule: ['capsule'],
  cap: ['capsule'],
  caps: ['capsule'],
  liquid: ['syrup', 'suspension', 'drops', 'lotion'],
  syrup: ['syrup', 'suspension'],
  syp: ['syrup', 'suspension'],
  bottle: ['syrup', 'suspension', 'lotion'],
  suspension: ['suspension', 'syrup'],
  susp: ['suspension', 'syrup'],
  tonic: ['syrup'],
  tube: ['tube', 'cream', 'ointment', 'gel'],
  cream: ['cream', 'tube'],
  ointment: ['ointment', 'tube'],
  gel: ['gel', 'tube'],
  drops: ['drops'],
  drop: ['drops'],
  injection: ['injection'],
  inj: ['injection'],
  vial: ['injection'],
  ampoule: ['injection'],
  spray: ['spray'],
  inhaler: ['inhaler'],
  puff: ['inhaler'],
  sachet: ['sachet', 'powder'],
  powder: ['powder', 'sachet'],
  lotion: ['lotion'],
  soap: ['soap'],
  device: ['device'],
  kit: ['kit'],
};

/** How well the query describes the *kind* of product, not its brand. */
export function typeScore(query: string, p: Searchable): number {
  const q = normalise(query);
  if (!q || (!p.form && !p.category)) return 0;

  let best = p.form ? matchScore(q, p.form) : 0;
  for (const word of q.split(' ')) {
    if (p.form && (FORM_WORDS[word] ?? []).includes(p.form)) best = Math.max(best, 0.9);
    if (p.category && matchScore(word, p.category) >= 0.9) best = Math.max(best, 0.7);
  }
  return best;
}

/** Weighted score across all the fields a chemist might type. */
export function scoreProduct(query: string, p: Searchable): number {
  const q = normalise(query);
  if (!q) return 0;
  if (p.barcode && p.barcode === query.trim()) return 1;

  const scores = [
    matchScore(q, p.name) * 1.0,
    (p.composition ? matchScore(q, p.composition) : 0) * 0.82,
    ...(p.aliases ?? []).map((a) => matchScore(q, a) * 0.9),
    (p.manufacturer ? matchScore(q, p.manufacturer) : 0) * 0.45,
  ];
  const text = Math.max(...scores);
  // deliberately weak: a brand-name hit must always outrank "it's a syrup"
  const type = typeScore(q, p) * 0.6;
  // "cough syrup" — one word names the medicine, the other names its form
  return text > 0 && type > 0 ? Math.min(1, Math.max(text, type) + 0.1) : Math.max(text, type);
}

export function rank<T extends Searchable>(query: string, items: T[], limit = 12, min = 0.2): T[] {
  if (!query.trim()) return [];
  return items
    .map((item) => ({ item, score: scoreProduct(query, item) }))
    .filter((r) => r.score >= min)
    .sort((a, b) => b.score - a.score || a.item.name.length - b.item.name.length)
    .slice(0, limit)
    .map((r) => r.item);
}

/** Generic contains-filter for list screens (inventory, patients, bills). */
export function contains(query: string, ...fields: (string | number | undefined | null)[]): boolean {
  const q = normalise(query);
  if (!q) return true;
  return fields.some((f) => f != null && normalise(String(f)).includes(q));
}

/** Which field a query actually hit — shown in the dropdown so the chemist
 * understands why a brand name came back for a salt they typed. */
export type MatchField = 'name' | 'salt' | 'alias' | 'barcode' | 'brand' | 'type';

export function matchField(query: string, p: Searchable): MatchField | null {
  const q = normalise(query);
  if (!q) return null;
  if (p.barcode && p.barcode === query.trim()) return 'barcode';

  const candidates: [MatchField, number][] = [
    ['name', matchScore(q, p.name)],
    ['salt', p.composition ? matchScore(q, p.composition) : 0],
    ['alias', Math.max(0, ...(p.aliases ?? []).map((a) => matchScore(q, a)))],
    ['brand', p.manufacturer ? matchScore(q, p.manufacturer) : 0],
    ['type', typeScore(q, p)],
  ];
  candidates.sort((a, b) => b[1] - a[1]);
  return candidates[0][1] > 0 ? candidates[0][0] : null;
}

export const MATCH_LABEL: Record<MatchField, string> = {
  name: 'name',
  salt: 'salt',
  alias: 'common name',
  barcode: 'barcode',
  brand: 'manufacturer',
  type: 'type',
};

/**
 * Span of `target` to highlight for `query`, in the ORIGINAL string's indices.
 *
 * Deliberately a plain case-insensitive substring hit: `normalise` rewrites the
 * string, so its indices cannot be mapped back safely. Subsequence matches
 * ("azthr" -> "azithral") return null and simply go un-highlighted rather than
 * risk marking the wrong characters.
 */
export function highlightSpan(query: string, target: string): { start: number; end: number } | null {
  const q = query.trim().toLowerCase();
  if (!q || !target) return null;
  const i = target.toLowerCase().indexOf(q);
  return i < 0 ? null : { start: i, end: i + q.length };
}
