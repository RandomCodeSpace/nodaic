/* oxlint-disable jsx-a11y/prefer-tag-over-role -- a slice stands between the list and its lines, and a list element permits no other one */

import { memo, useId, type ReactElement, type ReactNode } from 'react';
import { Button } from './button.tsx';
import { Counts, FileHead, RevertedHead } from './code-files-head.tsx';
import { SliceView, type DrawnSlices } from './code-files-lines.tsx';
import type { Span } from './code-files-page.ts';
import { groupOf, hunkAt } from './code-files-plan.ts';
import type {
  BarPiece,
  CodeFile,
  CodePiece,
  CodePlace,
  CodeReverted,
  FilePlan,
  MarkSpan,
  Found,
  NoteKind,
  Section,
} from './code-files-plan.ts';
import type { CodeFilesWords } from './code-files-words.ts';
import { longestLine, textParts } from './code-lines.ts';
import type { DiffSide } from './diff-lines.ts';
import type { DiffHunk } from './diff-parse.ts';
import { directionOf } from './direction.ts';
import { UndoIcon } from './icons.tsx';
import { Note } from './note.tsx';
import { Skeleton } from './skeleton.tsx';
import { Tooltip } from './tooltip.tsx';
import { oneOf } from './one-of.ts';
import type { Name } from './closed-types.ts';
import type { BaseWords } from './words.tsx';
import { sameValue } from './same-value.ts';

/** A button in the bar of a hunk or of a change. */
export interface CodeFilesAction<Label extends string = string> {
  label: Name<Label>;
  onClick: () => void;
  /** It stands before the label. In a narrow part, only the icon shows. */
  icon?: ReactElement;
  /** The action runs on this hunk. */
  busy?: boolean;
  /** Why the button is off. Without a reason, it is on. */
  offReason?: string;
}

/** What each file needs from the view. It stays the same object. */
export interface Host {
  drawn: DrawnSlices;
  runAction: (file: string, hunk: number, label: string) => void;
  loadMore: (file: string, from: number, to: number) => void;
  load: (file: string) => void;
  undo: (reverted: CodeReverted) => void;
  /** Knows how far each file is scrolled to the side. */
  boxOf: (file: string, element: HTMLElement | null) => void;
}

export interface FilePartProps {
  plan: FilePlan;
  /** What is in the page of this file, in its order. */
  pieces: readonly CodePiece[];
  /** The keys of the pieces that a person used, and that are out of the page now. */
  away: ReadonlySet<string>;
  /** The head is one of the items in the page, and not only at the start of the view. */
  hasHead: boolean;
  /** All of it is away. */
  isAway: boolean;
  /** Lines of the file before or after these are not in the page. */
  cutStart: boolean;
  cutEnd: boolean;
  isLast: boolean;
  heads: boolean;
  /** All of it was taken back, so it has only a line. */
  back: CodeReverted | undefined;
  /** The title of its group. */
  groupTitle: string | undefined;
  folded: boolean;
  small: boolean;
  /** The head is a bar with the name first. */
  isSheet: boolean;
  statusTag: boolean | undefined;
  /** How long lines go on: in the next row, or to the side. Without a value, no line is too long. */
  mode: 'wrap' | 'side' | undefined;
  /** The letters of the longest line, for `side`. */
  cells: number;
  press: 'choose' | 'place' | undefined;
  hasMore: boolean;
  canLoad: boolean;
  chosen: Span | undefined;
  chosenHalf: DiffSide | undefined;
  goal: Span | undefined;
  goalHalf: DiffSide | undefined;
  marks: readonly MarkSpan[] | undefined;
  search: RegExp | undefined;
  found: Found | undefined;
  aside: ((file: CodeFile, group?: string) => ReactNode) | undefined;
  hunkActions: ((hunk: DiffHunk, file: CodeFile, group?: string) => readonly CodeFilesAction[]) | undefined;
  renderPlace: ((place: CodePlace, isLost: boolean) => ReactNode) | undefined;
  words: BaseWords & CodeFilesWords;
  host: Host;
}

const sameList = <Value,>(one: readonly Value[], two: readonly Value[]): boolean =>
  one.length === two.length && one.every((value, at) => value === two[at]);

/** What the application draws in a place can be new each time. All else is new only with new data. */
function sameProps(one: FilePartProps, two: FilePartProps): boolean {
  if (one.renderPlace !== two.renderPlace && two.pieces.some(({ kind }) => kind === 'place')) return false;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- both have only these properties
  const names = Object.keys(two) as (keyof FilePartProps)[];
  return names.every((name) => {
    if (name === 'pieces') return sameList(one.pieces, two.pieces);
    if (name === 'renderPlace') return true;
    if (name === 'chosen' || name === 'goal') return sameList(one[name] ?? [], two[name] ?? []);
    if (name === 'marks') return sameValue(one.marks, two.marks);
    if (name === 'away') return two.pieces.every(({ key }) => one.away.has(key) === two.away.has(key));
    return one[name] === two[name];
  });
}

