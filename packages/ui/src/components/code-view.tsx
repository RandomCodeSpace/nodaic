'use client';

/* oxlint-disable jsx-a11y/prefer-tag-over-role -- a table element cannot have an empty place with a height in it */

import {
  memo,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type ForwardedRef,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import { flushSync } from 'react-dom';
import { Button } from './button.tsx';
import type { Name } from './closed-types.ts';
import {
  firstShown,
  followCode,
  lineHeight,
  rangeIn,
  selectedText,
  type CodeFollower,
  type Shown,
} from './code-follow.ts';
import {
  changesOf,
  cutMarks,
  linesOf,
  longestLine,
  rangeOf,
  readHtml,
  textOf,
  textParts,
  type Change,
  type CodeMark,
  type CodeRange,
  type Piece,
} from './code-lines.ts';
import { drawToken, type CodeToken } from './code-token.tsx';
import { useCodeWords } from './code-words.ts';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { Note } from './note.tsx';
import { oneOf } from './one-of.ts';
import { Skeleton } from './skeleton.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useStarted } from './use-started.ts';
import { withRef } from './with-ref.ts';

export type { CodeMark, CodeRange } from './code-lines.ts';

interface CodeViewBase<Label extends string> extends Omit<NativeProps<'section'>, 'children' | 'aria-label'> {
  /** The name for a screen reader, for example the path of the file. */
  label: Name<Label>;
  /** Breaks long lines. Without it, the view scrolls to the side and the numbers stay. */
  wrap?: boolean;
  /**
   * The box that scrolls, for example to keep its `scrollTop` for each tab. Read it in the `scroll` event, and set it in a
   * layout effect.
   */
  scrollRef?: Ref<HTMLDivElement> | undefined;
  /** Lines with a plus sign and the color of an added line. */
  added?: readonly CodeRange[];
  /** Lines with a minus sign and the color of a removed line. */
  removed?: readonly CodeRange[];
}

/** What there is to show. With code, `loading` and `failed` keep the lines on the screen. */
type CodeContent =
  | { state: 'binary'; code?: never; message?: ReactNode; onRetry?: never }
  | { state: 'loading'; code?: string | readonly string[]; message?: never; onRetry?: never }
  | {
      state: 'failed';
      code?: string | readonly string[];
      /** A text in the place of the normal one, for example what went wrong. */
      message?: ReactNode;
      /** Shows a button that tries it again. */
      onRetry?: () => void;
    }
  | { state: 'cut'; code: string | readonly string[]; message?: ReactNode; onRetry?: never }
  | {
      state?: 'ready';
      /** The complete text, or its lines. */
      code: string | readonly string[];
      message?: never;
      onRetry?: never;
    };

/** The colors come from your highlighter. The view asks only for the lines that it shows. */
type CodeColors =
  | {
      /** The parts of a line. Together, they must have exactly the text of the line. */
      tokens?: (line: number) => readonly CodeToken[] | undefined;
      html?: never;
    }
  | {
      tokens?: never;
      /** A line as HTML from a highlighter. The view reads only its colors and never puts HTML into the page. */
      html?: (line: number) => string | undefined;
    };

type CodeGoal =
  | {
      /** Goes to this line, or to these lines, and lights them. */
      line: CodeRange | undefined;
      /** A new value goes there again, also if the line is the same. */
      jump?: string | number;
    }
  | { line?: never; jump?: never };

/** The application keeps the selected lines. Without `onSelectedChange`, a number is no button. */
type CodeSelection =
  | {
      selected: CodeRange | null;
      onSelectedChange: (selected: readonly [first: number, last: number] | null) => void;
    }
  | { selected?: never; onSelectedChange?: never };

type CodeSearch =
  | {
      /** The places that a search found. */
      marks: readonly CodeMark[];
      /** The present one, as its place in `marks`. The view goes to it. */
      currentMark?: number;
    }
  | { marks?: never; currentMark?: never };

export type CodeViewProps<Label extends string = string> = CodeViewBase<Label> &
  CodeContent &
  CodeColors &
  CodeGoal &
  CodeSelection &
  CodeSearch;

const states = ['ready', 'loading', 'cut', 'binary', 'failed'] as const;

/** A complete file with line numbers. It is fast also for very many lines. */
export const CodeView = withRef(function CodeView<Label extends string>(
  {
    label,
    code,
    state = 'ready',
    message,
    onRetry,
    wrap = false,
    added,
    removed,
    tokens,
    html,
    line,
    jump,
    selected,
    onSelectedChange,
    marks,
    currentMark,
    scrollRef = null,
    className,
    ...rest
  }: CodeViewProps<Label>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const words = useCodeWords();
  const now = oneOf(state, states, 'ready');
  const lines = useMemo(() => linesOf(code), [code]);
  const present = now !== 'binary' && lines.length > 0;
  return (
    <section
      {...rest}
      ref={ref}
      aria-label={label}
      aria-busy={now === 'loading' || undefined}
      className={cx('nd-code-view', className)}
    >
      {now === 'failed' ? (
        <Note tone="danger" role="alert" className="nd-code-view-note nd">
          {message || words.codeFailed}{' '}
          {onRetry ? (
            <Button variant="link" onClick={onRetry}>
              {words.tryAgain}
            </Button>
          ) : null}
        </Note>
      ) : null}
      {now === 'cut' ? (
        <Note tone="warning" className="nd-code-view-note nd">
          {message || words.codeCut(lines.length)}
        </Note>
      ) : null}
      {present ? (
        <View
          lines={lines}
          wrap={wrap}
          added={added}
          removed={removed}
          tokens={tokens}
          html={html}
          line={line}
          jump={jump}
          selected={selected ?? undefined}
          onSelectedChange={onSelectedChange}
          marks={marks}
          current={marks?.[currentMark ?? -1]}
          scrollRef={scrollRef}
        />
      ) : now === 'loading' ? (
        <Skeleton lines={8} className="nd-code-view-note nd" />
      ) : now === 'failed' ? null : (
        <p className="nd-code-view-empty nd">
          {now === 'binary' ? message || words.codeBinary : words.codeEmpty}
        </p>
      )}
    </section>
  );
});

// --- The lines ---

interface ViewProps {
  lines: readonly string[];
  wrap: boolean;
  added: readonly CodeRange[] | undefined;
  removed: readonly CodeRange[] | undefined;
  tokens: ((line: number) => readonly CodeToken[] | undefined) | undefined;
  html: ((line: number) => string | undefined) | undefined;
  line: CodeRange | undefined;
  jump: string | number | undefined;
  selected: CodeRange | undefined;
  onSelectedChange: ((selected: readonly [number, number] | null) => void) | undefined;
  marks: readonly CodeMark[] | undefined;
  current: CodeMark | undefined;
  scrollRef: Ref<HTMLDivElement>;
}

const none: readonly never[] = [];

/** The line of the number that a person presses. */
const numberOf = (event: MouseEvent): number | undefined => {
  const button = event.target instanceof Element ? event.target.closest('.nd-code-view-press') : null;
  return button ? Number(button.closest('[data-nd-line]')?.getAttribute('data-nd-line')) : undefined;
};

function View(props: ViewProps): ReactElement {
  const { lines, wrap, added, removed, tokens, html, line, jump, onSelectedChange, marks, current } = props;
  const words = useCodeWords();
  const view = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(view, props.scrollRef);
  const list = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const follower = useRef<CodeFollower>(null);
  const count = lines.length;
  const [shown, setShown] = useState<Shown>(firstShown);
  const kinds = useMemo(() => changesOf(count, added, removed), [count, added, removed]);
  const marksOf = useMemo(() => {
    const all = new Map<number, CodeMark[]>();
    for (const mark of marks ?? none) {
      const own = all.get(mark.line);
      if (own) own.push(mark);
      else all.set(mark.line, [mark]);
    }
    return all;
  }, [marks]);
  // The server does not know the browser.
  const started = useStarted();
  const native = started && highlights() !== undefined;
  const drawn = started && !native;
  const selected = rangeOf(props.selected, count);

  /** An effect asks for other lines now. */
  const drawing = useRef(false);
  const inside = (work: () => void): void => {
    drawing.current = true;
    work();
    drawing.current = false;
  };
  useLayoutEffect(() => {
    if (!view.current || !list.current || !probe.current) return undefined;
    const follow = followCode({
      view: view.current,
      list: list.current,
      probe: probe.current,
      show: (next) => {
        // In an effect, React draws before the browser does. In an event, only `flushSync` does that.
        if (drawing.current) setShown(next);
        else flushSync(() => setShown(next));
      },
    });
    follower.current = follow;
    return () => {
      follow.end();
      follower.current = null;
    };
  }, []);

  useLayoutEffect(() => inside(() => follower.current?.update({ lines, wrap }, shown)));

  const place = current && `${String(current.line)} ${String(current.from)} ${String(current.to)}`;
  const partOf = (mark: CodeMark): Range | undefined =>
    list.current ? rangeIn(list.current, mark.line, mark.from, mark.to) : undefined;
  const wanted = useRef<CodeMark>(undefined);
  useLayoutEffect(() => {
    if (!current) return;
    wanted.current = current;
    inside(() => follower.current?.reveal(current.line));
    // oxlint-disable-next-line react/exhaustive-deps -- a new object for the same place does not scroll
  }, [place]);

  const goal = rangeOf(line, count);
  const [first, last] = goal ?? [];
  useLayoutEffect(() => {
    if (first !== undefined && last !== undefined) inside(() => follower.current?.goTo(first, last, true));
  }, [first, last, jump]);

  // The lines of a jump are in the page only after some steps.
  useLayoutEffect(() => {
    const mark = wanted.current;
    const range = mark && partOf(mark);
    if (!range) return;
    wanted.current = undefined;
    follower.current?.revealPart(range);
  });

  useLayoutEffect(() => {
    const all = highlights();
    if (!native || !all || marksOf.size === 0) return undefined;
    const found: Range[] = [];
    let present: Range | undefined;
    for (const row of list.current?.children ?? [])
      for (const mark of marksOf.get(Number(row.getAttribute('data-nd-line'))) ?? none) {
        const range = partOf(mark);
        if (mark === current) present = range;
        else if (range) found.push(range);
      }
    for (const range of found) all.found.add(range);
    if (present) all.current.add(present);
    return () => {
      for (const range of found) all.found.delete(range);
      if (present) all.current.delete(present);
    };
  });

  // --- The selected lines ---

  /** The end that stays while Shift moves the other one. */
  const fixed = useRef<number>(undefined);
  function select(to: number, extend: boolean): void {
    const at = selected && fixed.current === selected[1] ? selected[1] : selected?.[0];
    const from = extend ? (at ?? to) : to;
    fixed.current = from;
    onSelectedChange?.([Math.min(from, to), Math.max(from, to)]);
  }
  function clear(): void {
    fixed.current = undefined;
    onSelectedChange?.(null);
  }
  function onKeyDown(event: KeyboardEvent): void {
    const follow = follower.current;
    if (event.target !== view.current || !follow) return;
    const { key, shiftKey, altKey, ctrlKey, metaKey } = event;
    if (key.toLowerCase() === 'a' && (ctrlKey || metaKey) && !shiftKey && !altKey) follow.selectAll();
    else if (!onSelectedChange || ctrlKey || metaKey) return;
    else if (key === 'Enter' && !shiftKey && !altKey) {
      if (selected && follow.isShown(selected[0], selected[0])) clear();
      else select(follow.firstLine(), false);
    } else if ((key === 'ArrowDown' || key === 'ArrowUp') && shiftKey !== altKey) {
      // Shift is for the text, if a person selected some.
      if (shiftKey && document.getSelection()?.isCollapsed === false) return;
      const moving = selected && (fixed.current === selected[1] ? selected[0] : selected[1]);
      if (altKey && !moving) return;
      const next = moving ? moving + (key === 'ArrowDown' ? 1 : -1) : follow.firstLine();
      if (next >= 1 && next <= count) {
        select(next, shiftKey);
        follow.reveal(next);
      }
    } else return;
    event.preventDefault();
  }

  // --- What is in the page ---

  const rows: ReactElement[] = [];
  const from = Math.min(shown.first, count);
  const to = Math.min(shown.last, count);
  const all = shown.kept.filter((at) => at <= count);
  const before = all.filter((at) => at < from);
  const after = all.filter((at) => at > to);
  let end = 0;
  const add = (at: number): void => {
    if (at > end + 1) rows.push(gap(rows.length, at - end - 1));
    end = at;
    const kind = kinds?.[at];
    const own = drawn ? marksOf.get(at) : undefined;
    rows.push(
      <Line
        key={at}
        line={at}
        text={textOf(lines, at)}
        tokens={tokens?.(at)}
        html={html?.(at)}
        change={kind === 1 ? 'added' : kind === 2 ? 'removed' : undefined}
        signs={kinds !== undefined}
        selectable={onSelectedChange !== undefined}
        selected={selected !== undefined && at >= selected[0] && at <= selected[1]}
        marks={own}
        current={own && current?.line === at ? current : undefined}
      />,
    );
  };
  for (const at of before) add(at);
  for (let at = from; at <= to; at++) add(at);
  for (const at of after) add(at);
  if (end < count) rows.push(gap(rows.length, count - end));

  return (
    <>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the press comes from the button of a line */}
      <div
        ref={joined}
        className="nd-code-view-box nd"
        role="table"
        aria-label={words.codeLines}
        aria-rowcount={count}
        // The keyboard scrolls the box.
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- allow keyboard scrolling
        tabIndex={0}
        dir="ltr"
        translate="no"
        data-nd-wrap={wrap ? '' : undefined}
        data-nd-digits={Math.max(2, Math.min(String(count).length, 7))}
        data-nd-signs={kinds ? '' : undefined}
        data-nd-marks={native && marksOf.size > 0 ? '' : undefined}
        onKeyDown={onKeyDown}
        onMouseDown={(event) => {
          if (numberOf(event) === undefined) return;
          // The button can leave the page, so the box has the focus. Shift must not select a text.
          event.preventDefault();
          view.current?.focus({ preventScroll: true });
        }}
        onClick={(event) => {
          const at = numberOf(event);
          if (at === undefined) return;
          if (!event.shiftKey && selected?.[0] === at && selected[1] === at) clear();
          else select(at, event.shiftKey);
        }}
        onCopy={(event: ClipboardEvent) => {
          const text = list.current ? selectedText(list.current, lines) : undefined;
          if (text === undefined) return;
          event.clipboardData.setData('text/plain', text);
          event.preventDefault();
        }}
      >
        <span ref={probe} className="nd-code-view-probe nd" aria-hidden="true" />
        <div ref={list} role="rowgroup" className="nd-code-view-lines nd-code-tokens nd">
          {rows}
        </div>
      </div>
      {onSelectedChange ? (
        <span role="status" className="nd-hidden nd">
          {selected ? words.codeSelected(...selected) : null}
        </span>
      ) : null}
    </>
  );
}

