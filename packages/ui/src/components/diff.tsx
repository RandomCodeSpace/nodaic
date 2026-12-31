'use client';

/* oxlint-disable jsx-a11y/prefer-tag-over-role -- the browser cannot skip a part of a table element, so these are boxes */

import {
  memo,
  useEffect,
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
import { useCountText } from './count-text.ts';
import { cx } from './cx.ts';
import { DiffCount } from './diff-count.tsx';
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
import { useDiffWords, type DiffWords as Words } from './diff-words.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { cutName, EdgeFolder, FileName, FullName } from './file-name.tsx';
import { ArrowRightIcon, CloseIcon, EditIcon } from './icons.tsx';
import { TextArea } from './input.tsx';
import type { NativeProps } from './native-props.ts';
import { Note } from './note.tsx';
import { oneOf } from './one-of.ts';
import { watchClicks } from './press-guard.ts';
import { Skeleton } from './skeleton.tsx';
import { Spinner } from './spinner.tsx';
import { Tag } from './tag.tsx';
import type { Tone } from './tone.ts';
import { Tooltip } from './tooltip.tsx';
import { withRef } from './with-ref.ts';

export type { DiffPosition } from './diff-follow.ts';
export type { DiffPlace, DiffSide } from './diff-lines.ts';
export * from './diff-parse.ts';

/** A button in the bar of a hunk. */
export interface DiffHunkAction<Label extends string = string> {
  label: Name<Label>;
  onClick: () => void;
  /** It stands before the label. In a narrow part, only the icon shows. */
  icon?: ReactElement;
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
  /** Quiet words beside the button that removes it, for example "Not sent yet". An empty text shows nothing. */
  detail?: string;
}

/** The text in an open box. */
export interface DiffDraft extends DiffPlace {
  /** It stays the same while the text and the line change. */
  id: string;
  text: string;
  /** The line or the file went away. The text shows above the lines with this reason, and the user can edit it. */
  lostReason?: string;
  /** The application saves the comment. */
  busy?: boolean;
}

interface DiffBase<Path extends string> extends Omit<NativeProps<'section'>, 'children' | 'aria-label'> {
  /** The path of the file. It is also the name of the section. */
  path: Name<Path>;
  /** The path before, if the file has a new name. */
  oldPath?: string;
  status?: DiffStatus;
  /** Shows the status as a tag. Without it, a tag shows for each status but `changed`, because that is the normal one. */
  statusTag?: boolean;
  /**
   * The head stands on the surface around the diff. Below it, `well` has the ground of all code. `plain` has no ground, no
   * corners and no edge: the panel around it is its surface.
   */
  variant?: 'well' | 'plain';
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
  | {
      state: 'loading';
      /** The changed lines, from `parseDiff` or your own. */
      hunks?: readonly DiffHunk[] | undefined;
      message?: never;
      onRetry?: never;
    }
  | {
      state: 'failed';
      hunks?: readonly DiffHunk[] | undefined;
      /** A text in the place of the normal one, for example what went wrong. */
      message?: ReactNode;
      /** Shows a button that tries it again. */
      onRetry?: () => void;
    }
  | { state: 'cut'; hunks: readonly DiffHunk[]; message?: ReactNode; onRetry?: never }
  | {
      state?: 'ready';
      /** `undefined` is for a file that a person folded: it has only its head. */
      hunks: readonly DiffHunk[] | undefined;
      message?: never;
      onRetry?: never;
    };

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
      /** The text in an empty box. */
      commentPlaceholder?: string;
      /** The words of the button that adds the comment. Normally "Add". */
      commentAddLabel?: string;
    }
  | {
      comments?: readonly DiffComment[];
      drafts?: never;
      onDraftsChange?: never;
      onCommentAdd?: never;
      onCommentRemove?: (comment: DiffComment) => void;
      commentPlaceholder?: never;
      commentAddLabel?: never;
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
    statusTag,
    variant = 'well',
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
    commentPlaceholder,
    commentAddLabel,
    className,
    ...rest
  }: DiffProps<Path>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  useScrollMark();
  const words = useDiffWords();
  const kind = oneOf<DiffStatus>(status, ['changed', 'added', 'removed', 'renamed'], 'changed');
  const now = oneOf(state, states, 'ready');
  const small = size === 'small';
  const moved = oldPath !== undefined && oldPath !== '' && oldPath !== path;
  const textless = now === 'binary' || now === 'unchanged' || now === 'whitespace';
  const given = textless ? undefined : hunks;
  const [sum, minus] = useMemo(() => [count(given, 'added'), count(given, 'removed')], [given]);
  const [plus, less] = [added ?? sum, removed ?? minus];
  // They stand directly behind the name, because they are about this file. `aside` is alone at the end.
  const counts = <DiffCount added={plus} removed={less} />;
  return (
    <section
      {...rest}
      ref={ref}
      aria-label={path}
      aria-busy={now === 'loading' || undefined}
      className={cx('nd-diff', className)}
      data-variant={variant === 'plain' ? 'plain' : undefined}
      data-size={small ? 'small' : undefined}
      data-scroll={scroll === 'box' && !small ? 'box' : undefined}
    >
      <div className="nd-diff-head nd">
        {(statusTag ?? kind !== 'changed') ? (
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
        ) : null}
        {small ? (
          <span className="nd-diff-path nd" title={path} translate="no">
            <span className="nd-diff-names nd" dir="ltr">
              {moved ? (
                <>
                  <span className="nd-diff-from nd">{oldPath}</span>
                  {/* An icon, because `→` is in a font file of its own, and the line would move when it comes. */}
                  <span className="nd-diff-to nd">
                    <ArrowRightIcon />
                  </span>
                </>
              ) : null}
              <FileName path={path} onEdge />
            </span>
            {counts}
          </span>
        ) : moved ? (
          <span className="nd-diff-path nd" data-full="" dir="ltr" translate="no">
            <span className="nd-diff-from nd">
              <FullName path={oldPath} />
            </span>{' '}
            <span className="nd-diff-to nd">
              <ArrowRightIcon />
            </span>{' '}
            <FullName path={path}>{counts}</FullName>
          </span>
        ) : (
          <OneName path={path} added={plus} removed={less}>
            {counts}
          </OneName>
        )}
        {now === 'loading' ? <Spinner label={words.loading} /> : null}
        {aside ? <span className="nd-diff-aside nd">{aside}</span> : null}
      </div>
      {/* The head stands on the surface around it, as a heading, and the card starts here. A folded file has no card. */}
      <div className="nd-diff-card nd">
        {now === 'failed' ? (
          <Note tone="danger" role="alert" className="nd-diff-note nd">
            {message || words.diffFailed}{' '}
            {onRetry ? (
              <Button variant="link" onClick={onRetry}>
                {words.tryAgain}
              </Button>
            ) : null}
          </Note>
        ) : null}
        {now === 'cut' ? (
          <Note tone="warning" className="nd-diff-note nd">
            {message || words.diffCut}
          </Note>
        ) : null}
        {now === 'loading' && !given ? <Skeleton lines={8} className="nd-diff-wait nd" /> : null}
        {textless || (given?.length === 0 && now === 'ready') ? (
          <p className="nd-diff-empty nd">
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
          placeholder={commentPlaceholder}
          addLabel={commentAddLabel}
          waiting={(now === 'loading' || now === 'failed') && !given}
        />
      </div>
    </section>
  );
});

/**
 * The path and its counts in one line. The attribute has the shortest form that a person can use: the name without its folder,
 * and the counts. CSS takes its width to know if the head needs a second line.
 */
function OneName({
  path,
  added,
  removed,
  children,
}: {
  path: string;
  added: number;
  removed: number;
  children: ReactElement;
}): ReactElement {
  const { folder, start, end } = cutName(path);
  const text = useCountText();
  const shortest = [start + end, added > 0 && `+${text(added)}`, removed > 0 && `−${text(removed)}`];
  return (
    <span
      className="nd-diff-path nd"
      data-nd-name={shortest.filter(Boolean).join(' ')}
      title={path}
      translate="no"
    >
      <span className="nd-diff-names nd" dir="ltr">
        {/* A screen reader and a copy would take the parts as different words. */}
        <span className="nd-hidden nd">{path}</span>
        {folder === '' ? null : <EdgeFolder folder={folder} />}
        <span className="nd-diff-own nd">
          <span className="nd-cut-name-own nd" aria-hidden="true">
            <span className="nd-cut-name-start nd">{start}</span>
            {end === '' ? null : <span className="nd-cut-name-end nd">{end}</span>}
          </span>
          {children}
        </span>
      </span>
    </span>
  );
}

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
  placeholder: string | undefined;
  addLabel: string | undefined;
  /** Nobody knows the lines, so nobody can say that one went away. */
  waiting: boolean;
}

