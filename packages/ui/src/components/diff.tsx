'use client';

/* oxlint-disable jsx-a11y/prefer-tag-over-role -- the browser cannot skip a part of a table element, so these are boxes */

import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type ForwardedRef,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';
import { Button, IconButton } from './button.tsx';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import {
  followDiff,
  partOf,
  selectedParts,
  type DiffPosition,
  type Follower,
  type Shown,
} from './diff-follow.ts';
import {
  changedParts,
  cutLines,
  keyOf,
  placeOf,
  type DiffPlace,
  type Item,
  type Lines,
  type Slice,
} from './diff-lines.ts';
import type { DiffHunk, DiffStatus } from './diff-parse.ts';
import { CloseIcon } from './icons.tsx';
import { TextArea } from './input.tsx';
import type { NativeProps } from './native-props.ts';
import { Note } from './note.tsx';
import { oneOf } from './one-of.ts';
import { Skeleton } from './skeleton.tsx';
import { Spinner } from './spinner.tsx';
import { Tag } from './tag.tsx';
import type { Tone } from './tone.ts';
import { Tooltip } from './tooltip.tsx';
import { withRef } from './with-ref.ts';
import { useWords, type Words } from './words.tsx';

export type { DiffPosition } from './diff-follow.ts';
export type { DiffPlace, DiffSide } from './diff-lines.ts';
export * from './diff-parse.ts';

/** A button in the bar of a hunk. */
export interface DiffHunkAction<Label extends string = string> {
  label: Name<Label>;
  onClick: () => void;
  /** The action runs on this hunk. */
  busy?: boolean;
  /** Why the button is off. Without a reason, it is on. */
  offReason?: string;
}

export interface DiffComment extends DiffPlace {
  id: string;
  text: string;
  /** The line went away. The comment shows above the lines with this reason. */
  lostReason?: string;
}

/** The text in an open box. */
export interface DiffDraft extends DiffPlace {
  text: string;
  /** The application saves the comment. */
  busy?: boolean;
}

interface DiffBase<Path extends string> extends Omit<NativeProps<'section'>, 'children' | 'aria-label'> {
  /** The path of the file. It is also the name of the section. */
  path: Name<Path>;
  /** The path before, if the file has a new name. */
  oldPath?: string;
  status?: DiffStatus;
  /** The number of added lines. Without it, the part counts them in the hunks. */
  added?: number;
  /** The number of removed lines. */
  removed?: number;
  /** Something at the end of the first line, for example a button that opens the file. */
  aside?: ReactNode;
  /** The buttons in the bar of a hunk. */
  hunkActions?: (hunk: DiffHunk) => readonly DiffHunkAction[];
}

/** What there is to show. With hunks, `loading` and `failed` keep the lines on the screen. */
type DiffContent =
  | { state: 'binary' | 'unchanged' | 'whitespace'; hunks?: never; message?: ReactNode; onRetry?: never }
  | { state: 'loading'; hunks?: readonly DiffHunk[] | undefined; message?: never; onRetry?: never }
  | {
      state: 'failed';
      hunks?: readonly DiffHunk[] | undefined;
      /** A text in the place of the normal one, for example what went wrong. */
      message?: ReactNode;
      /** Shows a button that tries it again. */
      onRetry?: () => void;
    }
  | { state: 'cut'; hunks: readonly DiffHunk[]; message?: ReactNode; onRetry?: never }
  | { state?: 'ready'; hunks: readonly DiffHunk[]; message?: never; onRetry?: never };

/** `small` is for a diff inside a text. It shows 400 lines, and then a button that shows all. */
type DiffSize =
  | {
      size: 'small';
      scroll?: 'page';
      defaultPosition?: never;
      onPositionChange?: never;
    }
  | {
      size?: 'medium';
      /** With `box`, the lines scroll in the part. Give it a height with `className`. */
      scroll: 'box';
      /** The place where the lines start, from `onPositionChange`. */
      defaultPosition?: DiffPosition | undefined;
      /** The user stopped to scroll. */
      onPositionChange?: (position: DiffPosition) => void;
    }
  | { size?: 'medium'; scroll?: 'page'; defaultPosition?: never; onPositionChange?: never };

