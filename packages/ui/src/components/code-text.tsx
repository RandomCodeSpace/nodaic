import { memo, useRef, type ReactElement, type ReactNode, type RefObject } from 'react';
import { drawToken as draw, type CodeToken } from './code-token.tsx';
import { useLayoutEffect } from './use-layout-effect.ts';

/**
 * Holds the end of the box while its content grows. It compares the position with the end before the change, so it needs no
 * scroll event, and a scroll up counts at once. A box that did not scroll before was at its end.
 */
export function useFollow(box: RefObject<HTMLElement | null>, active: boolean): void {
  const before = useRef(0);
  useLayoutEffect(() => {
    const element = box.current;
    if (!active || !element) return;
    if (element.scrollTop >= before.current - 8)
      element.scrollTo({ top: element.scrollHeight, behavior: 'instant' });
    before.current = element.scrollHeight - element.clientHeight;
  });
}

const size = 100;

/**
 * A long text in parts of 100 lines. While a log grows, only its last part draws again. Each part before the last one ends with
 * its line break: the browser draws no line for it, and an empty line before it stays.
 */
export function parts(code: string): string[] {
  const lines = code.split('\n');
  const result: string[] = [];
  for (let at = 0; at < lines.length; at += size)
    result.push(lines.slice(at, at + size).join('\n') + (at + size < lines.length ? '\n' : ''));
  return result;
}

export const Part = memo(function Part({ text, wrap }: { text: string; wrap: boolean }): ReactElement {
  return <span className="nd-code-part nd">{wrap ? whole([{ text }]) : text}</span>;
});

const addTo = (list: CodeToken[], token: CodeToken, text: string): void => {
  const last = list.at(-1);
  if (last && last.tone === token.tone && last.kind === token.kind) last.text += text;
  else list.push({ ...token, text });
};

/**
 * A browser breaks a line also after the hyphen of `-f`. So each word with such a sign goes into an element that does
 * not break. A word can have some tokens.
 */
export function whole(tokens: readonly CodeToken[]): ReactNode[] {
  const result: ReactNode[] = [];
  let word: CodeToken[] = [];
  let free: CodeToken[] = [];
  const end = (): void => {
    if (word.some(({ text }) => /\W/.test(text))) {
      result.push(...free.map((token, at) => draw(token, result.length + at)));
      free = [];
      result.push(
        <span key={result.length} className="nd-code-word nd">
          {word.map(draw)}
        </span>,
      );
    } else for (const token of word) addTo(free, token, token.text);
    word = [];
  };
  for (const token of tokens)
    for (const [text] of token.text.matchAll(/\s+|\S+/g)) {
      if (/\S/.test(text)) addTo(word, token, text);
      else {
        end();
        addTo(free, token, text);
      }
    }
  end();
  result.push(...free.map((token, at) => draw(token, result.length + at)));
  return result;
}