/** A comment or an open box below a line of a slice. */
type Extra = { at: number } & (
  | { comment: DiffComment; draft?: undefined }
  | { draft: DiffDraft; comment?: undefined }
);

interface Caret {
  start: number;
  end: number;
}

/** What all slices share. */
interface State {
  props: ViewProps;
  lines: Lines;
  placed: Placed;
  rows: ReadonlySet<number>;
  /** The box with the focus went away in this step: a different slice can have it now. */
  left: (Caret & { draft: DiffDraft }) | undefined;
  /** Gives the focus to the line of a draft. */
  toLine?: ((draft: DiffDraft) => void) | undefined;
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

function withText(draft: DiffDraft, text: string): DiffDraft {
  return { ...draft, text };
}

/** Writes the new text of a box, or closes it. */
function change(live: Live, draft: DiffDraft, text: string | null): void {
  const { drafts, onDraftsChange } = live.now.props;
  if (text === null) onDraftsChange?.(drafts.filter(({ id }) => id !== draft.id));
  else onDraftsChange?.(drafts.map((other) => (other.id === draft.id ? withText(other, text) : other)));
}

const firstRows: ReadonlySet<number> = new Set([0, 1]);

function View(props: ViewProps): ReactElement {
  const { hunks, small, box, cut, defaultPosition, comments, drafts, onDraftsChange, hunkActions } = props;
  const { placeholder, addLabel } = props;
  const words = useDiffWords();
  const [all, setAll] = useState(false);
  const view = useRef<HTMLDivElement>(null);
  const follower = useRef<Follower>(null);
  const canComment = onDraftsChange !== undefined;

  const [memory] = useState(createMemory);
  // The bar of the first hunk can have nothing to say, for example in a new file.
  const bars = hunkActions !== undefined;
  const short = useMemo(
    () => (small && !all ? memory.cut(hunks, smallLimit, bars) : undefined),
    [hunks, small, all, bars, memory],
  );
  // Nobody may lose an open box in the lines that do not show.
  const enough =
    short?.complete || drafts.every((draft) => draft.lostReason !== undefined || short?.find(draft));
  // A new letter in a box does not cut the lines again.
  const lines = useMemo(
    () => (short && enough ? short : memory.cut(hunks, Infinity, bars)),
    [hunks, short, enough, bars, memory],
  );
  const present = lines.slices.length > 0;
  const placed = useMemo(() => memory.place(lines, comments, drafts), [lines, comments, drafts, memory]);
  const actions = memory.actions(lines, hunks, hunkActions);

  const [rows, setRows] = useState<ReadonlySet<number>>(() => {
    const at = defaultPosition && lines.find(defaultPosition)?.[0];
    return at ? new Set([at - 1, at, at + 1]) : firstRows;
  });
  const [live] = useState(() => createLive({ props, lines, placed, rows, left: undefined }));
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
    watchClicks(element.ownerDocument);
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
    live.set({ toLine: follow.focus });
    follow.update();
    if (live.now.props.defaultPosition) follow.goTo(live.now.props.defaultPosition);
    return () => {
      follow.end();
      follower.current = null;
    };
  }, [box, present, live]);

  // The elements have new lines or new comments.
  useLayoutEffect(() => follower.current?.update(), [lines, placed]);

  const lost = useRef<HTMLDivElement>(null);
  const focusDraft = (id: string): void => {
    for (const place of [lost.current, view.current])
      for (const one of place?.querySelectorAll('[data-nd-draft]') ?? none)
        if (one.getAttribute('data-nd-draft') === id) {
          one.querySelector('textarea')?.focus({ preventScroll: true });
          // The complete box, with its buttons
          one.scrollIntoView({ block: 'nearest' });
        }
  };
  // A new box takes the focus, also if the application opens it. More than one are a list that the application loaded.
  const known = useRef<ReadonlySet<string>>(null);
  useLayoutEffect(() => {
    const before = known.current;
    known.current = new Set(drafts.map(({ id }) => id));
    const [fresh, second] = before ? drafts.filter(({ id }) => !before.has(id)) : none;
    if (fresh && !second) focusDraft(fresh.id);
  }, [drafts]);

  // An open box that closed gives the focus back to its line.
  useLayoutEffect(() => {
    const { left } = live.now;
    if (left) {
      live.set({ left: undefined });
      if (document.activeElement === document.body || document.activeElement === null)
        follower.current?.focus(left.draft);
    }
    follower.current?.keepFocus();
  });

  const above = placed.lost.filter(
    ({ draft, comment }) => !props.waiting || (draft ?? comment).lostReason !== undefined,
  );

  const press = useRef({ finger: false, selected: false, x: 0, y: 0 });
  /** A click with the mouse waits for a second one, because a double click selects a word. */
  const later = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(later.current), []);
  function open(target: Element): void {
    const found = partOf(live.shown, target);
    const slice = found && lines.slices[found[0]];
    const row = target.closest('.nd-diff-line');
    const item = slice?.[Number(row?.getAttribute('data-nd-item') ?? -1)];
    const spot = placeOf(item);
    if (!found || !item || !spot) return;
    const at = slice?.indexOf(item);
    const there = placed.slices.get(found[0])?.find((extra) => extra.draft && extra.at === at);
    if (there?.draft) focusDraft(there.draft.id);
    else onDraftsChange?.([...drafts, { id: newId(spot, drafts), ...spot, text: '' }]);
  }
  // The late click must see the drafts that came in the meantime.
  const latest = useRef(open);
  useLayoutEffect(() => {
    latest.current = open;
  });

  return (
    <>
      {above.length > 0 ? (
        <div ref={lost} className="nd-diff-lost nd">
          {above.map(({ draft, comment }) =>
            draft ? (
              <LostDraft
                key={`draft ${draft.id}`}
                draft={draft}
                live={live}
                placeholder={placeholder}
                addLabel={addLabel}
              />
            ) : (
              <CommentBox
                key={comment.id}
                comment={comment}
                reason={comment.lostReason || words.commentLost}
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
          className="nd-diff-view nd"
          role="table"
          aria-label={words.diffTable}
          // The keyboard scrolls the box. In the page, only a script gives it the focus.
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- allow keyboard scrolling
          tabIndex={box ? 0 : -1}
          dir="ltr"
          translate="no"
          data-nd-digits={Math.max(2, Math.min(lines.digits, 7))}
          data-nd-comment={canComment ? '' : undefined}
          onPointerDown={(event: PointerEvent) => {
            clearTimeout(later.current);
            press.current = {
              finger: event.pointerType === 'touch',
              selected: hasSelection(),
              x: event.clientX,
              y: event.clientY,
            };
          }}
          onClick={(event: MouseEvent) => {
            clearTimeout(later.current);
            if (!canComment || !(event.target instanceof Element)) return;
            const button = event.target.closest('.nd-diff-add');
            if (button) {
              open(button);
              return;
            }
            const { finger, selected, x, y } = press.current;
            const row = event.target.closest('.nd-diff-line');
            // A press that selects a text, or takes a selection away, is not for the line.
            if (!row || selected || hasSelection() || event.target.closest('a, button')) return;
            if (finger) {
              open(row);
              return;
            }
            const isPlain = !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey);
            const isStill = Math.hypot(event.clientX - x, event.clientY - y) < 5;
            if (event.button === 0 && event.detail < 2 && isPlain && isStill)
              later.current = setTimeout(() => {
                if (!hasSelection()) latest.current(row);
              }, doubleClick);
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
          <div role="rowgroup" className="nd-diff-columns nd">
            <div role="row" className="nd-part nd">
              <span role="columnheader" className="nd-part nd">
                {words.diffOldLine}
              </span>
              <span role="columnheader" className="nd-part nd">
                {words.diffNewLine}
              </span>
              <span role="columnheader" className="nd-part nd">
                {words.diffChange}
              </span>
              <span role="columnheader" className="nd-part nd">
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
              placeholder={placeholder}
              addLabel={addLabel}
              live={live}
            />
          ))}
        </div>
      ) : null}
      {!lines.complete ? (
        <Button
          size="small"
          className="nd-diff-all nd"
          onClick={() => {
            view.current?.focus({ preventScroll: true });
            setAll(true);
          }}
        >
          {words.showAllLines(lines.total)}
        </Button>
      ) : cut ? (
        <p className="nd-diff-empty nd">{words.diffCutEnd}</p>
      ) : null}
    </>
  );
}