/** The application keeps the comments and the open boxes. Without `onDraftsChange`, a line is no button. */
type DiffComments =
  | {
      comments?: readonly DiffComment[];
      drafts: readonly DiffDraft[];
      onDraftsChange: (drafts: readonly DiffDraft[]) => void;
      /** The user pressed "Add". Save the comment and take the draft away. */
      onCommentAdd: (draft: DiffDraft) => void;
      onCommentRemove?: (comment: DiffComment) => void;
    }
  | {
      comments?: readonly DiffComment[];
      drafts?: never;
      onDraftsChange?: never;
      onCommentAdd?: never;
      onCommentRemove?: (comment: DiffComment) => void;
    };

export type DiffProps<Path extends string = string> = DiffBase<Path> & DiffContent & DiffSize & DiffComments;

const states = ['ready', 'loading', 'cut', 'binary', 'unchanged', 'whitespace', 'failed'] as const;
const tones: Record<DiffStatus, Tone> = {
  changed: 'neutral',
  added: 'success',
  removed: 'danger',
  renamed: 'info',
};
const smallLimit = 400;

/** The changed lines of one file. */
export const Diff = withRef(function Diff<Path extends string>(
  {
    path,
    oldPath,
    status = 'changed',
    added,
    removed,
    aside,
    hunkActions,
    state = 'ready',
    hunks,
    message,
    onRetry,
    size = 'medium',
    scroll = 'page',
    defaultPosition,
    onPositionChange,
    comments = none,
    drafts = none,
    onDraftsChange,
    onCommentAdd,
    onCommentRemove,
    className,
    ...rest
  }: DiffProps<Path>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const words = useWords();
  const kind = oneOf<DiffStatus>(status, ['changed', 'added', 'removed', 'renamed'], 'changed');
  const now = oneOf(state, states, 'ready');
  const small = size === 'small';
  const textless = now === 'binary' || now === 'unchanged' || now === 'whitespace';
  const given = textless ? undefined : hunks;
  const [sum, minus] = useMemo(() => [count(given, 'added'), count(given, 'removed')], [given]);
  const counted = given !== undefined || added !== undefined || removed !== undefined;
  return (
    <section
      {...rest}
      ref={ref}
      aria-label={path}
      aria-busy={now === 'loading' || undefined}
      className={cx('nd-diff', className)}
      data-size={small ? 'small' : undefined}
      data-scroll={scroll === 'box' && !small ? 'box' : undefined}
    >
      <div className="nd-diff-head">
        <Tag tone={tones[kind]}>
          {
            {
              changed: words.diffChanged,
              added: words.diffAdded,
              removed: words.diffRemoved,
              renamed: words.diffRenamed,
            }[kind]
          }
        </Tag>
        <span className="nd-diff-path" translate="no">
          {oldPath && oldPath !== path ? <span className="nd-diff-from">{oldPath} → </span> : null}
          {path}
        </span>
        {counted ? (
          <span className="nd-diff-counts">
            <span className="nd-hidden">{words.diffCounts(added ?? sum, removed ?? minus)}</span>
            <span className="nd-diff-plus" aria-hidden="true">
              +{added ?? sum}
            </span>
            <span className="nd-diff-minus" aria-hidden="true">
              −{removed ?? minus}
            </span>
          </span>
        ) : null}
        {now === 'loading' ? <Spinner label={words.loading} /> : null}
        {aside ? <span className="nd-diff-aside">{aside}</span> : null}
      </div>
      {now === 'failed' ? (
        <Note tone="danger" role="alert" className="nd-diff-note">
          {message || words.diffFailed}{' '}
          {onRetry ? (
            <Button variant="link" onClick={onRetry}>
              {words.tryAgain}
            </Button>
          ) : null}
        </Note>
      ) : null}
      {now === 'cut' ? (
        <Note tone="warning" className="nd-diff-note">
          {message || words.diffCut}
        </Note>
      ) : null}
      {now === 'loading' && !given ? <Skeleton lines={8} className="nd-diff-wait" /> : null}
      {textless || (given?.length === 0 && now === 'ready') ? (
        <p className="nd-diff-empty">
          {message ||
            (now === 'binary'
              ? words.diffBinary
              : now === 'whitespace'
                ? words.diffWhitespace
                : words.diffUnchanged)}
        </p>
      ) : null}
      <View
        hunks={given ?? none}
        hunkActions={hunkActions}
        small={small}
        box={scroll === 'box' && !small}
        cut={now === 'cut'}
        defaultPosition={defaultPosition}
        onPositionChange={onPositionChange}
        comments={comments}
        drafts={drafts}
        onDraftsChange={onDraftsChange}
        onCommentAdd={onCommentAdd}
        onCommentRemove={onCommentRemove}
      />
    </section>
  );
});

