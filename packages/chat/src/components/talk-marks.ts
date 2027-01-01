// Marks on words, without an element for each one: the highlights of the browser. A browser that does not have them (Firefox
// before 140) shows the words without a mark.

/** What a mark says. `prose.css` has the look of what somebody looks for, and `talk.css` the one of a claim. */
export type MarkKind = 'claim' | 'found' | 'found-current';

/** The name is made here, because the build reads each complete `nd-` text as a class. */
const nameOf = (kind: MarkKind): string => `nd-${kind}`;

/** More than one conversation can be in the page, and a name has only one highlight. */
const owners = new Map<MarkKind, Map<object, readonly Range[]>>();

/** Shows these ranges, and no others of this owner. */
export function showMarks(owner: object, kind: MarkKind, ranges: readonly Range[]): void {
  if (typeof Highlight === 'undefined' || !('highlights' in CSS)) return;
  const all = owners.get(kind) ?? new Map<object, readonly Range[]>();
  if (ranges.length === 0 && !all.has(owner)) return;
  owners.set(kind, all);
  if (ranges.length > 0) all.set(owner, ranges);
  else all.delete(owner);
  if (all.size === 0) CSS.highlights.delete(nameOf(kind));
  else CSS.highlights.set(nameOf(kind), new Highlight(...[...all.values()].flat()));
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

/**
 * What is in the page, but not in the words of an entry (`saidOf`): the words for a screen reader, the times, the buttons,
 * the note and the time of a message, the name of a picture that did not load, and what is only for a copy.
 */
const unsaid =
  '.nd-hidden, .nd-time, .nd-row-tools, .nd-talk-clock, .nd-talk-fix, .nd-talk-note, .nd-talk-came, .nd-more > .nd-button, .nd-more-foot, .nd-talk-quick, .nd-talk-more, .nd-prose-image-name, [data-nd-copied]';

/** The text of an element that somebody can look for, with the place of each part of it. */
export function seenText(element: Element): { text: string; nodes: { node: Text; from: number }[] } {
  const nodes: { node: Text; from: number }[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let text = '';
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    // A line that ends there does not join its last word with the next one.
    if (node.nodeName === 'BR') text += '\n';
    if (!(node instanceof Text) || node.parentElement?.closest(unsaid)) continue;
    nodes.push({ node, from: text.length });
    text += node.data;
  }
  return { text, nodes };
}

/** The places of some words in the visible text of an element, also over the edges of its parts. Capitals do not count. */
export function rangesOf(element: Element, words: string): Range[] {
  const wanted = small(words.trim());
  if (wanted === '') return [];
  const { text, nodes } = seenText(element);
  const found = small(text);
  const place = (at: number, isEnd: boolean): [Text, number] | undefined => {
    const one = nodes.findLast(({ from }) => (isEnd ? from < at : from <= at));
    return one && [one.node, at - one.from];
  };
  const ranges: Range[] = [];
  for (let at = found.indexOf(wanted); at >= 0; at = found.indexOf(wanted, at + wanted.length)) {
    const start = place(at, false);
    const end = place(at + wanted.length, true);
    if (!start || !end) continue;
    const range = document.createRange();
    range.setStart(...start);
    range.setEnd(...end);
    ranges.push(range);
  }
  return ranges;
}

/** How often the words are in a text. */
export function countOf(text: string, words: string): number {
  const wanted = small(words.trim());
  if (wanted === '') return 0;
  const found = small(text);
  let count = 0;
  for (let at = found.indexOf(wanted); at >= 0; at = found.indexOf(wanted, at + wanted.length)) count += 1;
  return count;
}

/** The range below a point, for a press on a mark. */
export function rangeAt(ranges: readonly Range[], x: number, y: number): Range | undefined {
  return ranges.find((range) =>
    [...range.getClientRects()].some(
      (box) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom,
    ),
  );
}
