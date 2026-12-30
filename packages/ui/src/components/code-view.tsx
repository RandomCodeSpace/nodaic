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
  goneOf,
  groupSize,
  isWhole,
  linesOf,
  placeOf,
  longestLine,
  rangeOf,
  readHtml,
  textOf,
  textParts,
  type Change,
  type CodeGone,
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

export type { CodeGone, CodeMark, CodeRange } from './code-lines.ts';

interface CodeViewBase<Label extends string> extends Omit<NativeProps<'section'>, 'children' | 'aria-label'> {
  /** The name for a screen reader, for example the path of the file. */
  label: Name<Label>;
  /**
   * `well` stands alone and has the ground of all code. `plain` has no ground, no corners and no edge: the panel around it is
   * its surface.
   */
  variant?: 'well' | 'plain';
  /** Breaks long lines. Without it, the view scrolls to the side and the numbers stay. */
  wrap?: boolean;
  /**
   * The box that scrolls, for example to keep its `scrollTop` for each tab. Read it in the `scroll` event, and set it in a
   * layout effect.
   */
  scrollRef?: Ref<HTMLDivElement> | undefined;
  /** Lines with a plus sign and the color of an added line. */
  added?: readonly CodeRange[];
  /** Lines of `code` with a minus sign and the color of a removed line, for example in a file that a change deletes. */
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

/** The colors come from your highlighter. In a long file, the view asks only for the lines near the screen. */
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

type CodeOld =
  | {
      /** Lines that are not in `code` any more. A small button stands at their place, and a press shows them there. */
      gone: readonly CodeGone[] | undefined;
      /** A person opened the old lines of a place. It does not run when they close. */
      onGoneOpen?: (before: number) => void;
    }
  | { gone?: never; onGoneOpen?: never };

type CodeGoal =
  | {
      /** Goes to this line, or to these lines, and lights them. They keep a mark until the next goal. */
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
  CodeOld &
  CodeGoal &
  CodeSelection &
  CodeSearch;

const states = ['ready', 'loading', 'cut', 'binary', 'failed'] as const;

/** A complete file with line numbers. It is fast also for very many lines. */
export const CodeView = withRef(function CodeView<Label extends string>(
  {
    label,
    variant = 'well',
    code,
    state = 'ready',
    message,
    onRetry,
    wrap = false,
    added,
    removed,
    gone,
    onGoneOpen,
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
  const places = useMemo(() => goneOf(gone, lines.length), [gone, lines.length]);
  const present = now !== 'binary' && (lines.length > 0 || places.size > 0);
  return (
    <section
      {...rest}
      ref={ref}
      aria-label={label}
      aria-busy={now === 'loading' || undefined}
      className={cx('nd-code-view', className)}
      data-variant={variant === 'plain' ? 'plain' : undefined}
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
      {present && lines.length === 0 ? <p className="nd-code-view-empty nd">{words.codeEmpty}</p> : null}
      {present ? (
        <View
          lines={lines}
          gone={places}
          onGoneOpen={(place) => {
            // The number of the application, also if it is outside of the file
            const own = gone?.find(({ before }) => placeOf(before, lines.length) === place);
            onGoneOpen?.(own?.before ?? place);
          }}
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
  gone: ReadonlyMap<number, readonly string[]>;
  onGoneOpen: (place: number) => void;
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
const noPlace: ReadonlySet<number> = new Set();

/** The part of a range in a group, or zeros. */
const cut = (range: readonly [number, number] | undefined, at: number, to: number): [number, number] => {
  const [a, b] = range ? [Math.max(at, range[0]), Math.min(to, range[1])] : [0, 0];
  return b > 0 && a <= b ? [a, b] : [0, 0];
};

/** The line of the number that a person presses. */
const numberOf = (event: MouseEvent): number | undefined => {
  const button = event.target instanceof Element ? event.target.closest('.nd-code-view-press') : null;
  return button ? Number(button.closest('[data-nd-line]')?.getAttribute('data-nd-line')) : undefined;
};

function View(props: ViewProps): ReactElement {
  const { lines, gone, wrap, added, removed, tokens, html, line, jump, onSelectedChange, marks, current } =
    props;
  const words = useCodeWords();
  const view = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(view, props.scrollRef);
  const list = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const follower = useRef<CodeFollower>(null);
  const count = lines.length;
  const whole = useMemo(() => isWhole(lines), [lines]);
  const [near, setShown] = useState<Shown>(firstShown);
  const shown = useMemo(() => (whole ? { first: 1, last: count, kept: none } : near), [whole, count, near]);
  const [open, setOpen] = useState(noPlace);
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

  /** Only the marks near the screen, because very many of them make a browser slow. */
  const drawMarks = useRef((): void => undefined);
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
      onNear: () => drawMarks.current(),
    });
    follower.current = follow;
    return () => {
      follow.end();
      follower.current = null;
    };
  }, []);

  useLayoutEffect(() => inside(() => follower.current?.update({ lines, wrap, whole, gone, open }, shown)));

  const presentMark = current && `${String(current.line)} ${String(current.from)} ${String(current.to)}`;
  const wanted = useRef<CodeMark>(undefined);
  useLayoutEffect(() => {
    if (!current) return;
    wanted.current = current;
    inside(() => follower.current?.reveal(current.line));
    // oxlint-disable-next-line react/exhaustive-deps -- a new object for the same place does not scroll
  }, [presentMark]);

  const goal = rangeOf(line, count);
  const [goalFrom, goalTo] = goal ?? [];
  useLayoutEffect(() => {
    if (goalFrom !== undefined && goalTo !== undefined)
      inside(() => follower.current?.goTo(goalFrom, goalTo, true));
  }, [goalFrom, goalTo, jump]);

  // The lines of a jump are in the page only after some steps.
  useLayoutEffect(() => {
    const mark = wanted.current;
    const row = mark && list.current?.querySelector(`[data-nd-line="${String(mark.line)}"]`);
    const range = row && rangeIn(row, mark.from, mark.to);
    if (!range) return;
    wanted.current = undefined;
    follower.current?.revealPart(range);
  });

  useLayoutEffect(() => {
    const all = highlights();
    if (!native || !all || marksOf.size === 0) return undefined;
    let own: [Highlight, Range][] = [];
    const forget = (): void => {
      for (const [set, range] of own) set.delete(range);
      own = [];
    };
    drawMarks.current = () => {
      forget();
      const [from, to] = follower.current?.near() ?? [1, 0];
      for (const row of list.current?.querySelectorAll('[data-nd-line]') ?? none) {
        const at = Number(row.getAttribute('data-nd-line'));
        if (at < from || at > to) continue;
        for (const mark of marksOf.get(at) ?? none) {
          const range = rangeIn(row, mark.from, mark.to);
          if (range) own.push([mark === current ? all.current : all.found, range]);
        }
      }
      for (const [set, range] of own) set.add(range);
    };
    drawMarks.current();
    return () => {
      forget();
      drawMarks.current = () => undefined;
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
  // --- The buttons of the old lines ---

  const buttonOf = (place: number): HTMLButtonElement | null =>
    list.current?.querySelector(`[data-nd-gone="${String(place)}"]`) ?? null;
  /** All of these buttons are one stop for the Tab key. */
  const stop = (next: number): void => {
    for (const old of list.current?.querySelectorAll<HTMLElement>('[data-nd-gone][tabindex="0"]') ?? none)
      old.tabIndex = -1;
    const button = buttonOf(next);
    if (button) button.tabIndex = 0;
  };
  const show = (place: number): void => follower.current?.keep(Math.min(place, count));
  useLayoutEffect(() => {
    const [first] = gone.keys();
    if (first !== undefined && !list.current?.querySelector('[data-nd-gone][tabindex="0"]')) stop(first);
  });
  /** The next button from the place of the reader, and from a button the one above or below it. */
  function moveToGone(event: KeyboardEvent): void {
    const { key, target } = event;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const places = [...gone.keys()];
    if (target === view.current) {
      const reader = follower.current?.firstLine() ?? 1;
      const next = places.find((place) => place >= reader) ?? places.at(-1);
      if (key !== 'Tab' || event.shiftKey || next === undefined) return;
      show(next);
      // The browser itself moves the focus now.
      stop(next);
      return;
    }
    const own = target instanceof Element ? target.getAttribute('data-nd-gone') : null;
    if (own === null || event.shiftKey || (key !== 'ArrowDown' && key !== 'ArrowUp')) return;
    event.preventDefault();
    const next = places[places.indexOf(Number(own)) + (key === 'ArrowDown' ? 1 : -1)];
    if (next === undefined) return;
    show(next);
    follower.current?.reveal(Math.min(next, count));
    stop(next);
    buttonOf(next)?.focus({ preventScroll: true });
  }

  function onKeyDown(event: KeyboardEvent): void {
    const follow = follower.current;
    if (gone.size > 0) moveToGone(event);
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

  const common = {
    lines,
    gone,
    kinds,
    tokens,
    html,
    selectable: onSelectedChange !== undefined,
    marksOf: drawn ? marksOf : undefined,
  };
  const hasPlace = (from: number, to: number): boolean => {
    if (open.size > 0) for (const place of gone.keys()) if (place >= from && place <= to) return true;
    return false;
  };
  const rows: ReactElement[] = [];
  if (count === 0)
    rows.push(<Gone key="gone" place={1} texts={gone.get(1) ?? none} open={open.has(1)} last />);
  else if (whole)
    for (let at = 1; at <= count; at += groupSize) {
      const to = Math.min(count, at + groupSize - 1);
      const [chosenFrom, chosenTo] = cut(selected, at, to);
      const [marked, markedTo] = cut(goal, at, to);
      rows.push(
        <Group
          key={at}
          {...common}
          first={at}
          last={to}
          open={hasPlace(at, to === count ? to + 1 : to) ? open : noPlace}
          from={chosenFrom}
          to={chosenTo}
          goalFrom={marked}
          goalTo={markedTo}
          goalStart={goal?.[0] === marked}
          current={drawn && current && current.line >= at && current.line <= to ? current : undefined}
        />,
      );
    }
  else {
    const lastShown = Math.min(shown.last, count);
    const kept = shown.kept.filter((at) => at <= count);
    let end = 0;
    const add = (at: number): void => {
      if (at > end + 1) rows.push(gap(rows.length, at - end - 1));
      end = at;
      rows.push(drawLine(at, { ...common, open, current: drawn ? current : undefined }, selected, goal));
    };
    for (const at of kept.filter((each) => each < shown.first)) add(at);
    for (let at = shown.first; at <= lastShown; at++) add(at);
    for (const at of kept.filter((each) => each > lastShown)) add(at);
    if (end < count) rows.push(gap(rows.length, count - end));
  }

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
        data-nd-marks={native && marksOf.size > 0 ? '' : undefined}
        onKeyDown={onKeyDown}
        onMouseDown={(event) => {
          if (numberOf(event) === undefined) return;
          // The button can leave the page, so the box has the focus. Shift must not select a text.
          event.preventDefault();
          view.current?.focus({ preventScroll: true });
        }}
        onFocus={({ target }) => {
          const place = target.getAttribute('data-nd-gone');
          if (place !== null) stop(Number(place));
        }}
        onClick={(event) => {
          const button = event.target instanceof Element ? event.target.closest('[data-nd-gone]') : null;
          if (button) {
            const next = new Set(open);
            const place = Number(button.getAttribute('data-nd-gone'));
            const isNew = !next.delete(place);
            if (isNew) next.add(place);
            setOpen(next);
            if (isNew) props.onGoneOpen(place);
            return;
          }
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
        <div
          ref={list}
          role={whole ? undefined : 'rowgroup'}
          className="nd-code-view-lines nd-code-tokens nd"
        >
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

/** What each line needs to know of the file. */
interface FileProps {
  lines: readonly string[];
  gone: ReadonlyMap<number, readonly string[]>;
  open: ReadonlySet<number>;
  kinds: Uint8Array | undefined;
  tokens: ViewProps['tokens'];
  html: ViewProps['html'];
  selectable: boolean;
  /** Only for a browser that needs elements for the marks */
  marksOf: ReadonlyMap<number, readonly CodeMark[]> | undefined;
  current: CodeMark | undefined;
}

function drawLine(
  line: number,
  { lines, gone, open, kinds, tokens, html, selectable, marksOf, current }: FileProps,
  selected: readonly [number, number] | undefined,
  goal: readonly [number, number] | undefined,
  /** The range starts in this part of the file. */
  isStart = true,
): ReactElement {
  const isChosen = selected !== undefined && line >= selected[0] && line <= selected[1];
  const isGoal = goal !== undefined && line >= goal[0] && line <= goal[1];
  const kind = kinds?.[line];
  const marks = marksOf?.get(line);
  const row = (
    <Line
      key={line}
      line={line}
      text={textOf(lines, line)}
      tokens={tokens?.(line)}
      html={html?.(line)}
      change={kind === 1 ? 'added' : kind === 2 ? 'removed' : undefined}
      short={gone.has(line) || (line === lines.length && gone.has(line + 1))}
      selectable={selectable}
      selected={isChosen}
      goal={isGoal ? (isStart && line === goal[0] ? 'first' : 'next') : undefined}
      marks={marks}
      current={marks && current?.line === line ? current : undefined}
    />
  );
  const before = gone.get(line);
  const after = line === lines.length ? gone.get(line + 1) : undefined;
  if (!before && !after) return row;
  return (
    <div key={line} role="none" className="nd-part nd" data-nd-item={line}>
      {before ? (
        <Gone
          place={line}
          texts={before}
          open={open.has(line)}
          ground={kind === 1 ? 'added' : kind === 2 ? 'removed' : isChosen ? 'chosen' : undefined}
        />
      ) : null}
      {row}
      {after ? <Gone place={line + 1} texts={after} open={open.has(line + 1)} last /> : null}
    </div>
  );
}

/**
 * The button of some old lines, and the lines while they are open. The button has no height, so it lies on the row that is
 * at its place: the line, or the first old line.
 */
const Gone = memo(function Gone({
  place,
  texts,
  open,
  ground,
  last = false,
}: {
  place: number;
  texts: readonly string[];
  open: boolean;
  /** What the line below the button is, for its color. */
  ground?: Change | 'chosen' | undefined;
  /** After the last line. The button needs a row there. */
  last?: boolean;
}): ReactElement {
  const words = useCodeWords();
  return (
    <>
      <div role="none" className="nd-code-view-place nd" data-nd-open={open ? '' : undefined} />
      <div role="row" className="nd-code-view-spot nd" data-nd-change={open ? 'removed' : ground}>
        <span role="cell" className="nd-code-view-end nd">
          <button
            type="button"
            tabIndex={-1}
            className="nd-code-view-gone nd"
            aria-expanded={open}
            aria-label={words.codeGone(texts.length)}
            data-nd-gone={place}
            data-nd-count={texts.length > 999 ? '−999+' : `−${String(texts.length)}`}
          />
        </span>
      </div>
      {open
        ? texts.map((text, at) => (
            <div
              // oxlint-disable-next-line react/no-array-index-key -- an old line has only its place
              key={at}
              role="row"
              className="nd-code-view-line nd"
              data-nd-change="removed"
              data-nd-old={last ? 'after' : 'before'}
            >
              <span role="cell" className="nd-code-view-side nd">
                <span className="nd-code-view-number nd" />
                <span className="nd-code-view-sign nd" data-nd-word={words.codeLineRemoved} />
              </span>
              <span role="cell" className="nd-code-view-text nd" data-nd-short={at === 0 ? '' : undefined}>
                {textParts(text.slice(0, longestLine))}
              </span>
            </div>
          ))
        : null}
      {last && !open ? (
        <div role="none" className="nd-code-view-line nd" data-nd-old="after">
          <span className="nd-code-view-side nd">
            <span className="nd-code-view-number nd" />
          </span>
        </div>
      ) : null}
    </>
  );
});

/** 50 lines. It draws only if something in it is new, and the browser skips it while it is far from the screen. */
const Group = memo(function Group({
  first,
  last,
  from,
  to,
  goalFrom,
  goalTo,
  goalStart,
  ...file
}: FileProps & {
  first: number;
  last: number;
  /** The selected lines in this group, or 0. */
  from: number;
  to: number;
  /** The lines of the last jump in this group, or 0, and if their first one is here. */
  goalFrom: number;
  goalTo: number;
  goalStart: boolean;
}): ReactElement {
  const rows: ReactElement[] = [];
  const [selected, goal] = [
    from ? ([from, to] as const) : undefined,
    goalFrom ? ([goalFrom, goalTo] as const) : undefined,
  ];
  for (let line = first; line <= last; line++) rows.push(drawLine(line, file, selected, goal, goalStart));
  return (
    <div role="rowgroup" className="nd-code-view-group nd">
      {rows}
    </div>
  );
});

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
  /** The button of old lines needs room at the end of the line. */
  short: boolean;
  selectable: boolean;
  selected: boolean;
  /** The line is one of the last jump. */
  goal: 'first' | 'next' | undefined;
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
  short,
  selectable,
  selected,
  goal,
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
      // Only one line can be the present one, so it is the first line of a range.
      aria-current={goal === 'first' ? 'location' : undefined}
      className="nd-code-view-line nd"
      data-nd-line={line}
      data-nd-goal={goal}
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
        {change ? (
          <span
            className="nd-code-view-sign nd"
            data-nd-word={change === 'added' ? words.codeLineAdded : words.codeLineRemoved}
          />
        ) : null}
      </span>
      <span
        role="cell"
        className="nd-code-view-text nd"
        data-nd-text=""
        data-nd-short={short ? '' : undefined}
      >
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
