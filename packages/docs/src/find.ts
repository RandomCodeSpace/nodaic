// The search. `search/pages.json` has all pages. `search/ab.json` has the words that start with `ab`. This file loads
// only the parts for the words that the reader types.
type Page = readonly [path: string, title: string, group: string];
type Part = Record<string, readonly (readonly [page: number, weight: number])[]>;

const letters = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{L}\p{Nd}_]+/gu;

/** The name of the part for a word. The Go program makes the same name in `partOf`. */
function partOf(word: string): string {
  return Array.from(word)
    .slice(0, 2)
    .map((letter) => {
      const code = letter.codePointAt(0) ?? 0;
      return code < 128 ? letter : `-${(code >> 4).toString(16)}`;
    })
    .join('');
}

export function openIndex(root: string) {
  // The program that made this script also made these files.
  const load = async <Content>(name: string): Promise<Content | undefined> => {
    const response = await fetch(`${root}search/${name}.json`);
    if (response.status === 404) return undefined;
    if (!response.ok) throw new Error('Cannot load the search.');
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see above
    return (await response.json()) as Content;
  };
  const pages = load<Page[]>('pages');
  const parts = new Map<string, Promise<Part | undefined>>();
  const part = (name: string): Promise<Part | undefined> => {
    let found = parts.get(name);
    if (!found) {
      found = load<Part>(encodeURIComponent(name));
      found.catch(() => parts.delete(name));
      parts.set(name, found);
    }
    return found;
  };

  /** The best pages that have all words. The last word can be only the start of a word. */
  return async (query: string): Promise<{ href: string; title: string; group: string }[]> => {
    const all = (await pages) ?? [];
    const words = query.toLowerCase().match(letters) ?? [];
    let result: Map<number, number> | undefined;
    for (const word of words) {
      // One letter alone is in too many words. It counts only if it is a word of Chinese or Japanese.
      if (word.length === 1 && word.charCodeAt(0) < 128) continue;
      const found = new Map<number, number>();
      const list = await part(partOf(word));
      for (const [name, hits] of Object.entries(list ?? {})) {
        if (!name.startsWith(word)) continue;
        for (const [page, weight] of hits)
          found.set(page, Math.max(found.get(page) ?? 0, name === word ? weight * 2 : weight));
      }
      const before = result;
      result = before
        ? new Map(
            [...found].flatMap(([page, weight]) =>
              before.has(page) ? [[page, weight + (before.get(page) ?? 0)]] : [],
            ),
          )
        : found;
    }
    // `button` must find the page "Button" before "Button group".
    const same = query.trim().toLowerCase();
    for (const [page, weight] of result ?? [])
      if (all[page]?.[1].toLowerCase() === same) result?.set(page, weight + 1000);
    return [...(result ?? [])]
      .toSorted((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, 12)
      .flatMap(([index]) => {
        const page = all[index];
        return page ? [{ href: root + page[0], title: page[1], group: page[2] }] : [];
      });
  };
}
