'use client';

/* oxlint-disable jsx-a11y/prefer-tag-over-role -- a fieldset is for the fields of a form */

import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type FocusEvent,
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
import { highlights, pickAttribute, rangeIn, selectedText } from './code-files-copy.ts';
import { DrawnSlices, type LineColors } from './code-files-lines.tsx';
import {
  between,
  columnsOf,
  firstFiles,
  firstLines,
  guessHeight,
  hasLine,
  isTooLong,
  lineAt,
  mostCells,
  narrow,
  narrowHead,
  noUse,
  partsOf,
  phone,
  rowAt,
  sameUse,
  sliceLength,
  spanOf,
  tight,
  unknownSize,
  wide,
  type Span,
  type Used,
} from './code-files-page.ts';
import { FilePart, GroupHead, type CodeFilesAction, type Host } from './code-files-part.tsx';
import {
  codePlanner,
  expressionOf,
  findIn,
  findLine,
  foldKey,
  goneAt,
  groupOf,
  hunkAt,
  linesIn,
  openKey,
  placeKey,
  placeOfLine,
  rowsIn,
  runsOf,
  type CodeFile,
  type CodeLines,
  type CodeMark,
  type CodePiece,
  type CodePlace,
  type CodePlan,
  type CodeReverted,
  type CodeGroup,
  type FilePlace,
  type FilePlan,
  type Found,
  type MarkSpan,
  type Section,
  type Slice,
} from './code-files-plan.ts';
import { useCodeFilesWords } from './code-files-words.ts';
import { readHtml, type CodeRange } from './code-lines.ts';
import type { CodeToken } from './code-token.tsx';
import { cx } from './cx.ts';
import type { DiffPlace, DiffSide } from './diff-lines.ts';
import type { DiffHunk } from './diff-parse.ts';
import { FindBar, type FindControl, type Found as Hits } from './find-bar.tsx';
import { flash } from './flash.ts';
import type { NativeProps } from './native-props.ts';
import { nearMemory, type NearMemory, type NearPlace, type NearReader } from './near-view.ts';
import { onPage } from './page-events.ts';
import { watchClicks } from './press-guard.ts';
import { nextStop, nothingHasFocus, tabStops } from './tab-stops.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useNearView } from './use-near-view.ts';
import { visitsOf } from './visits.ts';
import { sameValue } from './same-value.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { useStarted } from './use-started.ts';
import { withRef } from './with-ref.ts';

export type { CodeFilesAction } from './code-files-part.tsx';
export {
  withMoreLines,
  type CodeFile,
  type CodeFileState,
  type CodeGroup,
  type CodeLines,
  type CodeMark,
  type CodePlace,
  type CodeReverted,
  type FilePlace,
} from './code-files-plan.ts';
export type { CodeGone, CodeRange } from './code-lines.ts';
export type { DiffPlace, DiffSide } from './diff-lines.ts';
export * from './diff-parse.ts';

/** A line, as your highlighter needs it. */
export interface CodeLine extends DiffPlace {
  text: string;
}

export interface CodeFilesControl {
  /**
   * Goes to a file, or to a line or a range of it, and opens the file if it is folded. If the line is not there yet, the view
   * goes to it when it comes. `false`: the file is not in the list. If a path can be in two groups, give the group too.
   */
  goTo: (file: string | FilePlace, lines?: CodeRange, side?: DiffSide) => boolean;
  /** Goes to the next change of the open files, or with -1 to the one before. `false`: there is none. */
  nextChange: (step?: 1 | -1) => boolean;
  /**
   * Finds a text in all files, also in those that are folded or not in the page, marks it and goes to it. With the same text
   * and a `step`, it goes to the next one or the one before. An empty text ends it. `at` is the present one, from one. If a longer
   * text has no result, the view goes back to the place before the search.
   */
  find: (text: string, step?: 1 | -1) => { at: number; count: number };
  /** Opens a line with a field for `find`, above the files. The lines stay where they are. */
  openFind: () => void;
  /** Folds all files. The file that the reader looks at stays in view, and a remark with typed words stays below its head. */
  foldAll: () => void;
  /** Opens all files. */
  openAll: () => void;
}

interface CodeFilesBase<Label extends string> extends Omit<
  NativeProps<'div'>,
  'children' | 'aria-label' | 'role'
> {
  /** The name of the view for a screen reader. */
  label: Name<Label>;
  /** Shows the head of each file. Leave it out only if the panel around one file has its name. */
  heads?: boolean | undefined;
  /** Shows the status as a tag. Without it, a tag shows for each status but `changed`, because that is the normal one. */
  statusTag?: boolean | undefined;
  /**
   * Breaks long lines. Without a value, a `sheet` and a narrow view do it. In a wide view of a different `variant`, each file scrolls
   * to the side alone.
   */
  wrap?: boolean | undefined;
  /**
   * The old lines at the left and the new ones at the right, in a view of 1,100 px and more. In a more narrow one, and for a
   * complete file, there is one column. Its lines always break.
   */
  sideBySide?: boolean | undefined;
  /**
   * The view shows the two sides now, or one column again. It runs only when this changes, and a view starts with one column. So
   * a switch for `sideBySide` can say that there is no room.
   */
  onSideBySideChange?: ((isShown: boolean) => void) | undefined;
  /** Something at the end of the head, for example a button that opens the file. */
  aside?: ((file: CodeFile, group?: string) => ReactNode) | undefined;
  /** The buttons in the bar of a hunk. For a complete file, the hunk is a change, and has only the changed lines. */
  hunkActions?: ((hunk: DiffHunk, file: CodeFile, group?: string) => readonly CodeFilesAction[]) | undefined;
  /**
   * Each hunk has a bar, and a complete file has one above each change, for example "Change 1 of 2". With `hunkActions`, the bars
   * are always there.
   */
  hunkBars?: boolean | undefined;
  /**
   * The person needs the lines of a file: a `waiting` one comes near, or somebody pressed the button of a `large` or a `failed`
   * one.
   */
  onNeedLines?: ((path: string, group?: string) => void) | undefined;
  /** Shows a button for the unchanged lines before a hunk. The numbers are the ones of the new file. See `withMoreLines`. */
  onMoreLines?: ((path: string, from: number, to: number, group?: string) => void) | undefined;
  /**
   * The lines that are gone show from the start, and a press on their button hides them. Without it, a press shows them. A new
   * value counts for all of them again.
   */
  defaultGoneOpen?: boolean | undefined;
  /** A person opened or closed the lines that are gone at this place. */
  onGoneOpenChange?: ((isOpen: boolean, path: string, before: number, group?: string) => void) | undefined;
  /** A press on the number of a line, or with Shift on a range. With a finger, all of the line is the number. */
  onLinesPress?: ((lines: CodeLines) => void) | undefined;
  /** The lines with a mark, for example the ones in the address of the page. */
  selected?: CodeLines | undefined;
  /** Lines with a color, for example the ones of a script that delete a file. A changed line keeps its green or red. */
  marks?: readonly CodeMark[] | undefined;
  /** Something of your own below a line, for example a remark. A new one takes the focus. */
  places?: readonly CodePlace[] | undefined;
  /**
   * What is in such a place. It stays in the page while a person uses it, also if the line is far away. `isLost`: the line is
   * not there, and the place stands at the start of the file.
   */
  renderPlace?: ((place: CodePlace, isLost: boolean) => ReactNode) | undefined;
  /**
   * What the person took back. For a part of a file, take its hunk out of `files`, and keep its file, also without a hunk. A line
   * stands at the place of the part, and what the reader looks at does not move. Without a `line`, it is the complete file.
   */
  reverted?: readonly CodeReverted[] | undefined;
  /** The person wants it back: give the hunk or the file again, and take it out of `reverted`. */
  onUndoRevert?: ((reverted: CodeReverted) => void) | undefined;
  /**
   * The colors of a line, as tokens or as the HTML of a highlighter. The view asks only for lines that a person sees, after the
   * scroll. Give a new function when there are new colors.
   */
  colors?: ((line: CodeLine, file: CodeFile) => readonly CodeToken[] | string | undefined) | undefined;
}

/** Only a `well` has a ground beside its cards. */
type CodeFilesLook =
  | {
      /**
       * The head of a file stands on the surface around it. Below it, `well` has the ground of all code. `plain` has no ground, no
       * corners and no edge: the panel around it is its surface. `sheet` is for a panel with many files: each head is a bar with the
       * name first, all code is on the lightest ground, and a line has one number.
       */
      variant?: 'well' | 'plain' | 'sheet' | undefined;
      flush?: undefined;
    }
  | {
      variant?: 'well' | undefined;
      /**
       * The cards of a `well` start and end in one line with the other parts of the page. The ground of the view, 16 px at each
       * side, lies in the space beside them, so the page needs this space.
       */
      flush?: boolean | undefined;
    };

type CodeFilesList =
  | {
      /** The changes or the complete files. For an equal file, the order and the object do not count, but its `hunks` or `code`. */
      files: readonly CodeFile[];
      groups?: undefined;
    }
  | {
      files?: undefined;
      /** Files with titles, for example the ones that are committed and the others. The callbacks then get the `id` of the group. */
      groups: readonly CodeGroup[];
    };

