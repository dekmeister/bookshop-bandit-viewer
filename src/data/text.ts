/** Text normalisation for search and grouping, and ISBN helpers. */

/** Lower-case, strip accents, drop apostrophes, turn other punctuation into spaces. */
export function fold(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’ʼ`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function tokens(s: string): string[] {
  const f = fold(s);
  return f ? f.split(' ') : [];
}

const ARTICLES = /^(the|a|an)\s+/i;

/** Sort key for titles: folded, leading English article dropped. */
export function titleSortKey(title: string): string {
  return fold(title).replace(ARTICLES, '');
}

/** Grouping letter for a sort key: A–Z, or "#" for anything else. */
export function groupLetter(key: string): string {
  const c = key.charAt(0).toUpperCase();
  return c >= 'A' && c <= 'Z' ? c : '#';
}

export function isbn10to13(isbn10: string): string | null {
  if (!/^\d{9}[\dX]$/i.test(isbn10)) return null;
  const core = '978' + isbn10.slice(0, 9);
  return core + ean13CheckDigit(core);
}

function ean13CheckDigit(first12: string): string {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(first12[i]) * (i % 2 ? 3 : 1);
  return String((10 - (sum % 10)) % 10);
}

export function validEan13(code: string): boolean {
  return /^\d{13}$/.test(code) && ean13CheckDigit(code.slice(0, 12)) === code[12];
}

function validIsbn10(code: string): boolean {
  if (!/^\d{9}[\dX]$/i.test(code)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const d = code[i].toUpperCase() === 'X' ? 10 : Number(code[i]);
    sum += d * (10 - i);
  }
  return sum % 11 === 0;
}

/**
 * If the text is a complete ISBN (10 or 13, hyphens and spaces allowed),
 * return it as ISBN-13; otherwise null. Typed and scanned ISBNs are exact
 * lookups, never fuzzy.
 */
export function asIsbn13(text: string): string | null {
  const s = text.replace(/[\s-]/g, '');
  if (/^97[89]\d{10}$/.test(s)) return validEan13(s) ? s : null;
  if (validIsbn10(s)) return isbn10to13(s.toUpperCase());
  return null;
}

/** Bookland EAN-13 (978/979 prefix, valid check digit): the barcode on a book. */
export function isBooklandEan(code: string): boolean {
  return /^97[89]/.test(code) && validEan13(code);
}

/** FNV-1a, 32-bit: a stable small hash for picking a placeholder tint. */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Damerau–Levenshtein (optimal string alignment) distance, capped at max+1. */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev2: number[] = new Array(b.length + 1).fill(0);
  let prev: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, prev2[j - 2] + 1);
      }
      cur.push(v);
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    prev2.splice(0, prev2.length, ...prev);
    prev = cur;
  }
  return prev[b.length];
}
