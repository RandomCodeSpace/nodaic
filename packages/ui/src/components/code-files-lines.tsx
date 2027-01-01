/* oxlint-disable jsx-a11y/prefer-tag-over-role, react/no-array-index-key -- a slice stands between the list and its lines, and a line and a part of it have only their place */

import { memo, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { linesIn, rowsIn, type Line, type MarkSpan, type Row, type Slice } from './code-files-plan.ts';
import type { CodeFilesWords } from './code-files-words.ts';
import { cutPieces, longestLine, textParts, type Part } from './code-lines.ts';
import { drawToken, type CodeToken } from './code-token.tsx';
import { changedParts, type DiffSide } from './diff-lines.ts';
import { toneOrNone } from './tone.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

export type LineColors = readonly (readonly CodeToken[] | undefined)[];

/** A slice as it is in the page. */
export interface Drawn {
  element: HTMLElement;
  piece: Slice;
  /** The lines of each row, if the old and the new ones are side by side. */
  rows: readonly Row[] | undefined;
  /** Gives the lines their colors, or takes them away. */
  color: (colors: LineColors | undefined) => void;
  isColored: boolean;
}

/** A line in the page. */
export interface DrawnLine {
  file: string;
  /** Its place in the file. */
  at: number;
  row: HTMLElement;
  /** The element with its text. With two sides, a node that is only in the row has none. */
  text: Element | null;
  /** The side, if there are two. */
  half: DiffSide | undefined;
}

const halfOf = (text: Element | null): DiffSide | undefined => {
  const half = text?.getAttribute('data-nd-half');
  return half === 'old' || half === 'new' ? half : undefined;
};

/** The slices in the page. It stays the same object, so that a slice draws only for its own data. */
export class DrawnSlices {
  readonly byKey = new Map<string, Drawn>();
  readonly #slices = new WeakMap<Element, Drawn>();
  add(drawn: Drawn): () => void {
    const { key } = drawn.piece;
    this.byKey.set(key, drawn);
    this.#slices.set(drawn.element, drawn);
    return () => {
      if (this.byKey.get(key) === drawn) this.byKey.delete(key);
    };
  }
  /** The line that an element is in. */
  lineOf(node: Node | null): DrawnLine | undefined {
    const element = node instanceof Element ? node : node?.parentElement;
    const row = element?.closest<HTMLElement>('.nd-listing-line');
    const own = row?.parentElement && this.#slices.get(row.parentElement);
    if (!element || !row || !own) return undefined;
    const { piece, rows } = own;
    const place = Array.prototype.indexOf.call(own.element.children, row);
    if (!rows)
      return {
        file: piece.file,
        at: piece.at + place,
        row,
        text: row.querySelector('.nd-listing-text'),
        half: undefined,
      };
    const text =
      element.closest('.nd-listing-side')?.nextElementSibling ?? element.closest('.nd-listing-text');
    const half = halfOf(text);
    const [old = -1, fresh = -1] = rows[place] ?? [];
    return {
      file: piece.file,
      at: piece.at + (fresh < 0 || (old >= 0 && half === 'old') ? old : fresh),
      row,
      text,
      half,
    };
  }
  /** The texts of a line in the page. With two sides, a line without a change is at both, and the new one is the last. */
  textsOf(file: string, at: number): readonly HTMLElement[] {
    for (const { element, piece, rows } of this.byKey.values()) {
      const place = at - piece.at;
      if (piece.file !== file || place < 0 || place >= piece.to - piece.from) continue;
      const index = rows ? rows.findIndex((row) => row.includes(place)) : place;
      const texts = [...(element.children[index]?.querySelectorAll<HTMLElement>('.nd-listing-text') ?? [])];
      const [old, fresh] = rows?.[index] ?? [];
      return old === fresh ? texts : texts.filter((text) => halfOf(text) === (old === place ? 'old' : 'new'));
    }
    return [];
  }
  /** The button with the number of a line. */
  buttonOf(file: string, at: number): HTMLElement | undefined {
    const side = this.textsOf(file, at).at(-1)?.previousElementSibling;
    return side instanceof HTMLButtonElement ? side : undefined;
  }
  /** The row of a line, if it is in the page. */
  rowOf(file: string, at: number): HTMLElement | undefined {
    return this.textsOf(file, at)[0]?.parentElement ?? undefined;
  }
  /** The place of a line in the file, by its row in a slice. */
  static placeOf({ piece, rows }: Drawn, index: number): number {
    const [old = index, fresh = index] = rows?.[index] ?? [];
    return piece.at + (old < 0 ? fresh : old);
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
  /** With two sides, a range on one of them has no line of the other one. */
  chosenHalf: DiffSide | undefined;
  goalHalf: DiffSide | undefined;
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
  const rows = useMemo(() => rowsIn(piece), [piece]);
  const own = colors?.piece === piece ? colors.lines : undefined;
  const isColored = own !== undefined;
  useLayoutEffect(
    () =>
      element.current
        ? drawn.add({
            element: element.current,
            piece,
            rows,
            color: (lines) => setColors(lines && { piece, lines }),
            isColored,
          })
        : undefined,
    [piece, rows, drawn, isColored],
  );
  const lines = useMemo(() => linesIn(piece), [piece]);
  return (
    <div
      ref={element}
      className="nd-listing-slice nd-code-tokens nd"
      data-nd-piece={away ? undefined : ''}
      data-nd-away={away ? '' : undefined}
    >
      {rows
        ? rows.map((row, index) => pairOf(row, index, lines, piece, line, words, own))
        : lines.map((each, index) => rowOf(each, piece, index, line, words, own?.[index]))}
    </div>
  );
});

type LineProps = Omit<SliceProps, 'piece' | 'away' | 'words' | 'drawn'>;

/** The marks of a line. With two sides, they are only on the side that they are for. */
function marksOf(at: number, half: DiffSide | undefined, line: LineProps) {
  const isHere = (own: DiffSide | undefined): boolean => !half || !own || own === half;
  const mark = line.marks?.findLast(({ from, to, half: own }) => at >= from && at <= to && isHere(own));
  return {
    'data-nd-goal': at >= line.goalFrom && at <= line.goalTo && isHere(line.goalHalf) ? '' : undefined,
    'data-nd-chosen':
      at >= line.chosenFrom && at <= line.chosenTo && isHere(line.chosenHalf) ? '' : undefined,
    'data-tone': mark && toneOrNone(mark.tone),
    label: mark?.label,
  };
}

/** The numbers and the sign come from attributes, so that the text of a line is only its text. */
function rowOf(
  line: Line,
  piece: Slice,
  index: number,
  props: LineProps,
  words: CodeFilesWords,
  tokens: readonly CodeToken[] | undefined,
): ReactElement {
  const { press, search, foundAt, foundFrom, foundTo, isCode } = props;
  const { kind, text, old, new: fresh } = line;
  const at = piece.at + index;
  if (kind === 'no-newline')
    return (
      <div role="listitem" className="nd-listing-line nd" data-nd-kind={kind} translate="yes" key={index}>
        <span className="nd-listing-remark nd">{words.diffNoNewline}</span>
      </div>
    );
  const { label, ...marks } = marksOf(at, undefined, props);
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
      {...marks}
      // Only one line can be the present one, so it is the first line of a range.
      aria-current={at === props.goalFrom ? 'location' : undefined}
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
      {label ? <span className="nd-hidden nd">{label}</span> : null}
      {isLong ? (
        <span className="nd-listing-more nd">… {words.codeMoreLetters(text.length - longestLine)}</span>
      ) : null}
    </div>
  );
}