export type CodeFilesProps<Label extends string = string> = CodeFilesBase<Label> &
  CodeFilesLook &
  CodeFilesList &
  (
    | {
        size?: undefined;
        /** A name for this view. It then keeps its place, and what is folded and open, for the next visit. */
        memory?: string | undefined;
        /** Where the view starts, if it has no place of a visit. */
        start?: (FilePlace & { lines?: CodeRange | undefined; side?: DiffSide | undefined }) | undefined;
        /** The first file in view is a different one now. */
        onSeen?: ((path: string, group?: string) => void) | undefined;
        control?: Ref<CodeFilesControl> | undefined;
        /**
         * The search of a browser finds only what is near the view. With `keys`, Ctrl+F and Cmd+F open the one of the view while the
         * focus is in it, and a second press opens the one of the browser. Without it, only `openFind` opens it.
         */
        search?: 'keys' | undefined;
      }
    | {
        /** In a text: as high as its lines. It shows 400 lines, and then a button that shows all. */
        size: 'small';
        memory?: undefined;
        start?: undefined;
        onSeen?: undefined;
        control?: undefined;
        search?: undefined;
      }
  );

const nothing: ReadonlySet<string> = new Set();

/** The place of the reader, and where its piece was. The file can have different lines in the next visit. */
interface KeptPlace {
  place: NearPlace;
  /** The piece of the place. */
  piece: CodePiece | undefined;
}

/** The place in the lines of this visit. If its file changed, it stays near the same line, or at least in the same file. */
function placeAgain(
  { place, piece }: KeptPlace,
  pieces: readonly CodePiece[],
  heightOf: (piece: CodePiece) => number,
): NearPlace | undefined {
  if (place.end || !piece) return place;
  const at = piece.kind === 'lines' ? piece.at : -1;
  const same = pieces.find(({ key }) => key === piece.key);
  if (same && (same.kind !== 'lines' || same.at === at)) return place;
  const own = pieces.find((each) => hasLine(each, piece.file, at));
  if (own)
    return { key: own.key, above: place.above + (heightOf(own) * (at - own.at)) / (own.to - own.from) };
  const head = pieces.find(({ file }) => file === piece.file);
  return head && { key: head.key, above: 0 };
}

/** What a view keeps for the next visit. */
class Visit {
  readonly near: NearMemory = nearMemory();
  #place: KeptPlace | undefined;
  #folds: ReadonlySet<string> = nothing;
  #open: ReadonlySet<string> = nothing;
  get place(): KeptPlace | undefined {
    return this.#place;
  }
  get folds(): ReadonlySet<string> {
    return this.#folds;
  }
  keepPlace(place: NearPlace | undefined, pieces: readonly CodePiece[]): void {
    this.#place = place && { place, piece: pieces.find(({ key }) => !place.end && key === place.key) };
  }
  keepFolds(folds: ReadonlySet<string>): void {
    this.#folds = folds;
  }
  /** The lines that are gone, where the person opened or closed them. */
  get open(): ReadonlySet<string> {
    return this.#open;
  }
  keepOpen(open: ReadonlySet<string>): void {
    this.#open = open;
  }
}

const visitOf = visitsOf(() => new Visit());

const noPlaces: readonly CodePlace[] = [];
const noReverted: readonly CodeReverted[] = [];
/**
 * The letters of the first lines cost the most when the view opens, so there are only some more than a person sees. A line is
 * three elements, so not as many of them stay in the page as in a list of rows.
 */
const steps = { first: 0.25, most: 10 };
const roomKey = ' room';
/** A search asks for the lines of so many files at the same time. */
const asksAtOnce = 20;

/** The size that the last view had. The next one starts with it. */
let lastSize = unknownSize;

const keyOf = (piece: CodePiece): string => piece.key;
/** All that is not a part of the head, but has a press of its own. */
const controls = 'a, button, input, select, textarea, label, summary, [role="button"], .nd-listing-aside';

/** The view did not move. */
const isPlace = (one: NearPlace, two: NearPlace): boolean =>
  !one.end && !two.end && one.key === two.key && Math.abs(one.above - two.above) < 2;

/** A line that the reader saw, and how far it was from the start of the view. */
interface SeenLine {
  file: string;
  place: DiffPlace;
  top: number;
}

/** What the focus goes to in a head: the button that folds the file, or the one that brings it back. */
const headStops = '.nd-listing-fold, [data-nd-back] > button';

/** What a person can type words in. */
const fields =
  'textarea, [contenteditable], input:not([type=checkbox], [type=radio], [type=range], [type=button], [type=submit], [type=hidden])';

