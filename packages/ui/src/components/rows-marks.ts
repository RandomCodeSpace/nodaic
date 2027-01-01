import { useEffect, type RefObject } from 'react';

// A line below the words that a person looks for, without an element for each one: a highlight of the browser. A browser
// without them (Firefox before 140) shows the rows without marks.

/** The name is made here, because the build reads each complete `nd-` text as a class. */
const name = ['nd', 'items', 'found'].join('-');

/** More than one list can be in the page, and a name has only one highlight. */
function highlight(): Highlight | undefined {
  if (typeof Highlight === 'undefined' || !('highlights' in CSS)) return undefined;
  const own = CSS.highlights.get(name) ?? new Highlight();
  CSS.highlights.set(name, own);
  return own;
}

/** Small letters, with each one at its place: some capitals of other languages have two small letters. */
function small(text: string): string {
  const all = text.toLowerCase();
  if (all.length === text.length) return all;
  return Array.from(text, (letter) => {
    const one = letter.toLowerCase();
    return one.length === letter.length ? one : letter;
  }).join('');
}

/** The places of the words in the text of an element, also over the edge of a part that has a color. */
function rangesIn(element: Element, words: readonly string[]): Range[] {
  const nodes: { node: Text; from: number }[] = [];
  let text = '';
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node instanceof Text; node = walker.nextNode()) {
    nodes.push({ node, from: text.length });
    text += node.data;
  }
  const all = small(text);
  const ranges: Range[] = [];
  for (const word of words)
    for (let at = all.indexOf(word); at >= 0; at = all.indexOf(word, at + word.length)) {
      const first = nodes.findLast(({ from }) => from <= at);
      const last = nodes.findLast(({ from }) => from < at + word.length);
      if (!first || !last) continue;
      const range = document.createRange();
      range.setStart(first.node, at - first.from);
      range.setEnd(last.node, at + word.length - last.from);
      ranges.push(range);
    }
  return ranges;
}

/** The titles, the second lines and the wide words. */
const texts = '.nd-items-name, .nd-items-detail, .nd-items-state, .nd-items-line';

/** Marks the words in the rows that are in the page. It looks after each drawing, because each one can bring new words. */
export function useMarks(
  body: RefObject<HTMLElement | null>,
  isOwn: (element: Element) => boolean,
  marks: readonly string[] | undefined,
): void {
  const wanted = (marks ?? [])
    .map((word) => small(word.trim()))
    .filter((word) => word !== '')
    .join('\n');
  useEffect(() => {
    const own = wanted === '' ? undefined : highlight();
    if (!own) return undefined;
    const words = wanted.split('\n');
    const elements = [...(body.current?.querySelectorAll(texts) ?? [])];
    const ranges = elements.filter(isOwn).flatMap((element) => rangesIn(element, words));
    for (const range of ranges) own.add(range);
    return () => {
      for (const range of ranges) own.delete(range);
    };
  });
}