const none: readonly never[] = [];

function count(hunks: readonly DiffHunk[] | undefined, kind: 'added' | 'removed'): number {
  let sum = 0;
  for (const { lines } of hunks ?? none) for (const one of lines) if (one.kind === kind) sum++;
  return sum;
}

// --- The lines ---

interface ViewProps {
  hunks: readonly DiffHunk[];
  hunkActions: ((hunk: DiffHunk) => readonly DiffHunkAction[]) | undefined;
  small: boolean;
  box: boolean;
  cut: boolean;
  defaultPosition: DiffPosition | undefined;
  onPositionChange: ((position: DiffPosition) => void) | undefined;
  comments: readonly DiffComment[];
  drafts: readonly DiffDraft[];
  onDraftsChange: ((drafts: readonly DiffDraft[]) => void) | undefined;
  onCommentAdd: ((draft: DiffDraft) => void) | undefined;
  onCommentRemove: ((comment: DiffComment) => void) | undefined;
}

/** A comment or an open box below a line of a slice. */
type Extra = { at: number } & (
  | { comment: DiffComment; draft?: undefined }
  | { draft: DiffDraft; comment?: undefined }
);

/** What all slices share. */
interface State {
  props: ViewProps;
  lines: Lines;
  placed: Placed;
  rows: ReadonlySet<number>;
  /** The box that opens now takes the focus. */
  opening: string;
  /** The box with the focus went away in this step: a different slice can have it now. */
  left: { key: string; text: string; start: number; end: number } | undefined;
}

/** It stays the same object, so a slice renders only for its own data. */
interface Live {
  now: State;
  shown: Shown[];
  set: (part: Partial<State>) => void;
  register: (index: number, slice: Shown) => void;
}

function createLive(now: State): Live {
  const shown: Shown[] = [];
  return {
    now,
    shown,
    set: (part) => {
      Object.assign(now, part);
      shown.length = Math.min(shown.length, now.lines.slices.length);
    },
    register: (index, slice) => {
      shown[index] = slice;
    },
  };
}

/** Writes the new text of a box, or closes it. */
function change(live: Live, draft: DiffDraft, text: string | null): void {
  const { drafts, onDraftsChange } = live.now.props;
  const key = keyOf(draft);
  if (text === null) onDraftsChange?.(drafts.filter((other) => keyOf(other) !== key));
  else onDraftsChange?.(drafts.map((other) => (keyOf(other) === key ? withText(other, text) : other)));
}

const firstRows: ReadonlySet<number> = new Set([0, 1]);