/** The place of lines that are not in the page. Its height is in an attribute, because a content policy blocks a style. */
function gap(key: number, lines: number): ReactElement {
  return (
    <svg
      key={`gap ${String(key)}`}
      className="nd-code-view-gap nd"
      aria-hidden="true"
      focusable="false"
      width="1"
      height={lines * lineHeight}
    />
  );
}

interface Highlights {
  found: Highlight;
  current: Highlight;
}

/** The name is made here, because the build reads each complete `nd-` text as a class. */
const named = (name: string): Highlight => {
  const old = CSS.highlights.get(`nd-code-${name}`);
  if (old) return old;
  const own = new Highlight();
  CSS.highlights.set(`nd-code-${name}`, own);
  return own;
};

/** The marks of all views, or nothing if the browser cannot do it. */
function highlights(): Highlights | undefined {
  if (typeof Highlight === 'undefined' || !('highlights' in CSS)) return undefined;
  return { found: named('found'), current: named('current') };
}

// --- One line ---

/** A line with more letters has no colors, because each color is an element. */
const longLine = 10_000;

interface LineProps {
  line: number;
  text: string;
  tokens: readonly CodeToken[] | undefined;
  html: string | undefined;
  change: Change | undefined;
  signs: boolean;
  selectable: boolean;
  selected: boolean;
  /** Only for a browser that needs elements for them */
  marks: readonly CodeMark[] | undefined;
  current: CodeMark | undefined;
}