/** An old line and the new one beside it. The row draws the ground of both sides, and an empty side has no element. */
function pairOf(
  [old, fresh]: Row,
  index: number,
  lines: readonly Line[],
  piece: Slice,
  props: LineProps,
  words: CodeFilesWords,
  colors: LineColors | undefined,
): ReactElement {
  const cells = (place: number, half: DiffSide): ReactNode => {
    const line = lines[place];
    if (!line) return null;
    const { kind, text } = line;
    const at = piece.at + place;
    const isNote = kind === 'no-newline';
    // A line without a change is at both sides. A screen reader and the keyboard need it one time.
    const isCopy = old === fresh && half === 'old';
    const { label, ...marks } = marksOf(at, half, props);
    const look = {
      'data-nd-kind': kind === 'context' ? undefined : kind,
      'aria-hidden': isCopy || undefined,
      ...marks,
    };
    const side = {
      ...look,
      className: 'nd-listing-side nd',
      [half === 'old' ? 'data-nd-old' : 'data-nd-new']: line[half] || undefined,
    };
    const { press, search, foundAt, foundFrom, foundTo } = props;
    const isLong = text.length > longestLine;
    return (
      <>
        {press && !isCopy && !isNote ? (
          <button
            {...side}
            type="button"
            tabIndex={-1}
            aria-label={nameOf(line.new, line.old, press === 'place', words)}
          />
        ) : (
          <span {...side} />
        )}
        <span
          className="nd-listing-text nd"
          {...look}
          data-nd-half={half}
          translate={isNote ? 'yes' : undefined}
        >
          {isNote
            ? words.diffNoNewline
            : textOf(
                isLong ? text.slice(0, longestLine) : text,
                piece.source.other(piece.from + place),
                colors?.[place],
                search,
                at === foundAt ? [foundFrom, foundTo] : undefined,
              )}
          {isLong ? (
            <span className="nd-listing-more nd">… {words.codeMoreLetters(text.length - longestLine)}</span>
          ) : null}
        </span>
        {label && !isCopy ? <span className="nd-hidden nd">{label}</span> : null}
      </>
    );
  };
  const groundOf = (place: number): string | undefined => {
    const kind = place < 0 ? 'none' : lines[place]?.kind;
    return kind === 'context' || kind === 'no-newline' ? undefined : kind;
  };
  const { goalFrom } = props;
  return (
    <div
      role="listitem"
      className="nd-listing-line nd"
      key={index}
      data-nd-left={groundOf(old)}
      data-nd-right={groundOf(fresh)}
      aria-current={goalFrom >= 0 && [old, fresh].includes(goalFrom - piece.at) ? 'location' : undefined}
    >
      {cells(old, 'old')}
      {cells(fresh, 'new')}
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