function View(props: ViewProps): ReactElement {
  const { hunks, small, box, cut, defaultPosition, comments, drafts, onDraftsChange, hunkActions } = props;
  const words = useWords();
  const [all, setAll] = useState(false);
  const view = useRef<HTMLDivElement>(null);
  const follower = useRef<Follower>(null);
  const canComment = onDraftsChange !== undefined;

  const [memory] = useState(createMemory);
  const lines = useMemo(() => {
    const short = small && !all ? memory.cut(hunks, smallLimit) : undefined;
    // Nobody may lose an open box in the lines that do not show.
    if (short && (short.complete || drafts.every((draft) => short.find(draft)))) return short;
    return memory.cut(hunks, Infinity);
  }, [hunks, small, all, drafts, memory]);
  const present = lines.slices.length > 0;
  const placed = useMemo(() => memory.place(lines, comments, drafts), [lines, comments, drafts, memory]);
  const actions = memory.actions(lines, hunks, hunkActions);

  const [rows, setRows] = useState<ReadonlySet<number>>(() => {
    const at = defaultPosition && lines.find(defaultPosition)?.[0];
    return at ? new Set([at - 1, at, at + 1]) : firstRows;
  });
  const [live] = useState(() => createLive({ props, lines, placed, rows, opening: '', left: undefined }));
  useLayoutEffect(() => live.set({ props, lines, placed, rows }));

  useLayoutEffect(() => {
    const element = view.current;
    if (!element || !present) return undefined;
    // A part of a slice is an item, or something below it.
    const itemAt = (slice: number, part: number): number => {
      const extras = live.now.placed.slices.get(slice) ?? none;
      let at = part;
      for (const [index, extra] of extras.entries()) if (extra.at + index + 1 <= part) at = part - index - 1;
      return at;
    };
    const follow = followDiff({
      view: element,
      box,
      shown: () => live.shown,
      current: () => live.now.rows,
      show: (next) => {
        flushSync(() => setRows(next));
      },
      find: (target) => {
        const found = live.now.lines.find(target) ?? nearest(live.now.lines, target);
        if (!found) return undefined;
        const [slice, item] = found;
        const extras = live.now.placed.slices.get(slice) ?? none;
        return [slice, item + extras.filter(({ at }) => at < item).length];
      },
      placeAt: (slice, part) => {
        const slices = live.now.lines.slices;
        let item = itemAt(slice, part);
        for (let at = slice; slices[at]; at++, item = 0)
          for (; item < (slices[at]?.length ?? 0); item++) {
            const found = placeOf(slices[at]?.[item]);
            if (found) return found;
          }
        return undefined;
      },
      onPosition: (position) => live.now.props.onPositionChange?.(position),
    });
    follower.current = follow;
    follow.update();
    if (live.now.props.defaultPosition) follow.goTo(live.now.props.defaultPosition);
    return () => {
      follow.end();
      follower.current = null;
    };
  }, [box, present, live]);

  // oxlint-disable-next-line react/exhaustive-effect-dependencies -- the elements have new lines or new comments
  useLayoutEffect(() => follower.current?.update(), [lines, placed]);

  // An open box that closed gives the focus back to its line.
  useLayoutEffect(() => {
    if (!live.now.left) return;
    const [side, number] = live.now.left.key.split(' ');
    live.set({ left: undefined });
    if (document.activeElement === document.body || document.activeElement === null)
      follower.current?.focus({ side: side === 'old' ? 'old' : 'new', line: Number(number) });
  });

  const press = useRef({ finger: false, selected: false });
  function open(target: Element): void {
    const found = partOf(live.shown, target);
    const slice = found && lines.slices[found[0]];
    const row = target.closest('.nd-diff-line');
    const item = slice?.[Number(row?.getAttribute('data-item') ?? -1)];
    const spot = placeOf(item);
    if (!spot) return;
    const key = keyOf(spot);
    if (drafts.some((draft) => keyOf(draft) === key))
      view.current?.querySelector<HTMLElement>(`[data-draft="${key}"] textarea`)?.focus();
    else {
      live.set({ opening: key });
      onDraftsChange?.([...drafts, { ...spot, text: '' }]);
    }
  }

  return (
    <>
      {placed.lost.length > 0 ? (
        <div className="nd-diff-lost">
          {placed.lost.map((extra) =>
            extra.draft ? (
              <DraftBox
                key={`draft ${keyOf(extra.draft)}`}
                draft={extra.draft}
                reason={words.commentLost}
                live={live}
              />
            ) : (
              <CommentBox
                key={extra.comment.id}
                comment={extra.comment}
                reason={extra.comment.lostReason || words.commentLost}
                live={live}
                removable={props.onCommentRemove !== undefined}
              />
            ),
          )}
        </div>
      ) : null}
      {present ? (
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the press and the keys come from the button of a line
        <div
          ref={view}
          className="nd-diff-view"
          role="table"
          aria-label={words.diffTable}
          // The keyboard scrolls the box. In the page, only a script gives it the focus.
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- allow keyboard scrolling
          tabIndex={box ? 0 : -1}
          dir="ltr"
          translate="no"
          data-digits={Math.max(2, Math.min(lines.digits, 7))}
          data-comment={canComment ? '' : undefined}
          onPointerDown={(event: PointerEvent) => {
            press.current = { finger: event.pointerType === 'touch', selected: hasSelection() };
          }}
          onClick={(event: MouseEvent) => {
            if (!canComment || !(event.target instanceof Element)) return;
            const button = event.target.closest('.nd-diff-add');
            const { finger, selected } = press.current;
            if (button) open(button);
            // A press that selects a text, or takes a selection away, is not for the line.
            else if (finger && !selected && !hasSelection()) {
              const row = event.target.closest('.nd-diff-line');
              if (row) open(row);
            }
          }}
          onKeyDown={(event: KeyboardEvent) => {
            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
            if (!(event.target instanceof Element) || !event.target.matches('.nd-diff-add')) return;
            if (follower.current?.move(event.target, event.key)) event.preventDefault();
          }}
          onCopy={(event: ClipboardEvent) => {
            const text = copied(event, live.shown, live.now.lines, live.now.placed);
            if (text === undefined) return;
            event.clipboardData.setData('text/plain', text);
            event.preventDefault();
          }}
        >
          <div role="rowgroup" className="nd-diff-columns">
            <div role="row" className="nd-part">
              <span role="columnheader" className="nd-part">
                {words.diffOldLine}
              </span>
              <span role="columnheader" className="nd-part">
                {words.diffNewLine}
              </span>
              <span role="columnheader" className="nd-part">
                {words.diffChange}
              </span>
              <span role="columnheader" className="nd-part">
                {words.diffText}
              </span>
            </div>
          </div>
          {lines.slices.map((slice, index) => (
            <SliceView
              // oxlint-disable-next-line react/no-array-index-key -- a slice has only its place
              key={index}
              index={index}
              slice={slice}
              rows={rows.has(index)}
              extras={placed.slices.get(index) ?? none}
              actions={actions.get(index)}
              canComment={canComment}
              removable={props.onCommentRemove !== undefined}
              live={live}
            />
          ))}
        </div>
      ) : null}
      {!lines.complete ? (
        <Button
          size="small"
          className="nd-diff-all"
          onClick={() => {
            view.current?.focus({ preventScroll: true });
            setAll(true);
          }}
        >
          {words.showAllLines(lines.total)}
        </Button>
      ) : cut ? (
        <p className="nd-diff-empty">{words.diffCutEnd}</p>
      ) : null}
    </>
  );
}