/** The lines go from left to right in each language, but not what stands between them. */
const ownDirection = (element: HTMLElement | null): void => {
  const around = element?.closest('.nd-listing')?.parentElement;
  if (element && around) element.dir = directionOf(around);
};

/** One file, with what is in the page of it. */
export const FilePart = memo(function FilePart(props: FilePartProps): ReactElement {
  const { plan, pieces, away, hasHead, isAway, isLast, heads, folded, small, mode, cells, press } = props;
  const { chosen, goal, marks, search, found, words, host } = props;
  const { id, file, digits, isCode, slices } = plan;
  const { path, state } = file;
  const own = pieces.filter(({ kind }) => kind !== 'head');
  return (
    // A landmark for each of some hundred files would help nobody.
    <div
      role="group"
      // The same path can be in two groups. A file with the name of its group says it one time.
      aria-label={
        props.groupTitle && props.groupTitle.toLowerCase() !== path.toLowerCase()
          ? `${path}, ${props.groupTitle}`
          : path
      }
      aria-busy={state === 'loading' || undefined}
      className="nd-listing-file nd"
      data-nd-file={id}
      data-nd-piece={hasHead ? '' : undefined}
      data-nd-over={hasHead ? undefined : ''}
      data-nd-away={isAway ? '' : undefined}
      data-nd-gap={isLast || props.cutEnd ? undefined : ''}
    >
      {props.back ? (
        <RevertedHead reverted={props.back} words={words} onUndo={(taken) => host.undo(taken)} />
      ) : heads ? (
        <FileHead
          plan={plan}
          words={words}
          small={small}
          isSheet={props.isSheet}
          folded={small ? undefined : folded}
          statusTag={props.statusTag}
          aside={props.aside}
        />
      ) : null}
      {own.length === 0 ? null : (
        <div
          role="list"
          aria-label={words.diffTable}
          className="nd-listing-box nd"
          translate="no"
          // A file without lines has only a text of the language of the page.
          dir={slices.length > 0 ? 'ltr' : undefined}
          ref={(element) => {
            if (element && mode === 'side') element.style.setProperty('--nd-listing-cells', String(cells));
            host.boxOf(id, mode === 'side' ? element : null);
          }}
          data-nd-code={isCode ? '' : undefined}
          data-nd-two={plan.two ? '' : undefined}
          data-nd-mode={mode}
          data-nd-digits={Math.max(2, Math.min(digits, 7))}
          data-nd-press={press}
          data-nd-cut={props.cutStart ? (props.cutEnd ? 'both' : 'start') : props.cutEnd ? 'end' : undefined}
          data-nd-alone={own.length === 1 && own[0]?.kind === 'note' ? own[0].note : undefined}
          // The keyboard scrolls long lines.
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- allow keyboard scrolling
          tabIndex={mode === 'side' ? 0 : undefined}
        >
          {own.map((piece) => {
            const isOut = away.has(piece.key);
            const place: PlaceAttributes = {
              'data-nd-piece': isOut ? undefined : '',
              'data-nd-away': isOut ? '' : undefined,
            };
            if (piece.kind === 'lines') {
              const last = piece.at + piece.to - piece.from - 1;
              const [chosenFrom, chosenTo] = part(chosen, piece.at, last);
              const [goalFrom, goalTo] = part(goal, piece.at, last);
              const here = found?.file === id && found.at >= piece.at && found.at <= last ? found : undefined;
              return (
                <SliceView
                  key={piece.key}
                  piece={piece}
                  away={isOut}
                  isCode={isCode}
                  press={press}
                  chosenFrom={chosenFrom}
                  chosenTo={chosenTo}
                  goalFrom={goalFrom}
                  goalTo={goalTo}
                  chosenHalf={chosenFrom < 0 ? undefined : props.chosenHalf}
                  goalHalf={goalFrom < 0 ? undefined : props.goalHalf}
                  marks={marks?.some(({ from, to }) => from <= last && to >= piece.at) ? marks : undefined}
                  search={search}
                  foundAt={here?.at ?? -1}
                  foundFrom={here?.from ?? -1}
                  foundTo={here?.to ?? -1}
                  words={words}
                  drawn={host.drawn}
                />
              );
            }
            if (piece.kind === 'bar') return <Bar key={piece.key} {...props} bar={piece} place={place} />;
            if (piece.kind === 'reverted')
              return (
                <Reverted
                  key={piece.key}
                  reverted={piece.reverted}
                  onUndo={(taken) => host.undo(taken)}
                  isChange={plan.isCode}
                  words={words}
                  place={place}
                />
              );
            if (piece.kind === 'gone')
              return <Gone key={piece.key} piece={piece} words={words} place={place} />;
            if (piece.kind === 'place')
              return (
                <div
                  key={piece.key}
                  role="listitem"
                  className="nd-listing-place nd"
                  data-nd-side={plan.two && !piece.lost && !isOut ? piece.place.side : undefined}
                  {...place}
                >
                  <div
                    className="nd-listing-inner nd"
                    translate="yes"
                    ref={ownDirection}
                    data-nd-place={piece.place.id}
                  >
                    <div className="nd-listing-said nd">{props.renderPlace?.(piece.place, piece.lost)}</div>
                  </div>
                </div>
              );
            if (piece.kind === 'note')
              return (
                <div key={piece.key} role="listitem" className="nd-listing-notes nd" {...place}>
                  <div className="nd-listing-inner nd-listing-said nd" translate="yes" ref={ownDirection}>
                    <FileNote
                      note={piece.note}
                      file={file}
                      isCode={isCode}
                      words={words}
                      onLoad={props.canLoad ? () => host.load(id) : undefined}
                    />
                  </div>
                </div>
              );
            return null;
          })}
        </div>
      )}
    </div>
  );
}, sameProps);

