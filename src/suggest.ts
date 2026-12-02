/**
 * "Did you mean" (ZoeyNyxx/zyxd#7): the known name closest to a misspelled one. Misspelled names
 * are the most common mistake an AI makes in Zyxd, and people make them too.
 */

/**
 * The one candidate clearly closest to `word`, or null: none is close enough, or two are equally
 * close. Case is ignored, but a name that differs only in case still counts as a suggestion.
 * How close is close enough grows with the length of the word, so short words need a near match.
 */
export function closest(word: string, candidates: Iterable<string>): string | null {
  const lower = word.toLowerCase();
  const max = word.length <= 2 ? 0.5 : word.length <= 5 ? 1 : word.length <= 9 ? 2 : 3;
  let best: string | null = null;
  let bestDistance = Infinity;
  let tie = false;
  for (const c of new Set(candidates)) {
    if (c === word || c === "") continue;
    const other = c.toLowerCase();
    const d = other === lower ? 0.5 : distance(lower, other);
    if (d > max) continue;
    if (d < bestDistance) {
      best = c;
      bestDistance = d;
      tie = false;
    } else if (d === bestDistance) {
      tie = true;
    }
  }
  return tie ? null : best;
}

/**
 * Edits from `a` to `b`: a letter added, removed or changed, or two neighbours swapped (the
 * optimal string alignment distance).
 */
export function distance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