function withText(draft: DiffDraft, text: string): DiffDraft {
  return { ...draft, text };
}

function hasSelection(): boolean {
  return document.getSelection()?.isCollapsed === false;
}

/** The line with the next number, if this one went away. */
function nearest(
  lines: Lines | undefined,
  { side, line }: DiffPlace,
): readonly [slice: number, item: number] | undefined {
  let found: readonly [number, number] | undefined;
  for (const [index, slice] of (lines?.slices ?? none).entries()) {
    for (const [at, item] of slice.entries()) {
      if (!item[side]) continue;
      found = [index, at];
      if (item[side] >= line) return found;
    }
  }
  return found;
}

/** Only the lines, without the bars and the comments. A selection in one bar or one comment stays as it is. */
function copied(
  event: ClipboardEvent,
  shown: readonly Shown[],
  lines: Lines | undefined,
  placed: Placed | undefined,
): string | undefined {
  if (event.target instanceof Element && event.target.closest('textarea')) return undefined;
  const parts = selectedParts(shown);
  if (!parts || parts.length < 2) return undefined;
  const texts = parts.flatMap(({ slice, part, text }) => {
    const item = partsOf(lines?.slices[slice] ?? none, placed?.slices.get(slice) ?? none)[part]?.item;
    return item && item.kind !== 'bar' && item.kind !== 'no-newline' ? [text] : [];
  });
  return texts.length > 0 ? texts.join('\n') : undefined;
}

// --- Comments and buttons find their slice ---

interface Memory {
  cut: (hunks: readonly DiffHunk[], limit: number) => Lines;
  place: (lines: Lines, comments: readonly DiffComment[], drafts: readonly DiffDraft[]) => Placed;
  actions: (lines: Lines, hunks: readonly DiffHunk[], make: ViewProps['hunkActions']) => Actions;
}

/** Keeps what the last render made. A slice with equal data gets the same objects again, and does not render. */
function createMemory(): Memory {
  let lastLines: Lines | undefined;
  let lastPlaced: Placed | undefined;
  let lastActions: Actions | undefined;
  return {
    cut: (hunks, limit) => (lastLines = cutLines(hunks, limit, lastLines)),
    place: (lines, comments, drafts) => (lastPlaced = placeAll(lines, comments, drafts, lastPlaced)),
    actions: (lines, hunks, make) => (lastActions = actionsOf(lines, hunks, make, lastActions)),
  };
}