/** The part of a span in some lines, or -1. The start of the span is only in its first part. */
function part(span: Span | undefined, first: number, last: number): Span {
  if (!span || span[0] > last || span[1] < first) return [-1, -1];
  // One less than the first line of the slice says that the span started before.
  return [Math.max(span[0], first - 1), Math.min(span[1], last)];
}

interface PlaceAttributes {
  'data-nd-piece': '' | undefined;
  'data-nd-away': '' | undefined;
}

/** Between the facts in the bar of a hunk */
const separator = ' · ';

/** So many lines come with one press. */
const moreLines = 20;

/**
 * How many unchanged lines come before the hunk, and where it is. Without both, which lines it covers. In a complete file, it is
 * the number of the change.
 */
function Bar({
  bar,
  place,
  plan,
  words,
  hunkActions,
  hasMore,
  host,
}: FilePartProps & { bar: BarPiece; place: PlaceAttributes }): ReactElement {
  const id = useId();
  const { file, isCode } = plan;
  const { file: name, hunk: index, title, before, old, new: fresh, oldEnd, newEnd } = bar;
  const hunk = hunkAt(plan, index);
  const actions = hunk && hunkActions ? hunkActions(hunk, file, ...groupOf(plan)) : [];
  const facts = [before > 0 ? words.diffBefore(before) : ''].filter(Boolean);
  if (isCode) facts.push(words.codeChange(index + 1, plan.bars.length));
  else if (before === 0 && title === '')
    facts.push(
      newEnd >= fresh || oldEnd < old ? words.diffLines(fresh, newEnd) : words.diffRemovedLines(old, oldEnd),
    );
  const count = Math.min(before, moreLines);
  return (
    <div
      role="listitem"
      className="nd-listing-bar nd"
      translate="yes"
      data-nd-change={isCode ? index : undefined}
      data-nd-tools={actions.length > 0 || (hasMore && count > 0) ? '' : undefined}
      {...place}
    >
      <span id={id} className="nd-listing-range nd">
        {facts.join(separator)}
        {title === '' ? null : (
          <>
            {facts.length > 0 ? separator : null}
            <span className="nd-listing-title nd" translate="no">
              {title}
            </span>
          </>
        )}
      </span>
      {hasMore && count > 0 ? (
        <Button
          size="tiny"
          variant="quiet"
          tone="neutral"
          onClick={() => host.loadMore(name, fresh - count, fresh - 1)}
        >
          {words.diffMore(count)}
        </Button>
      ) : null}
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
            // Each bar has buttons with the same names.
            aria-describedby={id}
            onClick={() => host.runAction(name, index, label)}
          >
            {icon}
            {icon ? <span className="nd-listing-act nd">{label}</span> : label}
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
    </div>
  );
}