const Line = memo(function Line({
  line,
  text,
  tokens,
  html,
  change,
  signs,
  selectable,
  selected,
  marks,
  current,
}: LineProps): ReactElement {
  const words = useCodeWords();
  const seen = text.length > longestLine ? text.slice(0, longestLine) : text;
  const colored = useMemo(() => {
    if (text.length > longLine) return undefined;
    if (html !== undefined) return readHtml(html, text);
    // A place in the text must be the same place in its parts.
    return tokens?.map((token) => token.text).join('') === text ? tokens : undefined;
  }, [text, tokens, html]);
  return (
    <div
      role="row"
      aria-rowindex={line}
      className="nd-code-view-line nd"
      data-nd-line={line}
      data-nd-change={change}
      data-nd-chosen={selected ? '' : undefined}
    >
      <span role="cell" className="nd-code-view-side nd">
        {selectable ? (
          <button
            type="button"
            tabIndex={-1}
            className="nd-code-view-press nd"
            aria-label={words.codeLine(line)}
            aria-pressed={selected}
            data-nd-n={line}
          />
        ) : (
          <span className="nd-code-view-number nd" data-nd-n={line} />
        )}
        {signs ? (
          <span
            className="nd-code-view-sign nd"
            data-nd-word={change && (change === 'added' ? words.codeLineAdded : words.codeLineRemoved)}
          />
        ) : null}
      </span>
      <span role="cell" className="nd-code-view-text nd" data-nd-text="">
        {marks
          ? cutMarks(colored ?? [{ text: seen }], marks, current).map(drawPiece)
          : (colored?.map(drawToken) ?? textParts(seen))}
      </span>
      {seen === text ? null : (
        <span role="cell" className="nd-code-view-more nd">
          … {words.codeMoreLetters(text.length - longestLine)}
        </span>
      )}
    </div>
  );
});

function drawPiece({ mark, ...token }: Piece, key: number): ReactNode {
  if (!mark) return drawToken(token, key);
  return (
    <mark key={key} className="nd-code-view-mark nd" data-nd-current={mark === 'current' ? '' : undefined}>
      {drawToken(token, 0)}
    </mark>
  );
}