interface Placed {
  slices: ReadonlyMap<number, readonly Extra[]>;
  lost: readonly Extra[];
}

function placeAll(
  lines: Lines,
  comments: readonly DiffComment[],
  drafts: readonly DiffDraft[],
  last: Placed | undefined,
): Placed {
  const slices = new Map<number, Extra[]>();
  const lost: Extra[] = [];
  const add = (spot: DiffPlace, make: (at: number) => Extra, isLost: boolean): void => {
    const found = isLost ? undefined : lines.find(spot);
    if (!found) {
      lost.push(make(-1));
      return;
    }
    const own = slices.get(found[0]) ?? [];
    own.push(make(found[1]));
    slices.set(found[0], own);
  };
  for (const comment of comments) add(comment, (at) => ({ at, comment }), comment.lostReason !== undefined);
  for (const draft of drafts) add(draft, (at) => ({ at, draft }), false);
  const result = new Map<number, readonly Extra[]>();
  for (const [index, own] of slices) {
    own.sort((a, b) => a.at - b.at);
    const before = last?.slices.get(index);
    result.set(index, before && sameExtras(before, own) ? before : own);
  }
  return { slices: result, lost };
}

function sameExtras(a: readonly Extra[], b: readonly Extra[]): boolean {
  return (
    a.length === b.length &&
    a.every((extra, index) => {
      const other = b[index];
      return (
        other !== undefined &&
        extra.at === other.at &&
        extra.comment?.id === other.comment?.id &&
        extra.comment?.text === other.comment?.text &&
        extra.draft?.text === other.draft?.text &&
        extra.draft?.busy === other.draft?.busy
      );
    })
  );
}

type Actions = ReadonlyMap<number, readonly (readonly DiffHunkAction[])[]>;

/** The buttons of the bars in each slice. */
function actionsOf(
  lines: Lines,
  hunks: readonly DiffHunk[],
  make: ((hunk: DiffHunk) => readonly DiffHunkAction[]) | undefined,
  last: Actions | undefined,
): Actions {
  const result = new Map<number, readonly (readonly DiffHunkAction[])[]>();
  if (!make) return result;
  for (const [index, slice] of lines.slices.entries()) {
    const own: (readonly DiffHunkAction[])[] = [];
    for (const { kind, hunk } of slice) {
      const given = kind === 'bar' ? hunks[hunk] : undefined;
      if (given) own.push(make(given));
    }
    if (own.length === 0) continue;
    const before = last?.get(index);
    const same =
      before?.length === own.length &&
      own.every(
        (list, at) =>
          before[at]?.length === list.length &&
          list.every((action, place) => {
            const old = before[at]?.[place];
            return (
              old?.label === action.label && old.busy === action.busy && old.offReason === action.offReason
            );
          }),
      );
    result.set(index, same ? before : own);
  }
  return result;
}

// --- One slice ---

interface Part {
  item: Item | undefined;
  extra: Extra | undefined;
  at: number;
}

/** The lines of a slice, each with its comments below it. */
function partsOf(slice: Slice, extras: readonly Extra[]): Part[] {
  const parts: Part[] = [];
  let next = 0;
  for (const [at, item] of slice.entries()) {
    parts.push({ item, extra: undefined, at });
    for (; extras[next]?.at === at; next++) parts.push({ item: undefined, extra: extras[next], at });
  }
  return parts;
}

function textOf({ item, extra }: Part, words: Words): string {
  if (extra) return extra.comment?.text ?? '';
  if (!item) return '';
  if (item.kind === 'no-newline') return words.diffNoNewline;
  return item.kind === 'bar' ? barTexts(item, words).join(', ') : item.text;
}

/** Which lines the hunk covers, how many unchanged ones come before it, and where it is. */
function barTexts(item: Item, words: Words): string[] {
  const { old, new: fresh, oldEnd, newEnd, before, text } = item;
  const texts = [
    newEnd >= fresh || oldEnd < old ? words.diffLines(fresh, newEnd) : words.diffRemovedLines(old, oldEnd),
  ];
  if (before > 0) texts.push(words.diffBefore(before));
  if (text) texts.push(text);
  return texts;
}

interface SliceProps {
  index: number;
  slice: Slice;
  rows: boolean;
  extras: readonly Extra[];
  actions: readonly (readonly DiffHunkAction[])[] | undefined;
  canComment: boolean;
  removable: boolean;
  live: Live;
}