/** The lines of one or many files: changes, or complete files. It draws only what is near the view, and scrolls itself. */
export const CodeFiles = withRef(function CodeFiles<Label extends string>(
  {
    label,
    files,
    groups,
    variant = 'well',
    flush = false,
    size,
    heads = true,
    statusTag,
    wrap,
    sideBySide = false,
    onSideBySideChange,
    aside,
    hunkActions,
    hunkBars = false,
    onNeedLines,
    onMoreLines,
    defaultGoneOpen: goneOpen = false,
    onGoneOpenChange,
    onLinesPress,
    selected,
    marks,
    places = noPlaces,
    renderPlace,
    reverted = noReverted,
    onUndoRevert,
    colors,
    memory,
    start,
    onSeen,
    control,
    search: searchBy,
    className,
    onClick,
    onKeyDown,
    onCopy,
    onFocus,
    onBlur,
    onMouseDown,
    ...rest
  }: CodeFilesProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const small = size === 'small';
  const isSheet = variant === 'sheet';
  const words = useCodeFilesWords();
  const hasStarted = useStarted();
  useScrollMark();
  useEffect(() => watchClicks(), []);
  const [visit] = useState(() => visitOf(memory));
  const [folds, setFolds] = useState(visit.folds);
  const [open, setOpen] = useState(visit.open);
  const [planner] = useState(codePlanner);
  // The first picture knows only the files that fill it. 400 files with 30,000 lines would make it wait.
  const [isWhole, setWhole] = useState(small || start !== undefined || visit.place !== undefined);
  const sections = useMemo((): readonly Section[] => groups ?? [{ files }], [groups, files]);
  const given = useMemo(() => (isWhole ? sections : firstFiles(sections)), [isWhole, sections]);
  useEffect(() => {
    if (isWhole) return undefined;
    const later = setTimeout(() => setWhole(true));
    return () => clearTimeout(later);
  }, [isWhole]);
  const bars = hunkBars || hunkActions !== undefined;
  const [used, setUsed] = useState<Used>(noUse);
  const written = used.places;
  const [measured, setMeasured] = useState(lastSize);
  const sizeNow = hasStarted ? measured : unknownSize;
  const isTwo = sideBySide && sizeNow.view >= wide;
  const lastTwo = useRef(false);
  useEffect(() => {
    if (lastTwo.current === isTwo) return;
    lastTwo.current = isTwo;
    onSideBySideChange?.(isTwo);
    // oxlint-disable-next-line react/exhaustive-deps -- only a new form is news
  }, [isTwo]);
  const plan = useMemo(
    () =>
      planner({
        sections: given,
        folds,
        open,
        goneOpen,
        places,
        reverted,
        written,
        heads,
        sideBySide: isTwo,
        bars,
      }),
    [planner, given, folds, open, goneOpen, places, reverted, written, heads, isTwo, bars],
  );

  // --- What is in the page ---

  const [all, setAll] = useState(false);
  const [room, setRoom] = useState(0);
  const total = useMemo(
    () =>
      small
        ? plan.pieces.reduce((sum, piece) => sum + (piece.kind === 'lines' ? piece.to - piece.from : 0), 0)
        : 0,
    [plan, small],
  );
  const isCut = small && !all && isTooLong(total);
  const items = useMemo((): readonly CodePiece[] => {
    if (isCut) return firstLines(plan.pieces);
    return room > 0 ? [...plan.pieces, { kind: 'room', key: roomKey, file: '', height: room }] : plan.pieces;
  }, [plan, isCut, room]);

  const breaks = (width: number): boolean => wrap ?? (isSheet || width < narrow);
  const guess = (piece: CodePiece, width: number): number =>
    guessHeight(
      piece,
      plan.files.get(piece.file),
      { width, letter: measured.letter },
      {
        breaks: breaks(width),
        isSheet,
      },
    );

  const probe = useRef<HTMLSpanElement>(null);
  const lastMeasured = useRef(measured);
  const startPlace = (): NearPlace | undefined => {
    if (visit.place) return placeAgain(visit.place, plan.pieces, (piece) => guess(piece, measured.width));
    if (!start) return undefined;
    const id = plan.idOf(start);
    const own = id === undefined ? undefined : plan.files.get(id);
    if (!own) return undefined;
    const first = start.lines !== undefined ? spanOf(own, start.lines, start.side)?.[0] : undefined;
    const slice =
      first === undefined ? undefined : plan.pieces.find((piece) => hasLine(piece, own.id, first));
    const key = slice?.key ?? plan.pieces.find(({ file }) => file === own.id)?.key;
    return key === undefined ? undefined : { key, above: 0 };
  };
  const [firstPlace] = useState(startPlace);
  /** Runs when the list rests. It is set below. */
  const atRestNow = useRef((): void => undefined);
  const near = useNearView<CodePiece>({
    items,
    keyOf,
    guess,
    start: firstPlace,
    memory: visit.near,
    steps,
    elements: (body) => body.querySelectorAll('[data-nd-piece]'),
    keepsUsed: true,
    whole: small,
    edge: (piece) => headEnd(piece.file),
    shift: (reader) => {
      const own = drawn.byKey.get(reader.key);
      const file = own && latest.current.plan.files.get(own.piece.file);
      if (!own || !file) return 0;
      const { row, top } = rowIn(own.piece, file, reader);
      const box = own.element.children[row]?.getBoundingClientRect();
      return box ? box.top - own.element.getBoundingClientRect().top - top : 0;
    },
    onStop: (place, isAtStart) => {
      if (!small) visit.keepPlace(isAtStart ? undefined : place, latest.current.items);
    },
    // One column and two sides have the lines in a different order, so the slices say nothing.
    onReplace: (reader) => {
      if (latest.current.isTwo !== isTwo) turned.current = lineOf(reader());
    },
    onRest: () => {
      const view = near.view.current;
      // Nobody sees the empty place any more.
      if (view && room > 0 && view.scrollHeight - view.scrollTop - view.clientHeight >= room) setRoom(0);
      atRestNow.current();
    },
  });
  const { first, end } = near.range;
  const joined = useJoinedRef(near.view, ref);

  const [drawn] = useState(() => new DrawnSlices());
  const parts = useMemo(() => partsOf(items, first, end, used), [items, first, end, used]);

  useLayoutEffect(() => {
    const [view, letter] = [near.view.current, probe.current];
    if (!view || !letter) return undefined;
    const look = (): void => {
      const { width } = letter.getBoundingClientRect();
      const inside = near.body.current?.clientWidth ?? 0;
      if (width === 0 || inside === 0) return;
      view.style.setProperty('--nd-listing-wide', `${String(inside)}px`);
      view.style.setProperty('--nd-listing-bar', `${String(letter.offsetHeight - letter.clientHeight)}px`);
      const next = { width: inside, letter: width, view: view.offsetWidth };
      lastSize = next;
      // Without a new size, React has nothing to do, for example at the return of a hidden page.
      if (sameValue(lastMeasured.current, next)) return;
      lastMeasured.current = next;
      setMeasured(next);
    };
    look();
    // The font can come later.
    const observer = new ResizeObserver(look);
    observer.observe(view);
    observer.observe(letter);
    return () => observer.disconnect();
    // oxlint-disable-next-line react/exhaustive-deps -- one observer for the life of the view
  }, []);

  // CSS says the sign of a line to a screen reader.
  useLayoutEffect(() => {
    const style = near.view.current?.style;
    style?.setProperty('--nd-listing-added', JSON.stringify(words.diffAddedLine));
    style?.setProperty('--nd-listing-removed', JSON.stringify(words.diffRemovedLine));
  }, [near.view, words]);

  // --- Places in the files ---

  const [goal, setGoal] = useState<{ file: string; first: DiffPlace; last: DiffPlace }>();
  const [search, setSearch] = useState<{ expression: RegExp; found: Found | undefined }>();
  /** A line that is not there yet. */
  const wanted = useRef<{ file: string; lines: CodeRange; side: DiffSide; top: number | undefined }>(
    undefined,
  );

  const now = { plan, items, folds, near: near.control, range: near.range, places, isTwo };
  const latest = useRef(now);

  const viewOf = (): HTMLElement | null => near.view.current;
  const headOf = (id: string): HTMLElement | null =>
    near.body.current?.querySelector<HTMLElement>(`[data-nd-file="${CSS.escape(id)}"] > .nd-listing-head`) ??
    null;
  /** Where the files start in the view: below the line of the search, if it is open. */
  const edge = (): number => viewOf()?.querySelector<HTMLElement>('.nd-listing-find')?.offsetHeight ?? 0;
  /** Where the lines of a file start in the view, while its head stays there. */
  const headEnd = (id: string): number =>
    edge() + (heads && !small ? (headOf(id)?.offsetHeight ?? (isSheet ? 32 : 40)) : 0);

  const setFold = (id: string, folded: boolean): void => {
    const file = latest.current.plan.files.get(id);
    if (!file) return;
    const next = new Set(latest.current.folds);
    if (folded === (file.file.viewed ?? false)) next.delete(foldKey(file));
    else next.add(foldKey(file));
    visit.keepFolds(next);
    flushSync(() => setFolds(next));
  };
  const isFolded = (id: string): boolean =>
    latest.current.plan.pieces.some((piece) => piece.kind === 'head' && piece.file === id && piece.folded);

  /** The head stays below the pointer. If the list is too short for that now, it gets an empty place at its end. */
  const toggle = (id: string): void => {
    const top = (): number =>
      (headOf(id)?.getBoundingClientRect().top ?? 0) - (viewOf()?.getBoundingClientRect().top ?? 0);
    const before = top();
    setFold(id, !isFolded(id));
    const { near: own } = latest.current;
    own.goTo(id, { to: before });
    const missing = Math.ceil(top() - before);
    if (missing < 1) return;
    flushSync(() => setRoom(room + missing));
    own.goTo(id, { to: before });
  };

  const setAllFolds = (folded: boolean): void => {
    const { plan: present, items: list, near: own, range } = latest.current;
    const top = list.slice((own.inView() ?? range).first).find(({ kind }) => kind !== 'room');
    // Only the files that do not start this way are in the list.
    const next = new Set(
      [...present.files.values()].filter(({ file: { viewed = false } }) => viewed !== folded).map(foldKey),
    );
    visit.keepFolds(next);
    flushSync(() => setFolds(next));
    // The engine holds what the reader sees. Lines that went away have only the head of their file.
    if (top && !latest.current.items.some(({ key }) => key === top.key)) own.goTo(top.file, { to: edge });
  };

  /** What stands above the lines of a change in a complete file: its bar, or the button of its old lines. */
  const startOf = (id: string, at: number): CodePiece | undefined =>
    latest.current.items.find(
      (piece) =>
        piece.file === id &&
        ((piece.kind === 'bar' && piece.at === at) || (piece.kind === 'gone' && piece.spot === at + 1)),
    );
  const elementOf = (piece: CodePiece | undefined): Element | null => {
    const name =
      piece?.kind === 'bar'
        ? `change="${String(piece.hunk)}"`
        : piece?.kind === 'gone'
          ? `gone="${String(piece.spot)}"`
          : undefined;
    if (!piece || name === undefined) return null;
    return (
      near.body.current?.querySelector(`[data-nd-file="${CSS.escape(piece.file)}"] [data-nd-${name}]`) ?? null
    );
  };

  /**
   * Goes to some lines. `light` shows them for a moment, and they keep a mark until the next jump. A change of a complete file has
   * something above its lines, and it can have no line at all.
   */
  const show = (id: string, [from, to]: Span, light: boolean, letters?: Span, above?: CodePiece): void => {
    if (isFolded(id)) setFold(id, false);
    const { plan: present, items: list, near: own } = latest.current;
    const file = present.files.get(id);
    const piece = above ?? list.find((each) => hasLine(each, id, from));
    const view = viewOf();
    if (!file || !piece || !view) return;
    const [one, two] = [from, to].map((at) => placeOfLine(lineAt(file, at)));
    if (light)
      flushSync(() => setGoal(one && two && to >= from ? { file: id, first: one, last: two } : undefined));
    const isShown = own.isShown();
    const { top, height } = view.getBoundingClientRect();
    /** All that must be in view, in its order. */
    const ends = (): (Element | null | undefined)[] => {
      const lines = to < from ? [] : [drawn.rowOf(id, from), drawn.rowOf(id, to)];
      if (!above) return lines;
      // The old lines at the end of the change
      const gone = elementOf(
        list.findLast((each) => each.kind === 'gone' && each.file === id && each.spot === to + 2),
      );
      return [elementOf(above), ...lines, ...(gone ? [gone.closest('.nd-listing-gone')] : [])];
    };
    const head = headEnd(id);
    const isSeen = ends().every((each) => {
      const box = each?.getBoundingClientRect();
      return box !== undefined && box.top >= top + head && box.bottom <= top + height;
    });
    if (!isShown || !isSeen) {
      const count = !above
        ? 0
        : list.reduce(
            (sum, each) =>
              each.kind === 'gone' && each.open && each.file === id && each.spot > from && each.spot < to + 3
                ? sum + each.to - each.from
                : sum,
            0,
          );
      // A hidden view has no sizes. The engine asks for them when somebody sees it.
      const isTall = (): boolean => (to - from + 1 + count) * 22 > (view.clientHeight - headEnd(id)) * 0.8;
      own.goTo(piece.key, {
        to: () => (isTall() ? headEnd(id) + (above ? 8 : 42) : 'middle'),
        part: () => {
          const rows = ends();
          const [firstRow, lastRow] = [rows[0], rows.at(-1)];
          if (isTall() || !firstRow || !lastRow) return firstRow ?? null;
          const range = document.createRange();
          range.setStartBefore(firstRow);
          range.setEndAfter(lastRow);
          return range;
        },
      });
    }
    toSide(drawn.textsOf(id, from)[0], letters);
    if (light) for (let at = from; at <= Math.min(to, from + 60); at += 1) flash(drawn.rowOf(id, at) ?? null);
    if (light && to < from) flash(elementOf(above));
  };

  const goToFile = (id: string): void => {
    latest.current.near.goTo(latest.current.items.find((piece) => piece.file === id)?.key ?? '', {
      to: edge,
    });
  };
  const goTo = (place: FilePlace, lines?: CodeRange, side: DiffSide = 'new'): boolean => {
    const { plan: present } = latest.current;
    const id = present.idOf(place);
    const file = id === undefined ? undefined : present.files.get(id);
    wanted.current = undefined;
    if (!file) return false;
    if (lines === undefined) {
      if (isFolded(file.id)) setFold(file.id, false);
      goToFile(file.id);
      return true;
    }
    const span = spanOf(file, lines, side);
    if (span) show(file.id, span, true);
    else {
      goToFile(file.id);
      const top = latest.current.near.isShown() ? viewOf()?.scrollTop : undefined;
      wanted.current = { file: file.id, lines, side, top };
    }
    return true;
  };

  /** The row of a slice that the reader saw first, before the page had a new layout. */
  const rowIn = (piece: Slice, file: FilePlan, reader: NearReader): { row: number; top: number } => {
    const element = near.body.current?.querySelector('.nd-listing-slice');
    const line = Number.parseFloat(element ? getComputedStyle(element).lineHeight : '') || 21;
    return rowAt(piece, file, reader, { letter: lastMeasured.current.letter, line, isSheet });
  };
  /** The line that the reader saw first, before one column became two sides, or back. */
  const lineOf = (reader: NearReader): SeenLine | undefined => {
    const { plan: present, items: list, near: own } = latest.current;
    const last = held.current;
    // At rest, its place is exact.
    if (last && own.inView()) {
      const place = placeOfLine(linesIn(last.piece)[last.at - last.piece.at]);
      return place && { file: last.piece.file, place, top: last.top };
    }
    const piece = list.find(({ key }) => key === reader.key);
    const file = piece && present.files.get(piece.file);
    if (piece?.kind !== 'lines' || !file) return undefined;
    const { row, top } = rowIn(piece, file, reader);
    const [old = row, fresh = row] = rowsIn(piece)?.[row] ?? [];
    const place = placeOfLine(linesIn(piece)[old < 0 ? fresh : old]);
    return place && { file: piece.file, place, top: reader.distance + top };
  };
  const turned = useRef<SeenLine>(undefined);

  /** The first line that the reader sees below the head. */
  const readerLine = (): { file: string; at: number } | undefined => {
    const seen = latest.current.near.inView() ?? near.range;
    const view = viewOf();
    if (!view) return undefined;
    const { top } = view.getBoundingClientRect();
    for (const piece of latest.current.items.slice(seen.first, seen.end)) {
      const own = piece.kind === 'lines' ? drawn.byKey.get(piece.key) : undefined;
      if (!own) continue;
      const from = top + headEnd(piece.file) + 1;
      const row = [...own.element.children].findIndex((each) => each.getBoundingClientRect().bottom > from);
      if (row >= 0) return { file: piece.file, at: DrawnSlices.placeOf(own, row) };
    }
    return undefined;
  };
  const orderOf = (): ReadonlyMap<string, number> =>
    new Map(Array.from(latest.current.plan.files.keys(), (id, at) => [id, at]));

  const runs = useRef<{ plan: CodePlan; list: readonly { file: string; span: Span }[] }>(undefined);
  /** The last change that it went to, and the place of the view there. A view that nobody sees has no place yet. */
  const lastRun = useRef<{ file: string; at: number; place: NearPlace | undefined }>(undefined);
  const nextChange = (step: 1 | -1 = 1): boolean => {
    const { plan: present, near: own } = latest.current;
    // The view can show again just now. Then it is at its old place first.
    own.isShown();
    if (runs.current?.plan !== present)
      runs.current = {
        plan: present,
        list: [...present.files.values()].flatMap((file) =>
          isFolded(file.id) ? [] : runsOf(file).map((span) => ({ file: file.id, span })),
        ),
      };
    const { list } = runs.current;
    const order = orderOf();
    // After a jump, the change stands in the middle, and not at the start of the view.
    const last = lastRun.current;
    const seen = latest.current.items[(own.inView() ?? near.range).first];
    // A complete file can have only lines that are gone.
    const read = readerLine() ?? (seen && { file: seen.file, at: 0 });
    const reader = last && (!last.place || isPlace(last.place, own.place())) ? last : read;
    if (!reader) return false;
    const way = ({ file, span }: (typeof list)[number]): number =>
      (order.get(file) ?? 0) - (order.get(reader.file) ?? 0) || span[0] - reader.at;
    const isExact = reader === last;
    const next =
      step === 1
        ? list.find((run) => (isExact ? way(run) > 0 : way(run) >= 0))
        : list.findLast((run) => way(run) < 0);
    if (!next) return false;
    const isCode = present.files.get(next.file)?.isCode;
    show(next.file, next.span, true, undefined, isCode ? startOf(next.file, next.span[0]) : undefined);
    const place = own.isShown() ? own.place() : undefined;
    lastRun.current = { file: next.file, at: next.span[0], place };
    return true;
  };

  const finder = useRef<FindControl>(null);
  const results = useRef<{ text: string; plan: CodePlan; list: readonly Found[]; at: number }>(undefined);
  /** Where the reader was before the search moved the view, and where the view was after its last step. */
  const origin = useRef<{ from: NearPlace; hit?: NearPlace | undefined }>(undefined);
  /** Read from the page, because the engine does not count the line of the search above the files. */
  const originNow = (): { from: NearPlace } => {
    const { near: own, items: list, range } = latest.current;
    const from = own.place();
    const view = viewOf();
    if (from.end || !view) return { from };
    const at = list.findIndex(({ key }) => key === from.key) - range.first;
    const element = near.body.current?.querySelectorAll('[data-nd-piece]')[at];
    if (!element) return { from };
    const above = view.getBoundingClientRect().top - element.getBoundingClientRect().top;
    return { from: { key: from.key, above } };
  };
  const find = (text: string, step?: 1 | -1 | 0): Hits => {
    const expression = expressionOf(text);
    if (!expression) {
      results.current = undefined;
      origin.current = undefined;
      setSearch(undefined);
      return { at: 0, count: 0 };
    }
    const { near: own } = latest.current;
    const { hit } = origin.current ?? {};
    // The reader can scroll during a search. Then the new place is the one to go back to.
    if (!origin.current || (hit && !isPlace(hit, own.place()))) origin.current = originNow();
    let last = results.current;
    const isSame = last?.text === text;
    if (!last || !isSame || last.plan !== latest.current.plan) {
      const present = last?.list[last.at];
      const list = findIn(latest.current.plan.files.values(), expression);
      const reader = present ?? readerLine();
      const order = orderOf();
      const next = list.findIndex(
        ({ file, at }) =>
          ((order.get(file) ?? 0) - (order.get(reader?.file ?? '') ?? 0) || at - (reader?.at ?? 0)) >= 0,
      );
      last = { text, plan: latest.current.plan, list, at: Math.max(next, 0) };
    }
    const count = last.list.length;
    const at = count === 0 ? 0 : (last.at + (isSame ? (step ?? 0) : 0) + count) % count;
    results.current = { ...last, at };
    const found = last.list[at];
    flushSync(() => setSearch({ expression, found }));
    if (found) {
      show(found.file, [found.at, found.at], false, [found.from, found.to]);
      origin.current.hit = own.isShown() ? own.place() : undefined;
    } else if (origin.current.hit) {
      // The first letters had a hit, and the word has none. So the hit says nothing.
      const { from } = origin.current;
      origin.current = { from };
      if (!from.end) own.goTo(from.key, { to: -from.above });
    }
    // A folded file opened, so the plan is a new one, but the places are the same.
    results.current.plan = latest.current.plan;
    return { at: count === 0 ? 0 : at + 1, count };
  };
  const whole = (): void => {
    if (!isWhole) flushSync(() => setWhole(true));
  };
  useImperativeHandle(control, () => ({
    goTo: (file, lines, side) => {
      whole();
      return goTo(typeof file === 'string' ? { path: file } : file, lines, side);
    },
    nextChange: (step) => {
      whole();
      return nextChange(step);
    },
    find: (text, step) => {
      whole();
      return find(text, step);
    },
    openFind: () => finder.current?.open(),
    foldAll: () => {
      whole();
      setAllFolds(true);
    },
    openAll: () => {
      whole();
      setAllFolds(false);
    },
  }));

  // --- At rest ---

  /** The waiting files that the application knows about. */
  const asked = useRef(new Set<string>());
  const seenFile = useRef<string>(undefined);
  const painting = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stop = useRef<HTMLElement>(null);
  const setStop = (next: HTMLElement | null): void => {
    if (stop.current === next) return;
    if (stop.current) stop.current.tabIndex = -1;
    stop.current = next;
    if (next) next.tabIndex = 0;
  };
  /** Asks for the lines of a file one time, until its state is a new one. */
  const need = (id: string): void => {
    for (const each of asked.current)
      if (latest.current.plan.files.get(each)?.file.state !== 'waiting') asked.current.delete(each);
    if (asked.current.has(id)) return;
    asked.current.add(id);
    host.load(id);
  };
  /** The first line in view, to find it again in a file that changes. */
  const held = useRef<{ piece: Slice; at: number; top: number }>(undefined);

  const paint = (seen: readonly CodePiece[]): void => {
    clearTimeout(painting.current);
    const keys = new Set(seen.map(keyOf));
    const waiting: Slice[] = [];
    for (const [key, { isColored, color, piece }] of drawn.byKey)
      if (colors && keys.has(key)) {
        if (!isColored) waiting.push(piece);
      } else if (isColored) color(undefined);
    const top = viewOf()?.scrollTop;
    // One slice for each task, so that a press never waits long.
    const next = (): void => {
      const piece = waiting.shift();
      const own = piece && drawn.byKey.get(piece.key);
      const file = piece && latest.current.plan.files.get(piece.file)?.file;
      if (!own || !file || !colors || (viewOf()?.scrollTop ?? 0) !== top) return;
      const lines = linesIn(own.piece).map((line): LineColors[number] => {
        const place = placeOfLine(line);
        // Each color is an element, so a very long line has none.
        const tokens =
          place && line.text.length <= 10_000 ? colors({ ...place, text: line.text }, file) : undefined;
        if (typeof tokens === 'string') return readHtml(tokens, line.text);
        return tokens?.map(({ text }) => text).join('') === line.text ? tokens : undefined;
      });
      if (lines.some(Boolean)) own.color(lines);
      painting.current = setTimeout(next);
    };
    if (waiting.length > 0) painting.current = setTimeout(next);
  };

  const atRest = (): void => {
    const { near: own, items: list, plan: present } = latest.current;
    const seen = own.inView();
    const view = viewOf();
    if (!seen || !view) return;
    if (lastRun.current && own.isShown()) lastRun.current.place ??= own.place();
    if (!small) visit.keepPlace(own.isAtStart() ? undefined : own.place(), latest.current.items);
    const inView = list.slice(seen.first, seen.end);
    const [reads] = inView.flatMap((piece) => present.files.get(piece.file) ?? []);
    if (reads && reads.id !== seenFile.current) {
      seenFile.current = reads.id;
      onSeen?.(reads.file.path, ...groupOf(reads));
    }
    const around = list.slice(Math.max(seen.first - 3, 0), seen.end + 6);
    for (const piece of around) if (piece.kind === 'note' && piece.note === 'waiting') need(piece.file);
    if (onLinesPress && !stop.current?.matches(':focus')) {
      const line = inView.find((piece): piece is Slice => piece.kind === 'lines');
      const button =
        line && drawn.byKey.get(line.key)?.element.querySelector<HTMLElement>('button.nd-listing-side');
      setStop(button ?? null);
    }
    paint(around);
    const line = small ? undefined : readerLine();
    const piece = line && list.find((each) => hasLine(each, line.file, line.at));
    const row = line && drawn.rowOf(line.file, line.at);
    held.current =
      line && row && piece?.kind === 'lines'
        ? {
            piece,
            at: line.at,
            top: row.getBoundingClientRect().top - view.getBoundingClientRect().top,
          }
        : undefined;
  };

  // A search must know the lines of all files. It asks for some at a time, so that a list of 1,000 files does not stop the page.
  const unread = useMemo(
    () =>
      search
        ? [...plan.files.values()].filter(({ file: { state = '' } }) =>
            /^(?:waiting|loading|failed)$/.test(state),
          )
        : [],
    [plan, search],
  );
  const canAsk = onNeedLines !== undefined;
  const comes = unread.filter(
    ({ file: { state } }) => state === 'loading' || (canAsk && state === 'waiting'),
  );
  useEffect(() => {
    if (!canAsk) return;
    const isOnWay = ({ id, file }: FilePlan): boolean => file.state === 'loading' || asked.current.has(id);
    const left = unread.filter((file) => file.file.state === 'waiting' && !isOnWay(file));
    const free = asksAtOnce - unread.filter(isOnWay).length;
    for (const { id } of left.slice(0, Math.max(free, 0))) need(id);
    // oxlint-disable-next-line react/exhaustive-deps -- only other files need a new look
  }, [unread, canAsk]);

  // The files changed during a search. The place of the reader stays, but the count must be true.
  useLayoutEffect(() => {
    const last = results.current;
    const expression = last && expressionOf(last.text);
    if (!last || !expression || last.plan === plan) return;
    const old = last.list[last.at];
    const list = findIn(plan.files.values(), expression);
    const same = list.findIndex(
      ({ file, at, from }) => file === old?.file && at === old.at && from === old.from,
    );
    const at = same < 0 ? Math.min(last.at, Math.max(list.length - 1, 0)) : same;
    results.current = { text: last.text, plan, list, at };
    finder.current?.show({ at: list.length === 0 ? 0 : at + 1, count: list.length });
    // The first place of all came with the lines of a file, so the view goes there now.
    if (last.list.length === 0 && list.length > 0) queueMicrotask(() => find(last.text));
    // oxlint-disable-next-line react/exhaustive-deps -- only new files change the places
  }, [plan]);

  // A file changed. The engine holds the slice, and this holds the line, if a new line in the same slice moved it.
  const lastPlan = useRef(plan);
  useLayoutEffect(() => {
    const old = held.current;
    if (lastPlan.current === plan) return;
    lastPlan.current = plan;
    const line = turned.current;
    turned.current = undefined;
    if (line) {
      const own = plan.files.get(line.file);
      const [at = -1] = (own && spanOf(own, line.place.line, line.place.side)) ?? [];
      const piece = items.find((each) => hasLine(each, line.file, at));
      const part = (): Element | null => drawn.rowOf(line.file, at) ?? null;
      // Before the picture, but after React is ready to draw again. The line can be far from the ones in the page.
      if (piece) queueMicrotask(() => latest.current.near.goTo(piece.key, { to: line.top, part }));
      return;
    }
    const file = old && plan.files.get(old.piece.file);
    const view = near.view.current;
    if (!old || !file || !view || file.slices.includes(old.piece)) return;
    const offset = old.piece.from + old.at - old.piece.at;
    const [kind, text] = [old.piece.source.kind(offset), old.piece.source.text(offset)];
    const place = file.slices.findIndex(({ key }) => key === old.piece.key.split('/')[0]);
    let best: { at: number; far: number } | undefined;
    for (const slice of file.slices.slice(Math.max(place - 1, 0), place < 0 ? 0 : place + 2))
      for (let at = slice.from; at < slice.to; at += 1) {
        const own = slice.at + at - slice.from;
        const far = Math.abs(own - old.at);
        if (slice.source.kind(at) === kind && slice.source.text(at) === text && (!best || far < best.far))
          best = { at: own, far };
      }
    if (!best) return;
    const { at } = best;
    const { file: id } = old.piece;
    // Before the picture, but after React is ready to draw again.
    queueMicrotask(() => {
      const row = drawn.rowOf(id, at);
      const piece = latest.current.items.find((each) => hasLine(each, id, at));
      if (!row || !piece || latest.current.near.inView() === undefined) return;
      const by = row.getBoundingClientRect().top - view.getBoundingClientRect().top - old.top;
      if (Math.abs(by) >= 1) latest.current.near.goTo(piece.key, { to: old.top, part: () => row });
    });
  });

  useLayoutEffect(() => {
    latest.current = now;
    atRestNow.current = atRest;
  });
  useEffect(() => atRestNow.current(), [items, first, end, colors, measured, small]);
  useEffect(() => () => clearTimeout(painting.current), []);

  useLayoutEffect(() => {
    const jump = wanted.current;
    const file = jump && plan.files.get(jump.file);
    const span = jump && file && spanOf(file, jump.lines, jump.side);
    if (!jump || !span) return;
    wanted.current = undefined;
    // The reader did not go to a different place in the meantime.
    if (jump.top === undefined || Math.abs((near.view.current?.scrollTop ?? 0) - jump.top) < 2)
      queueMicrotask(() => show(jump.file, span, true));
    // oxlint-disable-next-line react/exhaustive-deps -- only a new list can bring the line
  }, [plan]);
  // The place of the start is only near the line.
  useLayoutEffect(() => {
    if (start?.lines !== undefined && !visit.place)
      queueMicrotask(() => goTo(start, start.lines, start.side));
    // oxlint-disable-next-line react/exhaustive-deps -- only the first place
  }, []);

  // --- What a person uses stays in the page ---

  /** The place with the focus. */
  const focused = useRef<CodePlace>(undefined);
  const keep = (next: Partial<Used>): void =>
    setUsed((last) => {
      const both = { ...last, ...next };
      return sameUse(last, both) ? last : both;
    });
  useEffect(() => {
    let had = false;
    return onPage('selectionchange', () => {
      const selection = document.getSelection();
      const isOpen = selection !== null && !selection.isCollapsed;
      if (!isOpen && !had) return;
      had = isOpen;
      const { items: list } = latest.current;
      const nodes = isOpen ? [selection.anchorNode, selection.focusNode] : [];
      const keys = nodes.flatMap((node) => {
        const line = node && near.body.current?.contains(node) ? drawn.lineOf(node) : undefined;
        const piece = line && list.find((each) => hasLine(each, line.file, line.at));
        return piece ? [piece.key] : [];
      });
      keep({ selection: keys.join(between) });
    });
    // oxlint-disable-next-line react/exhaustive-deps -- one listener, which reads the newest list
  }, []);

  /** Gives the focus to the head of a file, and brings it into view. Without heads, the view gets it. */
  const focusHead = (id: string | undefined): void => {
    const own = (): HTMLElement | null => (id === undefined ? null : headOf(id));
    const view = viewOf();
    if (!view) return;
    const isSeen = (): boolean => {
      const head = own();
      if (!head || head.closest('[data-nd-away]')) return false;
      const [box, { top, bottom }] = [head.getBoundingClientRect(), view.getBoundingClientRect()];
      return box.top >= top + edge() - 1 && box.bottom <= bottom + 1;
    };
    if (id !== undefined && (heads || plan.backs.has(id)) && !isSeen())
      latest.current.near.goTo(id, { to: edge() });
    (own()?.querySelector<HTMLElement>(headStops) ?? view).focus({ preventScroll: true });
  };
  /** Gives the focus to the number of a line, and brings it into view. */
  const focusLine = (id: string, at: number): void => {
    const button = (): HTMLElement | undefined => drawn.buttonOf(id, at);
    const view = viewOf();
    const piece = latest.current.items.find((each) => hasLine(each, id, at));
    if (!view || !piece) return;
    const isFar = !button() || button()?.closest('[data-nd-away]');
    if (isFar) latest.current.near.goTo(piece.key, { to: 'middle', part: () => drawn.rowOf(id, at) ?? null });
    const own = button();
    if (!own) return;
    const [box, { top, bottom, height }] = [own.getBoundingClientRect(), view.getBoundingClientRect()];
    const head = headEnd(id);
    const to = box.top < top + head ? head + 8 : box.bottom > bottom ? height - box.height - 8 : undefined;
    if (to !== undefined && !small)
      latest.current.near.goTo(piece.key, { to, part: () => drawn.rowOf(id, at) ?? null });
    own.focus({ preventScroll: true });
    setStop(own);
  };
  /** At a line that is gone, the button of these lines gets the focus. `false`: the line is a different one. */
  const focusGone = (file: FilePlan, place: DiffPlace): boolean => {
    const spot = goneAt(file, place)?.spot;
    const piece = latest.current.items.find(
      (each) => each.kind === 'gone' && each.file === file.id && each.spot === spot,
    );
    if (!piece) return false;
    if (!elementOf(piece)) latest.current.near.goTo(piece.key, { to: 'middle' });
    const button = elementOf(piece);
    if (button instanceof HTMLElement) button.focus({ preventScroll: true });
    return button !== null;
  };
  const focusPlace = (place: CodePlace): void => {
    const { idOf, files: plans } = latest.current.plan;
    const file = plans.get(idOf(place) ?? '');
    const at = file && findLine(file, place);
    if (!file) return;
    if (at !== undefined && !isFolded(file.id)) focusLine(file.id, at);
    else if (!focusGone(file, place)) focusHead(file.id);
  };

  /** `false`: there is no field in this place. */
  const focusField = (id: string): boolean => {
    const place = near.body.current?.querySelector(`[data-nd-place="${CSS.escape(id)}"]`);
    const field = place?.querySelector<HTMLElement>(fields);
    field?.focus({ preventScroll: true });
    return Boolean(field);
  };

  const known = useRef<ReadonlySet<string>>(undefined);
  useLayoutEffect(() => {
    const before = known.current;
    known.current = new Set(places.map(({ id }) => id));
    // More than one new place are a list that the application loaded.
    const [fresh, second] = before ? places.filter(({ id }) => !before.has(id)) : [];
    if (!fresh || second) return;
    queueMicrotask(() => {
      latest.current.near.goTo(placeKey(fresh));
      focusField(fresh.id);
    });
    // oxlint-disable-next-line react/exhaustive-deps -- only new places take the focus
  }, [places]);

  // What had the focus can go away: a remark that closes, a button of a hunk, a file. The focus never goes to the page.
  const focusedFile = useRef<string>(undefined);
  /** The last file that a person used. A menu of its head can have the focus now, and the menu is not in the view. */
  const usedFile = useRef<string>(undefined);
  /**
   * The piece with the focus, if it leaves the page when it is far away: a bar, a note, or the button of old lines. The line of
   * a part that was taken back has the name of its bar.
   */
  const focusedPiece = useRef<string>(undefined);
  /** Goes to the button at this place, or to the view if the place is far away. `false`: there is none. */
  const focusPiece = (key: string | undefined): boolean => {
    const { items: list, range } = latest.current;
    const at = key === undefined ? -1 : list.findIndex((piece) => piece.key === key);
    if (at < 0) return false;
    // It is still there, but far away. The reader wants to be where the view is now, so nothing scrolls back.
    const isFar = at < range.first || at >= range.end;
    const piece = near.body.current?.querySelectorAll('[data-nd-piece]')[at - range.first];
    const own = isFar ? viewOf() : piece && tabStops(piece, () => true).at(-1);
    own?.focus({ preventScroll: true });
    return Boolean(own);
  };
  const order = useRef<{ plan: CodePlan; ids: readonly string[] }>(undefined);
  useLayoutEffect(() => {
    const before = order.current?.ids ?? [];
    if (order.current?.plan !== plan) order.current = { plan, ids: [...plan.files.keys()] };
    const id = focusedFile.current;
    if (id === undefined || !nothingHasFocus()) return;
    const place = focused.current;
    const piece = focusedPiece.current;
    queueMicrotask(() => {
      if (!nothingHasFocus()) return;
      const { files: left } = latest.current.plan;
      const at = before.indexOf(id);
      // A remark can become a field again.
      if (place && focusField(place.id)) return;
      if (focusPiece(piece)) return;
      if (place && left.has(id)) focusPlace(place);
      // Without its file, the one that is in its place now
      else
        focusHead(
          // The content of a group is in no file.
          at < 0
            ? undefined
            : (before.slice(at).find((each) => left.has(each)) ??
                before.slice(0, at).findLast((each) => left.has(each))),
        );
    });
  });

  // The view is hidden, and it takes no focus when it shows again.
  useLayoutEffect(
    () => () => {
      focusedFile.current = undefined;
      usedFile.current = undefined;
    },
    [],
  );

  // The button that took a file back goes away with the head, or its menu closes without a place for the focus.
  const lastBacks = useRef(plan.backs);
  useLayoutEffect(() => {
    const id = usedFile.current;
    const [before, after] = [lastBacks.current, plan.backs];
    lastBacks.current = after;
    if (id === undefined || before.has(id) === after.has(id)) return;
    const look = (): void => {
      if (nothingHasFocus() && latest.current.plan.files.has(id)) focusHead(id);
    };
    queueMicrotask(look);
    // A menu gives the focus back when it is closed.
    requestAnimationFrame(() => queueMicrotask(look));
    // oxlint-disable-next-line react/exhaustive-deps -- only a file that was taken back, or came back
  }, [plan.backs]);

  // A place is only in use while it has the focus or typed words. Then a fold or a far scroll does not take it away.
  useLayoutEffect(() => {
    if (used.places.size === 0) return;
    const elements = [...(near.body.current?.querySelectorAll('[data-nd-place]') ?? [])];
    const isUsed = (key: string): boolean =>
      elements.some(
        (element) =>
          key === placeKey({ id: element.getAttribute('data-nd-place') ?? '' }) &&
          (element.contains(document.activeElement) || hasWords(element)),
      );
    const left = [...used.places].filter(isUsed);
    if (left.length < used.places.size) keep({ places: new Set(left) });
  });

  // --- The marks of a search ---

  const native = hasStarted && highlights() !== undefined;
  useLayoutEffect(() => {
    const sets = search && native ? highlights() : undefined;
    if (!search || !sets) return undefined;
    const own: [Highlight, Range][] = [];
    const { expression, found } = search;
    for (const { piece } of drawn.byKey.values())
      for (let line = piece.from; line < piece.to; line += 1)
        for (const { index, 0: text } of piece.source.text(line).matchAll(expression)) {
          const isPresent =
            found?.file === piece.file && found.at === piece.at + line - piece.from && found.from === index;
          for (const each of drawn.textsOf(piece.file, piece.at + line - piece.from)) {
            const range = rangeIn(each, index, index + text.length);
            if (range) own.push([isPresent ? sets.current : sets.found, range]);
          }
        }
    for (const [set, range] of own) set.add(range);
    return () => {
      for (const [set, range] of own) set.delete(range);
    };
  });

  // --- Presses and keys ---

  const sides = useRef(new Map<string, number>());
  const [host] = useState((): Host => ({
    drawn,
    runAction: () => undefined,
    loadMore: () => undefined,
    load: () => undefined,
    undo: () => undefined,
    boxOf: () => undefined,
  }));
  useLayoutEffect(() => {
    host.runAction = (id, index, name) => {
      const own = plan.files.get(id);
      const hunk = own && hunkAt(own, index);
      if (own && hunk)
        hunkActions?.(hunk, own.file, ...groupOf(own))
          .find((action) => action.label === name)
          ?.onClick();
    };
    host.loadMore = (id, from, to) => {
      const own = plan.files.get(id);
      if (own) onMoreLines?.(own.file.path, from, to, ...groupOf(own));
    };
    host.load = (id) => {
      const own = plan.files.get(id);
      if (own) onNeedLines?.(own.file.path, ...groupOf(own));
    };
    host.undo = (part) => onUndoRevert?.(part);
  });
  useLayoutEffect(() => {
    const view = near.view.current;
    // A file that comes back to the page is as far to the side as before.
    host.boxOf = (id, element) => {
      const left = sides.current.get(id);
      if (!element || left === undefined || left === 0) return;
      element.toggleAttribute('data-nd-aside', true);
      if (element.scrollLeft !== left) element.scrollLeft = left;
    };
    const scrolled = ({ target }: Event): void => {
      if (target === view || !(target instanceof HTMLElement) || !target.matches('.nd-listing-box')) return;
      const id = target.parentElement?.getAttribute('data-nd-file');
      if (id === undefined || id === null) return;
      const left = target.scrollLeft;
      sides.current.set(id, left);
      target.toggleAttribute('data-nd-aside', left > 0);
    };
    const options = { capture: true, passive: true };
    if (small) return undefined;
    view?.addEventListener('scroll', scrolled, options);
    return () => view?.removeEventListener('scroll', scrolled, options);
    // oxlint-disable-next-line react/exhaustive-deps -- the refs stay the same
  }, [small]);

  /** The end that stays while Shift moves the other one. */
  const fixed = useRef<{ file: string; at: number }>(undefined);
  const pressLine = (id: string, at: number, extend: boolean): void => {
    const file = plan.files.get(id);
    if (!file) return;
    const from = extend && fixed.current?.file === id ? fixed.current.at : at;
    fixed.current = { file: id, at: from };
    const [one, two] = [Math.min(from, at), Math.max(from, at)].map((each) =>
      placeOfLine(lineAt(file, each)),
    );
    if (two)
      onLinesPress?.({
        ...placeOf(file),
        ...two,
        ...(one && from !== at ? { from: one } : undefined),
      });
  };
  const press = (event: MouseEvent): void => {
    const { target } = event;
    if (!(target instanceof Element) || target.closest('.nd-listing-inner')) return;
    const gone = target.closest('[data-nd-gone]');
    const id = target.closest('[data-nd-file]')?.getAttribute('data-nd-file') ?? '';
    // Safari gives no focus to a button after a press.
    if (id !== '') usedFile.current = id;
    if (gone) {
      const spot = Number(gone.getAttribute('data-nd-gone'));
      const own = plan.files.get(id);
      const piece = plan.pieces.find(
        (each) => each.kind === 'gone' && each.file === id && each.spot === spot,
      );
      if (!own || piece?.kind !== 'gone') return;
      const next = new Set(open);
      const key = openKey(piece.key, goneOpen);
      if (!next.delete(key)) next.add(key);
      visit.keepOpen(next);
      setOpen(next);
      onGoneOpenChange?.(!piece.open, own.file.path, spot, ...groupOf(own));
      return;
    }
    const isSelecting = document.getSelection()?.isCollapsed === false && event.detail > 0;
    if (target.closest('.nd-listing-head')) {
      const fold = target.closest('.nd-listing-fold');
      if (small || target.closest('[data-nd-back]') || (!fold && (target.closest(controls) || isSelecting)))
        return;
      // A press on the words of the head, or in Safari, gives the focus to the view.
      focusHead(id);
      toggle(id);
      return;
    }
    const line = onLinesPress && drawn.lineOf(target);
    if (line && (target.closest('.nd-listing-side') || (isFinger(event) && !isSelecting)))
      pressLine(line.file, line.at, event.shiftKey);
  };

  /** A selection stays on the side where it starts. Without a side, it is the new one. */
  const pick = (target: EventTarget): void => {
    const half = target instanceof Element ? drawn.lineOf(target)?.half : undefined;
    viewOf()?.setAttribute(pickAttribute, half ?? 'new');
  };

  /** The next line with a number, also in the next open file. */
  const neighbor = (id: string, at: number, step: 1 | -1): { file: string; at: number } | undefined => {
    const lines = plan.pieces.filter((piece): piece is Slice => piece.kind === 'lines');
    let index = lines.findIndex((piece) => hasLine(piece, id, at));
    let next = at;
    for (;;) {
      const piece = lines[index];
      if (!piece) return undefined;
      next += step;
      if (!hasLine(piece, piece.file, next)) {
        index += step;
        const other = lines[index];
        if (!other) return undefined;
        next = step === 1 ? other.at : other.at + other.to - other.from - 1;
      }
      const own = lines[index];
      if (own && own.source.kind(own.from + next - own.at) !== 'no-newline')
        return { file: own.file, at: next };
    }
  };
  /** The place of an element in the list. */
  const itemOf = (node: HTMLElement): number => {
    const { items: list, range } = latest.current;
    const id = node.closest('[data-nd-place]')?.getAttribute('data-nd-place');
    if (id !== undefined && id !== null) return list.findIndex(({ key }) => key === placeKey({ id }));
    const line = drawn.lineOf(node);
    if (line) return list.findIndex((piece) => hasLine(piece, line.file, line.at));
    const pieces = [...(near.body.current?.querySelectorAll('[data-nd-piece]') ?? [])];
    const at = node.closest('.nd-listing-head') ? -1 : pieces.findLastIndex((piece) => piece.contains(node));
    const name = nameOf(node);
    return at < 0 ? list.findIndex(({ key }) => key === name) : range.first + at;
  };
  /** Tab goes to it, if it is in the page. */
  const hasStop = (piece: CodePiece): boolean => {
    if (piece.kind === 'bar') {
      const file = latest.current.plan.files.get(piece.file);
      const hunk = file && hunkAt(file, piece.hunk);
      if (onMoreLines && piece.before > 0) return true;
      return Boolean(
        file && hunk && hunkActions && hunkActions(hunk, file.file, ...groupOf(file)).length > 0,
      );
    }
    if (piece.kind === 'note') return onNeedLines !== undefined && /^(?:large|failed)$/.test(piece.note);
    if (piece.kind === 'group') return Boolean(piece.group.content);
    if (piece.kind === 'gone') return piece.from === 0;
    return /^(?:head|place|reverted)$/.test(piece.kind);
  };
  /** Tab goes on in the order of the files, also to what is not in the page yet. `false`: the browser finds the next stop. */
  const tabTo = (target: HTMLElement, back: boolean): boolean => {
    const body = near.body.current;
    if (small || !body?.contains(target)) return false;
    whole();
    const { items: list, range } = latest.current;
    const from = itemOf(target);
    const drawnStop = nextStop(
      tabStops(body, () => true),
      target,
      back,
    );
    const to = drawnStop ? itemOf(drawnStop) : back ? -1 : list.length;
    if (from < 0) return false;
    // What a person uses can be far from the rest of the page, on both sides of it.
    const far = [...list.entries()]
      .slice(back ? to + 1 : from + 1, back ? from : to)
      .flatMap(([at, piece]) => (at < range.first || at >= range.end ? [piece] : []));
    if (back) far.reverse();
    for (const piece of far) {
      if (!hasStop(piece)) continue;
      latest.current.near.goTo(piece.key, { to: piece.kind === 'head' ? edge() : 'middle' });
      const element =
        piece.kind === 'head'
          ? headOf(piece.file)
          : body.querySelectorAll('[data-nd-piece]')[
              latest.current.items.indexOf(piece) - latest.current.range.first
            ];
      const own = element && tabStops(element, () => true).at(back ? -1 : 0);
      if (!own) continue;
      own.focus({ preventScroll: true });
      return true;
    }
    return false;
  };
  const keyDown = (event: KeyboardEvent): void => {
    const { target, key } = event;
    if (!(target instanceof HTMLElement) || event.defaultPrevented) return;
    const isPlain = !event.altKey && !event.ctrlKey && !event.metaKey;
    if (key === 'Tab') {
      if (isPlain && tabTo(target, event.shiftKey)) event.preventDefault();
      return;
    }
    if (target.matches(headStops) && isPlain && (key === 'ArrowDown' || key === 'ArrowUp')) {
      whole();
      const ids = [...latest.current.plan.files.keys()];
      const next = ids[ids.indexOf(nameOf(target) ?? '') + (key === 'ArrowDown' ? 1 : -1)];
      if (next !== undefined) focusHead(next);
      event.preventDefault();
      return;
    }
    const place = target.closest('[data-nd-place]');
    if (place) {
      const own = places.find(({ id }) => id === place.getAttribute('data-nd-place'));
      if (!own || event.nativeEvent.isComposing) return;
      if (key === 'Escape') {
        focusPlace(own);
        event.preventDefault();
        event.stopPropagation();
      } else if (place.closest('[data-nd-away]') && isPlain)
        latest.current.near.goTo(placeKey(own), { to: 'middle' });
      return;
    }
    if (key.toLowerCase() === 'a' && (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey) {
      const id = nameOf(target) ?? readerLine()?.file;
      if (id !== undefined && !target.matches('input, textarea, [contenteditable]') && selectFile(id, target))
        event.preventDefault();
      return;
    }
    if (!isPlain || !target.matches('button.nd-listing-side')) return;
    const line = drawn.lineOf(target);
    if (!line) return;
    const last = (plan.files.get(line.file)?.slices.at(-1)?.at ?? 0) + sliceLength(plan.files.get(line.file));
    const next =
      key === 'ArrowDown'
        ? neighbor(line.file, line.at, 1)
        : key === 'ArrowUp'
          ? neighbor(line.file, line.at, -1)
          : key === 'Home'
            ? neighbor(line.file, 0, 1) && { file: line.file, at: 0 }
            : key === 'End'
              ? { file: line.file, at: Math.max(last - 1, 0) }
              : null;
    if (next === null) return;
    event.preventDefault();
    if (next) focusLine(next.file, next.at);
  };
  /** All lines of a file. Its first and its last slice are in the page then, and a copy takes the others from the data. */
  const selectFile = (id: string, target: Element): boolean => {
    const slices = latest.current.items.filter(
      (piece): piece is Slice => piece.kind === 'lines' && piece.file === id,
    );
    const [one, two] = [slices[0], slices.at(-1)];
    if (!one || !two) return false;
    flushSync(() => keep({ selection: `${one.key}${between}${two.key}` }));
    const from = drawn.byKey.get(one.key)?.element.querySelector('.nd-listing-text');
    const to = drawn.byKey.get(two.key)?.element.lastElementChild;
    if (!from || !to) return false;
    if (one.source.half && !viewOf()?.hasAttribute(pickAttribute)) pick(target);
    document.getSelection()?.setBaseAndExtent(from, 0, to, to.childNodes.length);
    return true;
  };

  const focusIn = ({ target }: FocusEvent): void => {
    if (!(target instanceof HTMLElement)) return;
    const id = target.closest('[data-nd-place]')?.getAttribute('data-nd-place');
    focused.current = id === undefined ? undefined : places.find((place) => place.id === id);
    const line = target.matches('button.nd-listing-side') ? drawn.lineOf(target) : undefined;
    if (line) setStop(target);
    const piece = line && items.find((each) => hasLine(each, line.file, line.at));
    const file = nameOf(target);
    if (!small) focusedFile.current = file;
    if (file !== undefined) usedFile.current = file;
    focusedPiece.current = target.closest('.nd-listing-bar, .nd-listing-notes, .nd-listing-gone')
      ? items[itemOf(target)]?.key
      : undefined;
    keep({
      focus: piece?.key ?? (target.closest('.nd-listing-head, .nd-listing-group') ? (file ?? '') : ''),
      ...(focused.current && { places: new Set([...used.places, placeKey(focused.current)]) }),
    });
  };

  const focusOut = ({ target, relatedTarget }: FocusEvent): void => {
    // Only the window lost the focus.
    if (document.activeElement === target) return;
    focusedFile.current = undefined;
    focusedPiece.current = undefined;
    focused.current = undefined;
    const place = target.closest('[data-nd-place]');
    if (!place || (relatedTarget instanceof Node && place.contains(relatedTarget)) || hasWords(place)) return;
    const key = placeKey({ id: place.getAttribute('data-nd-place') ?? '' });
    keep({ places: new Set([...used.places].filter((each) => each !== key)) });
  };

  const spanFor = (id: string, one: DiffPlace, two: DiffPlace): Span | undefined => {
    const file = plan.files.get(id);
    const [from, to] = file ? [findLine(file, one), findLine(file, two)] : [];
    return from === undefined || to === undefined ? undefined : [Math.min(from, to), Math.max(from, to)];
  };
  const goalSpan = goal && spanFor(goal.file, goal.first, goal.last);
  const chosenIn = selected && plan.idOf(selected);
  const chosenSpan =
    selected && chosenIn !== undefined ? spanFor(chosenIn, selected.from ?? selected, selected) : undefined;
  const spansOf = (id: string): readonly MarkSpan[] | undefined =>
    marks?.flatMap((mark) => {
      const span = plan.idOf(mark) === id ? spanFor(id, mark.from ?? mark, mark) : undefined;
      return span
        ? [
            {
              from: span[0],
              to: span[1],
              tone: mark.tone,
              label: mark.label,
              half: halfOf(mark.from ?? mark, mark),
            },
          ]
        : [];
    });

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- one listener for the buttons in it
    <div
      {...rest}
      ref={joined}
      role="group"
      aria-label={label}
      className={cx('nd-listing', className)}
      data-variant={variant === 'plain' || isSheet ? variant : undefined}
      data-size={small ? 'small' : undefined}
      data-flush={flush && !small && variant === 'well' ? '' : undefined}
      data-nd-phone={sizeNow.width < phone ? '' : undefined}
      data-nd-narrow={isSheet && sizeNow.width <= narrowHead ? '' : undefined}
      data-nd-tight={isSheet && sizeNow.width < tight * sizeNow.letter ? '' : undefined}
      data-nd-one={isSheet || isTwo || sizeNow.width < phone ? '' : undefined}
      data-nd-marks={native && search ? '' : undefined}
      // The keyboard scrolls the view.
      tabIndex={small ? undefined : 0}
      onClick={(event) => {
        onClick?.(event);
        press(event);
      }}
      onMouseDown={(event) => {
        onMouseDown?.(event);
        // Shift chooses lines here, and must not select a text.
        if (
          event.shiftKey &&
          event.target instanceof Element &&
          event.target.closest('button.nd-listing-side')
        )
          event.preventDefault();
        else if (isTwo && event.button === 0) pick(event.target);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        keyDown(event);
      }}
      onFocus={(event) => {
        onFocus?.(event);
        focusIn(event);
      }}
      onBlur={(event) => {
        onBlur?.(event);
        focusOut(event);
      }}
      onCopy={(event: ClipboardEvent<HTMLDivElement>) => {
        onCopy?.(event);
        const { target } = event;
        if (event.defaultPrevented || (target instanceof Element && target.closest('textarea, input')))
          return;
        const text = selectedText(event.currentTarget, drawn, plan);
        if (text === undefined) return;
        event.clipboardData.setData('text/plain', text);
        event.preventDefault();
      }}
    >
      <span ref={probe} className="nd-listing-probe nd" aria-hidden="true" />
      {small ? null : (
        <FindBar
          view={near.view}
          className="nd-listing-find nd"
          line
          label={words.findInFiles}
          words={words}
          control={finder}
          keys={searchBy === 'keys'}
          find={(text) => {
            whole();
            return find(text);
          }}
          findNext={(by) => find(results.current?.text ?? '', by)}
          missing={comes.length > 0 ? 'loads' : unread.length > 0 ? 'failed' : undefined}
        />
      )}
      <div ref={near.body} className="nd-listing-body nd">
        {parts.map((part) => {
          const file = plan.files.get(part.file);
          if (!file) {
            const [piece] = part.pieces;
            return piece?.kind === 'group' ? (
              <GroupHead key={part.file} name={part.file} group={piece.group} isAway={part.isAway} />
            ) : piece ? (
              <Room key={roomKey} height={room} />
            ) : null;
          }
          const isBroken = file.two || breaks(sizeNow.width);
          const cells = isBroken ? 0 : mostCells(file);
          const mode = isBroken ? 'wrap' : cells > columnsOf(file, sizeNow, isSheet) ? 'side' : undefined;
          return (
            <FilePart
              key={part.file}
              plan={file}
              pieces={part.pieces}
              away={part.away}
              hasHead={part.hasHead}
              isAway={part.isAway}
              cutStart={part.cutStart}
              cutEnd={part.cutEnd}
              isLast={part.isLast}
              heads={heads}
              back={plan.backs.get(part.file)}
              groupTitle={groups?.find(({ id }) => id === file.group)?.title}
              folded={heads && folds.has(foldKey(file)) !== (file.file.viewed ?? false)}
              small={small}
              isSheet={isSheet}
              statusTag={statusTag}
              mode={mode}
              cells={mode === 'side' ? cells : 0}
              press={onLinesPress ? (renderPlace ? 'place' : 'choose') : undefined}
              hasMore={onMoreLines !== undefined}
              canLoad={onNeedLines !== undefined}
              chosen={chosenIn === part.file ? (chosenSpan ?? undefined) : undefined}
              chosenHalf={selected && halfOf(selected.from ?? selected, selected)}
              goal={goal?.file === part.file ? goalSpan : undefined}
              goalHalf={goal && halfOf(goal.first, goal.last)}
              marks={spansOf(part.file)}
              search={native ? undefined : search?.expression}
              found={native ? undefined : search?.found}
              aside={aside}
              hunkActions={hunkActions}
              renderPlace={renderPlace}
              words={words}
              host={host}
            />
          );
        })}
      </div>
      {isCut ? (
        <Button size="small" className="nd-listing-all nd" onClick={() => setAll(true)}>
          {words.showAllLines(total)}
        </Button>
      ) : null}
    </div>
  );
});

