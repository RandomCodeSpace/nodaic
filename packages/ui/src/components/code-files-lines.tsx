/* oxlint-disable jsx-a11y/prefer-tag-over-role, react/no-array-index-key -- a slice stands between the list and its lines, and a line and a part of it have only their place */

import { memo, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { linesIn, type Line, type MarkSpan, type Slice } from './code-files-plan.ts';
import type { CodeFilesWords } from './code-files-words.ts';
import { cutPieces, longestLine, textParts, type Part } from './code-lines.ts';
import { drawToken, type CodeToken } from './code-token.tsx';
import { changedParts } from './diff-lines.ts';
import { toneOrNone } from './tone.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

export type LineColors = readonly (readonly CodeToken[] | undefined)[];

/** A slice as it is in the page. */
export interface Drawn {
  element: HTMLElement;
  piece: Slice;
  /** Gives the lines their colors, or takes them away. */
  color: (colors: LineColors | undefined) => void;
  isColored: boolean;
}

/** The slices in the page. It stays the same object, so that a slice draws only for its own data. */
export class DrawnSlices {
  readonly byKey = new Map<string, Drawn>();
  readonly #pieces = new WeakMap<Element, Slice>();
  add(drawn: Drawn): () => void {
    const { key } = drawn.piece;
    this.byKey.set(key, drawn);
    this.#pieces.set(drawn.element, drawn.piece);
    return () => {
      if (this.byKey.get(key) === drawn) this.byKey.delete(key);
    };
  }
  /** The file of an element in a line, and the place of the line in the file. */
  lineOf(node: Node | null): { file: string; at: number; row: HTMLElement } | undefined {
    const element = node instanceof Element ? node : node?.parentElement;
    const row = element?.closest<HTMLElement>('.nd-listing-line');
    const piece = row?.parentElement && this.#pieces.get(row.parentElement);
    if (!row || !piece) return undefined;
    return {
      file: piece.file,
      at: piece.at + Array.prototype.indexOf.call(row.parentElement?.children, row),
      row,
    };
  }
  /** The row of a line, if it is in the page. */
  rowOf(file: string, at: number): HTMLElement | undefined {
    for (const { element, piece } of this.byKey.values())
      if (piece.file === file && at >= piece.at && at < piece.at + piece.to - piece.from) {
        const row = element.children[at - piece.at];
        return row instanceof HTMLElement ? row : undefined;
      }
    return undefined;
  }
}

interface SliceProps {
  piece: Slice;
  /** A person used it, and it is out of the page now. It keeps its element, but no room. */
  away: boolean;
  /** Its file has a different number of lines in the old and the new version. */
  isCode: boolean;
  /** What a press on a number does, or nothing. */
  press: 'choose' | 'place' | undefined;
  /** The first and the last one of the chosen lines, and of the last jump, by their places in the file, or -1. */
  chosenFrom: number;
  chosenTo: number;
  goalFrom: number;
  goalTo: number;
  /** The lines with a color of their own, if this slice has one. */
  marks: readonly MarkSpan[] | undefined;
  /** What a person looks for, for a browser that needs elements for it. */
  search: RegExp | undefined;
  /** The present one of the found texts: its line and its letters, or -1. */
  foundAt: number;
  foundFrom: number;
  foundTo: number;
  words: CodeFilesWords;
  drawn: DrawnSlices;
}

export const SliceView = memo(function SliceView({
  piece,
  away,
  words,
  drawn,
  ...line
}: SliceProps): ReactElement {
  const element = useRef<HTMLDivElement>(null);
  const [colors, setColors] = useState<{ piece: Slice; lines: LineColors }>();
  const own = colors?.piece === piece ? colors.lines : undefined;
  const isColored = own !== undefined;
  useLayoutEffect(
    () =>
      element.current
        ? drawn.add({
            element: element.current,
            piece,
            color: (lines) => setColors(lines && { piece, lines }),
            isColored,
          })
        : undefined,
    [piece, drawn, isColored],
  );
  const lines = useMemo(() => linesIn(piece), [piece]);
  return (
    <div
      ref={element}
      className="nd-listing-slice nd-code-tokens nd"
      data-nd-piece={away ? undefined : ''}
      data-nd-away={away ? '' : undefined}
    >
      {lines.map((each, index) => rowOf(each, piece, index, line, words, own?.[index]))}
    </div>
  );
});

/** The numbers and the sign come from attributes, so that the text of a line is only its text. */
function rowOf(
  line: Line,
  piece: Slice,
  index: number,
  {
    press,
    chosenFrom,
    chosenTo,
    goalFrom,
    goalTo,
    marks,
    search,
    foundAt,
    foundFrom,
    foundTo,
    isCode,
  }: Omit<SliceProps, 'piece' | 'away' | 'words' | 'drawn'>,
  words: CodeFilesWords,
  tokens: readonly CodeToken[] | undefined,
): ReactElement {
  const { kind, text, old, new: fresh } = line;
  const at = piece.at + index;
  if (kind === 'no-newline')
    return (
      <div role="listitem" className="nd-listing-line nd" data-nd-kind={kind} translate="yes" key={index}>
        <span className="nd-listing-remark nd">{words.diffNoNewline}</span>
      </div>
    );
  const isGoal = at >= goalFrom && at <= goalTo;
  const isChosen = at >= chosenFrom && at <= chosenTo;
  const mark = marks?.findLast(({ from, to }) => at >= from && at <= to);
  const side = {
    className: 'nd-listing-side nd',
    'data-nd-old': isCode ? undefined : old || undefined,
    'data-nd-new': fresh || undefined,
  };
  const isLong = text.length > longestLine;
  return (
    <div
      role="listitem"
      className="nd-listing-line nd"
      key={index}
      data-nd-kind={kind === 'context' ? undefined : kind}
      data-nd-goal={isGoal ? '' : undefined}
      data-nd-chosen={isChosen ? '' : undefined}
      data-tone={mark && toneOrNone(mark.tone)}
      // Only one line can be the present one, so it is the first line of a range.
      aria-current={at === goalFrom ? 'location' : undefined}
    >
      {press ? (
        <button
          {...side}
          type="button"
          tabIndex={-1}
          aria-label={nameOf(fresh, old, press === 'place', words)}
        />
      ) : (
        <span {...side} />
      )}
      <span className="nd-listing-text nd" data-nd-short={piece.short && index === 0 ? '' : undefined}>
        {textOf(
          isLong ? text.slice(0, longestLine) : text,
          piece.source.other(piece.from + index),
          tokens,
          search,
          at === foundAt ? [foundFrom, foundTo] : undefined,
        )}
      </span>
      {mark?.label ? <span className="nd-hidden nd">{mark.label}</span> : null}
      {isLong ? (
        <span className="nd-listing-more nd">… {words.codeMoreLetters(text.length - longestLine)}</span>
      ) : null}
    </div>
  );
}

function nameOf(fresh: number, old: number, isPlace: boolean, words: CodeFilesWords): string {
  if (isPlace) return fresh ? words.commentOnLine(fresh) : words.commentOnRemovedLine(old);
  return fresh ? words.diffLines(fresh, fresh) : words.diffRemovedLines(old, old);
}

/** The words that the other line does not have, as places in the text. */
function changedIn(text: string, other: string): Part[] {
  const parts: Part[] = [];
  let at = 0;
  for (const [part, changed] of changedParts(text, other)) {
    if (changed) parts.push([at, at + part.length]);
    at += part.length;
  }
  return parts;
}

function textOf(
  text: string,
  other: string | undefined,
  tokens: readonly CodeToken[] | undefined,
  search: RegExp | undefined,
  current: Part | undefined,
): ReactNode {
  if (other === undefined && !tokens && !search) return textParts(text);
  const found = search
    ? Array.from(text.matchAll(search), ({ index, 0: own }): Part => [index, index + own.length])
    : [];
  const changed = other === undefined ? [] : changedIn(text, other);
  const all = tokens ?? [{ text }];
  if (found.length === 0 && changed.length === 0) return tokens ? all.map(drawToken) : textParts(text);
  return cutPieces(all, changed, found, current).map(({ token, changed: isChanged, mark }, key) => {
    // On the stronger ground of a change, not each color of code can be read.
    const own = isChanged ? token.text : drawToken(token, key);
    const marked = mark ? (
      <mark key={key} className="nd-listing-mark nd" data-nd-current={mark === 'current' ? '' : undefined}>
        {own}
      </mark>
    ) : (
      own
    );
    return isChanged ? (
      <span key={key} className="nd-listing-word nd">
        {marked}
      </span>
    ) : (
      marked
    );
  });
}