const SliceView = memo(function SliceView({
  index,
  slice,
  rows,
  extras,
  actions,
  canComment,
  removable,
  live,
}: SliceProps): ReactElement {
  const words = useWords();
  const element = useRef<HTMLDivElement>(null);
  const parts = partsOf(slice, extras);
  // An open box needs its row.
  const drawn = rows || extras.some(({ draft }) => draft);
  const texts = parts.map((part) => textOf(part, words));
  // oxlint-disable-next-line react/memo-dependencies, react/exhaustive-deps -- a new object for each new content
  const content = useMemo(() => ({}), [slice, extras]);
  useLayoutEffect(() => {
    if (!element.current) return;
    // A comment needs about three lines.
    live.register(index, {
      element: element.current,
      texts,
      rows: drawn,
      lines: slice.length + extras.length * 3,
      content,
    });
  });
  const bars = parts.filter(({ item }) => item?.kind === 'bar');
  return (
    <div ref={element} role="rowgroup" className="nd-diff-slice" data-far={drawn ? undefined : ''}>
      {drawn ? (
        parts.map((part, place) => {
          const { item, extra, at } = part;
          if (extra)
            return (
              <div
                role="row"
                className="nd-diff-extra"
                key={extra.draft ? `${String(at)} draft` : extra.comment.id}
              >
                <div role="cell" aria-colspan={4} className="nd-part" translate="yes">
                  {extra.draft ? (
                    <DraftBox draft={extra.draft} live={live} />
                  ) : (
                    <CommentBox comment={extra.comment} live={live} removable={removable} />
                  )}
                </div>
              </div>
            );
          if (item?.kind === 'bar')
            return (
              <Bar
                key={at}
                item={item}
                actions={actions?.[bars.indexOf(part)] ?? none}
                run={(name) => {
                  const hunk = live.now.props.hunks[item.hunk];
                  if (hunk)
                    live.now.props
                      .hunkActions?.(hunk)
                      .find(({ label }) => label === name)
                      ?.onClick();
                }}
              />
            );
          if (item?.kind === 'no-newline')
            return (
              <div role="row" className="nd-diff-end" key={at}>
                <span role="cell" aria-colspan={4} className="nd-part" translate="yes" data-text="">
                  {texts[place]}
                </span>
              </div>
            );
          return item ? rowOf(item, at, canComment, words) : null;
        })
      ) : (
        <div role="row" className="nd-part">
          <pre role="cell" aria-colspan={4} className="nd-diff-text">
            {texts.join('\n')}
          </pre>
        </div>
      )}
    </div>
  );
});

/** The numbers, the sign and its word are in attributes, so that the text of a line is only its text. */
function rowOf(item: Item, at: number, canComment: boolean, words: Words): ReactElement {
  const { kind, text, old, new: fresh, other } = item;
  const word =
    kind === 'added' ? words.diffAddedLine : kind === 'removed' ? words.diffRemovedLine : undefined;
  return (
    <div role="row" className="nd-diff-line" data-kind={kind} data-item={at} key={at}>
      <span role="cell" className="nd-diff-old" data-n={old || undefined} />
      {canComment ? (
        <span role="cell" className="nd-diff-new">
          <button
            type="button"
            tabIndex={-1}
            className="nd-diff-add"
            aria-label={fresh ? words.commentOnLine(fresh) : words.commentOnRemovedLine(old)}
            data-n={fresh || undefined}
          />
        </span>
      ) : (
        <span role="cell" className="nd-diff-new" data-n={fresh || undefined} />
      )}
      <span role="cell" className="nd-diff-sign" data-word={word} />
      <span role="cell" className="nd-diff-code" data-text="">
        {other === undefined
          ? text
          : changedParts(text, other).map(([part, changed], place) =>
              changed ? (
                // oxlint-disable-next-line react/no-array-index-key -- a part has only its place
                <span className="nd-diff-word" key={place}>
                  {part}
                </span>
              ) : (
                part
              ),
            )}
      </span>
    </div>
  );
}