/** The side of a range, if both ends are on the same one. */
const halfOf = (one: DiffPlace, other: DiffPlace): DiffSide | undefined =>
  one.side === other.side ? one.side : undefined;

const placeOf = ({ file: { path }, group }: FilePlan): FilePlace =>
  group === undefined ? { path } : { path, group };

/** The `id` of the file, or the name of the group, that this element is in. */
const nameOf = (node: Element): string | undefined => {
  const own = node.closest('[data-nd-file], .nd-listing-group');
  return own?.getAttribute('data-nd-file') ?? own?.getAttribute('data-nd-group') ?? undefined;
};

const Room = ({ height }: { height: number }): ReactElement => (
  <svg
    className="nd-listing-room nd"
    data-nd-piece=""
    aria-hidden="true"
    focusable="false"
    width="1"
    height={height}
  />
);

/** Somebody typed something in this place, or a field in it has words from the start. */
const hasWords = (place: Element): boolean =>
  [...place.querySelectorAll(fields)].some((field) => {
    const isInput = field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement;
    return (isInput ? field.value : field.textContent).trim() !== '';
  });

const isFinger = ({ nativeEvent }: MouseEvent): boolean =>
  nativeEvent instanceof PointerEvent && nativeEvent.pointerType !== ''
    ? nativeEvent.pointerType === 'touch'
    : matchMedia('(pointer: coarse)').matches;

/** Brings a part of a long line into view, in the box of its file. */
function toSide(text: HTMLElement | undefined, letters: Span | undefined): void {
  const box = text?.closest<HTMLElement>('.nd-listing-box[data-nd-mode="side"]');
  if (!box || !text) return;
  const scroll = (left: number): void => {
    // Without this attribute, the box cannot scroll.
    box.toggleAttribute('data-nd-aside', true);
    box.scrollLeft = left;
    box.toggleAttribute('data-nd-aside', box.scrollLeft > 0);
  };
  const part = letters ? rangeIn(text, ...letters)?.getBoundingClientRect() : undefined;
  if (!part) {
    if (box.scrollLeft > 0) scroll(0);
    return;
  }
  const outer = box.getBoundingClientRect();
  // The numbers lie above the start of the code.
  const left = outer.left + (text.previousElementSibling?.getBoundingClientRect().width ?? 0);
  const right = outer.left + box.clientWidth;
  if (part.left < left || part.right > right)
    scroll(box.scrollLeft + part.left - (left + Math.max(0, (right - left - part.width) / 2)));
}
