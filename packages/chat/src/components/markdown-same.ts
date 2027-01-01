// While the mouse is on a piece of code, the same code at the other places of the answer has a quiet ground. It is a
// highlight of the browser, so no element changes. A browser without them shows nothing. `prose.css` has the look.

/** The name is made here, because the build reads each complete `nd-` text as a class. */
const kind = 'same';
const name = `nd-${kind}`;
const attribute = 'data-nd-same';
/** One letter is the same at too many places. */
const shortest = 3;

const wordsOf = (code: Element): string => (code.closest('pre') ? '' : code.textContent.trim());

let marked: Element | undefined;
let watched = false;

function clear(): void {
  if (!marked) return;
  CSS.highlights.delete(name);
  marked.removeAttribute(attribute);
  marked = undefined;
}

/** In a conversation, an answer is more than one block. */
const answerOf = (code: Element): Element | null =>
  code.closest('[data-talk-message]') ?? code.closest('.nd-prose');

function over({ target, pointerType }: PointerEvent): void {
  // In a scroll it comes for many elements, so it first looks only at the one below the mouse.
  const code = pointerType === 'mouse' && target instanceof Element ? target.closest('code') : null;
  clear();
  const answer = code && answerOf(code);
  const words = code ? wordsOf(code) : '';
  if (!answer || words.length < shortest) return;
  const others = [...answer.querySelectorAll('code')].filter((one) => one !== code && wordsOf(one) === words);
  if (others.length === 0) return;
  const ranges = others.map((one) => {
    const range = document.createRange();
    range.selectNodeContents(one);
    return range;
  });
  CSS.highlights.set(name, new Highlight(...ranges));
  answer.setAttribute(attribute, '');
  marked = answer;
}

/** One listener for all texts of the page, from the first one on. */
export function watchSame(): void {
  if (watched || typeof Highlight === 'undefined' || !('highlights' in CSS)) return;
  watched = true;
  document.addEventListener('pointerover', over, { passive: true });
  document.documentElement.addEventListener('pointerleave', clear, { passive: true });
}
