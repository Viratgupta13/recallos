// Text preprocessing for the classical NLP layer: tokenizing, stop-word removal
// and a light suffix-stripping stemmer, so "schedule / scheduling / scheduler"
// or "reliable / reliability" reduce to the same term.

export const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'are', 'was', 'were', 'use', 'used', 'using', 'its',
  'from', 'into', 'than', 'then', 'them', 'they', 'their', 'there', 'these', 'those', 'such', 'can',
  'could', 'would', 'should', 'may', 'might', 'will', 'shall', 'must', 'have', 'has', 'had', 'but',
  'not', 'all', 'any', 'each', 'how', 'what', 'when', 'where', 'which', 'who', 'why', 'while', 'also',
  'more', 'most', 'some', 'only', 'very', 'much', 'many', 'both', 'either', 'does', 'done', 'doing',
  'been', 'being', 'because', 'between', 'about', 'after', 'over', 'under', 'onto', 'off', 'out',
  'via', 'per', 'etc', 'like', 'just', 'here', 'your', 'you', 'our', 'his', 'her', 'she', 'him',
  'one', 'two', 'its', 'it', 'is', 'be', 'to', 'of', 'in', 'on', 'at', 'by', 'or', 'an', 'as', 'if',
  'so', 'no', 'we', 'do', 'a', 'i', 'my', 'me', 'up', 'too', 'get', 'gets', 'got', 'make', 'makes',
  'thing', 'things', 'way', 'ways', 'lot', 'really', 'basically', 'example', 'eg', 'ie',
]);

const IRREGULAR: Record<string, string> = {
  children: 'child', indices: 'index', vertices: 'vertex', matrices: 'matrix', analyses: 'analysis',
  queries: 'query', data: 'data', bias: 'bias', process: 'process', processes: 'process',
};

// Longest first. A suffix is stripped only if at least 4 characters remain.
const INFLECTIONAL = ['ings', 'ing', 'edly', 'ed', 'ies', 'es', 's', 'ly'];
const DERIVATIONAL = [
  'ization', 'isation', 'ability', 'ibility', 'ational', 'ations', 'ation', 'ments', 'ment', 'ness',
  'ities', 'ity', 'ance', 'ence', 'ancy', 'ency', 'able', 'ible', 'ism', 'ist', 'ive', 'ize', 'ise',
  'ion', 'ers', 'er', 'ate', 'ant', 'ent', 'ic', 'al', 'at',
];
const KEEP = new Set(['ss', 'us', 'is']); // "class", "status", "analysis" are not plurals

function stripOnce(w: string, suffixes: string[]): string {
  for (const suf of suffixes) {
    if (!w.endsWith(suf)) continue;
    const base = w.slice(0, -suf.length);
    if (base.length < 4) continue;
    if (suf === 's' && KEEP.has(w.slice(-2))) continue;
    if (suf === 'ies') return base + 'y';
    return base;
  }
  return w;
}

export function stem(word: string): string {
  let w = word.toLowerCase();
  if (w.length <= 3 || /\d/.test(w)) return w;
  if (IRREGULAR[w]) return IRREGULAR[w];
  // Adverbs back to their adjective: "reliably" -> "reliable", "easily" -> "easy".
  w = w.replace(/ably$/, 'able').replace(/ibly$/, 'ible').replace(/([^aeiou])ily$/, '$1y');
  w = stripOnce(w, INFLECTIONAL);
  w = stripOnce(w, DERIVATIONAL);
  // "runn" -> "run", "stopp" -> "stop" (keep ll / ss / zz)
  if (/([b-df-hj-np-tv-z])\1$/.test(w) && !/(ll|ss|zz)$/.test(w)) w = w.slice(0, -1);
  if (w.length > 4 && w.endsWith('e')) w = w.slice(0, -1);
  w = w.replace(/bil$/, 'bl');
  return w;
}

// Lowercase word tokens (keeps acronyms like "o(log" readable as words).
export function tokenize(text: string): string[] {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

// Stemmed content terms: tokens minus stop words and 1-2 letter noise.
export function terms(text: string): string[] {
  return tokenize(text)
    .filter((t) => t.length > 2 && !STOP_WORDS.has(t))
    .map(stem);
}