/** The same for the same line, so nothing here is random. A draft that lost this line can still have the name. */
function newId(place: DiffPlace, drafts: readonly DiffDraft[]): string {
  const key = keyOf(place);
  let id = key;
  for (let next = 2; drafts.some((draft) => draft.id === id); next++) id = `${key} ${String(next)}`;
  return id;
}

/** How long a click on a text waits for a second one, in milliseconds. */
const doubleClick = 300;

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
  cut: (hunks: readonly DiffHunk[], limit: number, bars: boolean) => Lines;
  place: (lines: Lines, comments: readonly DiffComment[], drafts: readonly DiffDraft[]) => Placed;
  actions: (lines: Lines, hunks: readonly DiffHunk[], make: ViewProps['hunkActions']) => Actions;
}

/** Keeps what the last render made. A slice with equal data gets the same objects again, and does not render. */
function createMemory(): Memory {
  let lastLines: Lines | undefined;
  let lastPlaced: Placed | undefined;
  let lastActions: Actions | undefined;
  return {
    cut: (hunks, limit, bars) => (lastLines = cutLines(hunks, limit, lastLines, bars)),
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
  for (const draft of drafts) add(draft, (at) => ({ at, draft }), draft.lostReason !== undefined);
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
      if (!other || extra.at !== other.at) return false;
      const [now, old] = [extra.draft ?? extra.comment, other.draft ?? other.comment];
      return (
        now.id === old.id &&
        now.text === old.text &&
        now.side === old.side &&
        now.line === old.line &&
        !extra.draft === !other.draft &&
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
              old?.label === action.label &&
              old.icon?.type === action.icon?.type &&
              old.busy === action.busy &&
              old.offReason === action.offReason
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

/** Between the facts in the bar of a hunk */
const separator = ' · ';

function textOf({ item, extra }: Part, words: Words): string {
  if (extra) return extra.comment?.text ?? '';
  if (!item) return '';
  if (item.kind === 'no-newline') return words.diffNoNewline;
  return item.kind === 'bar' ? barTexts(item, words).join(separator) : item.text;
}

/** How many unchanged lines come before the hunk, and where it is. Without both, which lines it covers. */
function barTexts(item: Item, words: Words): string[] {
  const { old, new: fresh, oldEnd, newEnd, before, text } = item;
  const texts = [before > 0 ? words.diffBefore(before) : '', text].filter(Boolean);
  if (texts.length > 0) return texts;
  return [
    newEnd >= fresh || oldEnd < old ? words.diffLines(fresh, newEnd) : words.diffRemovedLines(old, oldEnd),
  ];
}

interface SliceProps {
  index: number;
  slice: Slice;
  rows: boolean;
  extras: readonly Extra[];
  actions: readonly (readonly DiffHunkAction[])[] | undefined;
  canComment: boolean;
  removable: boolean;
  placeholder: string | undefined;
  addLabel: string | undefined;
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
  placeholder,
  addLabel,
  live,
}: SliceProps): ReactElement {
  const words = useDiffWords();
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
  // A new letter in a box draws only the box again, and not the lines around it.
  const lines = useMemo(
    () => (drawn ? slice.map((item, at) => rowOf(item, at, canComment, words)) : undefined),
    [drawn, slice, canComment, words],
  );
  const bars = parts.filter(({ item }) => item?.kind === 'bar');
  return (
    <div ref={element} role="rowgroup" className="nd-diff-slice nd" data-nd-far={drawn ? undefined : ''}>
      {drawn ? (
        parts.map((part, place) => {
          const { item, extra, at } = part;
          if (extra)
            return (
              <div
                role="row"
                className="nd-diff-extra nd"
                key={extra.draft ? `draft ${extra.draft.id}` : extra.comment.id}
              >
                <div role="cell" aria-colspan={4} className="nd-part nd" translate="yes">
                  {extra.draft ? (
                    <DraftBox draft={extra.draft} live={live} placeholder={placeholder} addLabel={addLabel} />
                  ) : (
                    <CommentBox comment={extra.comment} live={live} removable={removable} />
                  )}
                </div>
              </div>
            );
          if (item?.kind === 'bar')
            return (
              <Bar
                // The old file does not change, so this names the same part also when a part before it goes away. A new part
                // is a new element, and `watchClicks` sees it.
                key={`bar ${String(item.old)}${item.oldEnd < item.old ? ' empty' : ''}`}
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
              <div role="row" className="nd-diff-end nd" key={at}>
                <span
                  role="cell"
                  aria-colspan={4}
                  className="nd-diff-remark nd"
                  translate="yes"
                  data-nd-text=""
                >
                  {texts[place]}
                </span>
              </div>
            );
          return lines?.[at] ?? null;
        })
      ) : (
        <div role="row" className="nd-part nd">
          <pre role="cell" aria-colspan={4} className="nd-diff-text nd">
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
    <div role="row" className="nd-diff-line nd" data-nd-kind={kind} data-nd-item={at} key={at}>
      <span role="cell" className="nd-diff-old nd" data-nd-n={old || undefined} />
      {canComment ? (
        <span role="cell" className="nd-diff-new nd">
          <button
            type="button"
            tabIndex={-1}
            className="nd-diff-add nd"
            aria-label={fresh ? words.commentOnLine(fresh) : words.commentOnRemovedLine(old)}
            data-nd-n={fresh || undefined}
          />
        </span>
      ) : (
        <span role="cell" className="nd-diff-new nd" data-nd-n={fresh || undefined} />
      )}
      <span role="cell" className="nd-diff-sign nd" data-nd-word={word} />
      <span role="cell" className="nd-diff-code nd" data-nd-text="">
        {other === undefined
          ? text
          : changedParts(text, other).map(([part, changed], place) =>
              changed ? (
                // oxlint-disable-next-line react/no-array-index-key -- a part has only its place
                <span className="nd-diff-word nd" key={place}>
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
  const words = useDiffWords();
  const texts = barTexts(item, words);
  const title = item.text ? texts.at(-1) : undefined;
  return (
    <div role="row" className="nd-diff-bar nd">
      <div role="cell" aria-colspan={4} className="nd-diff-hunk nd" translate="yes">
        <span className="nd-diff-range nd" data-nd-text="">
          {title === undefined ? texts.join(separator) : texts.slice(0, -1).map((text) => text + separator)}
          {title === undefined ? null : (
            <span className="nd-diff-title nd" translate="no">
              {title}
            </span>
          )}
        </span>
        {actions.length > 0 ? (
          <span className="nd-diff-actions nd">
            {actions.map(({ label, icon, busy = false, offReason }) => {
              const button = (
                <Button
                  key={label}
                  size="tiny"
                  variant="quiet"
                  tone="neutral"
                  title={icon ? label : undefined}
                  busy={busy}
                  disabled={Boolean(offReason)}
                  onClick={() => run(label)}
                >
                  {icon}
                  {icon ? <span className="nd-diff-act nd">{label}</span> : label}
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
  const words = useDiffWords();
  const name = nameOf(comment, words);
  return (
    <div className="nd-diff-comment nd">
      {reason ? <Reason place={comment} reason={reason} /> : null}
      <p className="nd-diff-said nd" dir="auto" data-nd-text="">
        {comment.text}
      </p>
      {comment.detail ? (
        <p className="nd-diff-detail nd" dir="auto">
          {comment.detail}
        </p>
      ) : null}
      {removable ? (
        <span className="nd-diff-tools nd">
          <IconButton
            size="tiny"
            label={words.removeComment(name)}
            onClick={() => live.now.props.onCommentRemove?.(comment)}
          >
            <CloseIcon />
          </IconButton>
        </span>
      ) : null}
    </div>
  );
}

function Reason({ place, reason }: { place: DiffPlace; reason: string }): ReactElement {
  const words = useDiffWords();
  return (
    <p className="nd-diff-reason nd">
      <strong className="nd-part nd">{nameOf(place, words)}:</strong> {reason}
    </p>
  );
}

interface DraftProps {
  draft: DiffDraft;
  live: Live;
  placeholder: string | undefined;
  addLabel: string | undefined;
}

/** A draft without its line. It shows its text as a comment does, and a press opens its box. */
function LostDraft(props: DraftProps): ReactElement {
  const { draft, live } = props;
  const words = useDiffWords();
  const name = nameOf(draft, words);
  const reason = draft.lostReason || words.commentLost;
  // Without a text, there is nothing to show.
  const [caret, setCaret] = useState<Caret | 'none' | undefined>(draft.text.trim() ? undefined : 'none');
  const edit = useRef<HTMLButtonElement>(null);
  const closed = useRef(false);
  useLayoutEffect(() => {
    const { left } = live.now;
    if (closed.current) {
      closed.current = false;
      live.set({ left: undefined });
      edit.current?.focus();
    } else if (left?.draft.id === draft.id) {
      // The line went away while the user wrote.
      live.set({ left: undefined });
      setCaret(left);
    }
  }, [caret, draft.id, live]);
  if (caret)
    return (
      <DraftBox
        {...props}
        reason={reason}
        caret={caret === 'none' ? undefined : caret}
        onDone={() => {
          closed.current = true;
          setCaret(undefined);
        }}
      />
    );
  return (
    <div className="nd-diff-comment nd" data-nd-tools="2">
      <Reason place={draft} reason={reason} />
      <p className="nd-diff-said nd" dir="auto">
        {draft.text}
      </p>
      <span className="nd-diff-tools nd">
        <IconButton
          ref={edit}
          size="tiny"
          label={words.editComment(name)}
          onClick={() => setCaret({ start: draft.text.length, end: draft.text.length })}
        >
          <EditIcon />
        </IconButton>
        <IconButton size="tiny" label={words.removeComment(name)} onClick={() => change(live, draft, null)}>
          <CloseIcon />
        </IconButton>
      </span>
    </div>
  );
}

function DraftBox({
  draft,
  live,
  placeholder,
  addLabel,
  reason,
  caret,
  onDone,
}: DraftProps & {
  reason?: string;
  /** The box takes the focus and puts the caret here. */
  caret?: Caret | undefined;
  /** Closes the box and keeps the text. Without it, a close removes the draft. */
  onDone?: () => void;
}): ReactElement {
  const words = useDiffWords();
  const area = useRef<HTMLTextAreaElement>(null);
  useFocusOfBox(area, draft, live, caret);
  const close = onDone && draft.text.trim() ? onDone : () => change(live, draft, null);
  const ready = draft.text.trim() !== '' && !draft.busy;
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the keys come from the field and its buttons
    <div
      className="nd-diff-comment nd"
      data-nd-draft={draft.id}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        // This key never deletes a text. The box stays, and a press on its line comes back to it.
        if (event.key === 'Escape') {
          if (onDone || draft.text.trim() === '') close();
          else live.now.toLine?.(draft);
        } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          if (ready) live.now.props.onCommentAdd?.(draft);
        } else return;
        // A window around the diff must stay open.
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {reason ? <Reason place={draft} reason={reason} /> : null}
      <TextArea
        ref={area}
        rows={3}
        aria-label={
          draft.side === 'old' ? words.commentOnRemovedLine(draft.line) : words.commentOnLine(draft.line)
        }
        placeholder={placeholder}
        value={draft.text}
        onChange={(event) => change(live, draft, event.target.value)}
      />
      <div className="nd-diff-send nd">
        <Button size="small" variant="quiet" onClick={close}>
          {onDone ? words.done : words.cancel}
        </Button>
        <Button
          size="small"
          variant="primary"
          disabled={!ready && !draft.busy}
          busy={draft.busy ?? false}
          onClick={() => live.now.props.onCommentAdd?.(draft)}
        >
          {addLabel || words.addComment}
        </Button>
      </div>
    </div>
  );
}

/** Lines that move can put the box into a different slice. It is a new element there, and gets the focus and the caret. */
function useFocusOfBox(
  area: RefObject<HTMLTextAreaElement | null>,
  draft: DiffDraft,
  live: Live,
  caret: Caret | undefined,
): void {
  const now = useRef({ draft, caret });
  useEffect(() => {
    now.current = { draft, caret };
  }, [draft, caret]);
  useLayoutEffect(() => {
    const element = area.current;
    if (!element) return undefined;
    const { left } = live.now;
    const own = left?.draft.id === now.current.draft.id ? left : undefined;
    const at = own ?? now.current.caret;
    if (own) live.set({ left: undefined });
    if (at) {
      element.focus({ preventScroll: true });
      element.setSelectionRange(at.start, at.end);
    }
    return () => {
      if (!element.parentElement?.contains(document.activeElement)) return;
      live.set({
        left: { draft: now.current.draft, start: element.selectionStart, end: element.selectionEnd },
      });
    };
  }, [area, live]);
}