function Bar({
  item,
  actions,
  run,
}: {
  item: Item;
  actions: readonly DiffHunkAction[];
  run: (label: string) => void;
}): ReactElement {
  const words = useWords();
  const [range, ...facts] = barTexts(item, words);
  return (
    <div role="row" className="nd-diff-bar">
      <div role="cell" aria-colspan={4} className="nd-part" translate="yes">
        <span className="nd-diff-range" data-text="">
          <strong className="nd-part">{range}</strong>
          {facts.map((fact) => `, ${fact}`).join('')}
        </span>
        {actions.length > 0 ? (
          <span className="nd-diff-actions">
            {actions.map(({ label, busy = false, offReason }) => {
              const button = (
                <Button
                  key={label}
                  size="tiny"
                  variant="quiet"
                  busy={busy}
                  disabled={Boolean(offReason)}
                  onClick={() => run(label)}
                >
                  {label}
                </Button>
              );
              return offReason ? (
                <Tooltip key={label} text={offReason} openOnPress>
                  {button}
                </Tooltip>
              ) : (
                button
              );
            })}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function nameOf({ side, line }: DiffPlace, words: Words): string {
  return side === 'old' ? words.diffRemovedLines(line, line) : words.diffLines(line, line);
}

function CommentBox({
  comment,
  reason,
  live,
  removable,
}: {
  comment: DiffComment;
  reason?: string;
  live: Live;
  removable: boolean;
}): ReactElement {
  const words = useWords();
  const name = nameOf(comment, words);
  return (
    <div className="nd-diff-comment">
      {reason ? (
        <p className="nd-diff-reason">
          <strong className="nd-part">{name}:</strong> {reason}
        </p>
      ) : null}
      <p className="nd-diff-said" dir="auto" data-text="">
        {comment.text}
      </p>
      {removable ? (
        <IconButton
          size="tiny"
          label={words.removeComment(name)}
          onClick={() => live.now.props.onCommentRemove?.(comment)}
        >
          <CloseIcon />
        </IconButton>
      ) : null}
    </div>
  );
}

function DraftBox({ draft, reason, live }: { draft: DiffDraft; reason?: string; live: Live }): ReactElement {
  const words = useWords();
  const area = useRef<HTMLTextAreaElement>(null);
  const key = keyOf(draft);
  useFocusOfBox(area, key, live);
  const ready = draft.text.trim() !== '' && !draft.busy;
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the keys come from the field and its buttons
    <div
      className="nd-diff-comment"
      data-draft={key}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Escape') change(live, draft, null);
        else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          if (ready) live.now.props.onCommentAdd?.(draft);
        } else return;
        // A window around the diff must stay open.
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {reason ? (
        <p className="nd-diff-reason">
          <strong className="nd-part">{nameOf(draft, words)}:</strong> {reason}
        </p>
      ) : null}
      <TextArea
        ref={area}
        rows={3}
        aria-label={
          draft.side === 'old' ? words.commentOnRemovedLine(draft.line) : words.commentOnLine(draft.line)
        }
        value={draft.text}
        onChange={(event) => change(live, draft, event.target.value)}
      />
      <div className="nd-diff-send">
        <Button size="small" variant="quiet" onClick={() => change(live, draft, null)}>
          {words.cancel}
        </Button>
        <Button
          size="small"
          variant="primary"
          disabled={!ready && !draft.busy}
          busy={draft.busy ?? false}
          onClick={() => live.now.props.onCommentAdd?.(draft)}
        >
          {words.addComment}
        </Button>
      </div>
    </div>
  );
}

/** Lines that move can put the box into a different slice. It is a new element there, and gets the focus and the caret. */
function useFocusOfBox(area: RefObject<HTMLTextAreaElement | null>, key: string, live: Live): void {
  const now = useRef(key);
  useEffect(() => {
    now.current = key;
  }, [key]);
  useLayoutEffect(() => {
    const element = area.current;
    if (!element) return undefined;
    const { left } = live.now;
    if (live.now.opening === now.current) {
      live.set({ opening: '' });
      element.focus();
    } else if (left && (left.key === now.current || left.text === element.value)) {
      live.set({ left: undefined });
      element.focus({ preventScroll: true });
      element.setSelectionRange(left.start, left.end);
    }
    return () => {
      if (!element.parentElement?.contains(document.activeElement)) return;
      live.set({
        left: {
          key: now.current,
          text: element.value,
          start: element.selectionStart,
          end: element.selectionEnd,
        },
      });
    };
  }, [area, live]);
}