/** The title of a group, and what the application shows below it. Both scroll away. */
export function GroupHead({
  name,
  group: { title, level = 3, detail, content },
  isAway,
}: {
  name: string;
  group: Section;
  isAway: boolean;
}): ReactElement {
  const Level = `h${oneOf(level, [2, 3, 4, 5, 6] as const, 3)}` as const;
  return (
    <div
      className="nd-listing-group nd"
      data-nd-group={name}
      data-nd-content={content ? '' : undefined}
      data-nd-piece={isAway ? undefined : ''}
      data-nd-away={isAway ? '' : undefined}
    >
      {title ? (
        <div className="nd-listing-group-line nd">
          <Level className="nd-listing-group-title nd" dir="auto">
            {title}
          </Level>
          {detail ? (
            <span className="nd-listing-group-detail nd" dir="auto">
              {detail}
            </span>
          ) : null}
        </div>
      ) : null}
      {content}
    </div>
  );
}

/** What stands in the place of a part that the person took back. */
function Reverted({
  reverted,
  onUndo,
  isChange,
  words,
  place,
}: {
  reverted: CodeReverted;
  onUndo: Host['undo'];
  /** It takes the place of the bar of a change, and is as high. */
  isChange: boolean;
  words: BaseWords & CodeFilesWords;
  place: PlaceAttributes;
}): ReactElement {
  const id = useId();
  return (
    <div
      role="listitem"
      className="nd-listing-bar nd"
      translate="yes"
      data-nd-reverted={isChange ? 'change' : ''}
      {...place}
    >
      <UndoIcon />
      <span id={id} className="nd-listing-said nd">
        {words.codeReverted}
      </span>
      <Counts added={reverted.added} removed={reverted.removed} words={words} />
      <Button variant="link" size="small" aria-describedby={id} onClick={() => onUndo(reverted)}>
        {words.undo}
      </Button>
    </div>
  );
}

/**
 * The button of lines that are gone, and the lines while they are open. The button has no height, so it lies on the row that
 * is at its place: the line, or the first old line.
 */
function Gone({
  piece: { spot, lines, from, to, old, open, last, ground },
  words,
  place,
}: {
  piece: Extract<CodePiece, { kind: 'gone' }>;
  words: CodeFilesWords;
  place: PlaceAttributes;
}): ReactElement {
  return (
    <div role="listitem" className="nd-listing-gone nd" data-nd-last={last ? '' : undefined} {...place}>
      {from === 0 ? (
        <span className="nd-listing-spot nd" data-nd-kind={open ? 'removed' : ground}>
          <button
            type="button"
            className="nd-listing-count nd"
            aria-expanded={open}
            aria-label={words.codeGone(lines.length)}
            data-nd-gone={spot}
            data-nd-count={lines.length > 999 ? '−999+' : `−${String(lines.length)}`}
          />
        </span>
      ) : null}
      {open
        ? lines.slice(from, to).map((text, at) => (
            // oxlint-disable-next-line react/no-array-index-key -- an old line has only its place
            <div key={at} className="nd-listing-line nd" data-nd-kind="removed">
              <span className="nd-listing-side nd" data-nd-old={old + from + at} />
              <span className="nd-listing-text nd" data-nd-short={from + at === 0 ? '' : undefined}>
                {textParts(text.slice(0, longestLine))}
              </span>
            </div>
          ))
        : null}
    </div>
  );
}

function FileNote({
  note,
  file: { message },
  isCode,
  words,
  onLoad,
}: {
  note: NoteKind;
  file: CodeFile;
  isCode: boolean;
  words: BaseWords & CodeFilesWords;
  onLoad: (() => void) | undefined;
}): ReactElement {
  // The words of the application can have a different direction than the page.
  const dir = message ? 'auto' : undefined;
  if (note === 'waiting') return <Skeleton lines={8} className="nd-listing-wait nd" />;
  if (note === 'failed')
    return (
      <Note tone="danger" role="alert" className="nd-listing-note nd" dir={dir}>
        {message || words.diffFailed}{' '}
        {onLoad ? (
          <Button variant="link" onClick={onLoad}>
            {words.tryAgain}
          </Button>
        ) : null}
      </Note>
    );
  if (note === 'cut')
    return (
      <Note tone="warning" className="nd-listing-note nd" dir={dir}>
        {message || (isCode ? words.codeCut : words.diffCut)}
      </Note>
    );
  const texts = {
    'cut end': words.diffCutEnd,
    binary: message || words.diffBinary,
    whitespace: message || words.diffWhitespace,
    unchanged: message || words.diffUnchanged,
    empty: words.codeEmpty,
    large: message || words.codeLarge,
  };
  return (
    <p className="nd-listing-empty nd" dir={dir}>
      {texts[note]}
      {note === 'large' && onLoad ? (
        <>
          {' '}
          <Button variant="link" onClick={onLoad}>
            {words.codeShow}
          </Button>
        </>
      ) : null}
    </p>
  );
}
