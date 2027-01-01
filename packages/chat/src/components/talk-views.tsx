'use client';

import {
  CircleQuestionIcon,
  DiffCount,
  Duration,
  FileIcon,
  ImageIcon,
  Link,
  MoreIcon,
  ProseImage,
  ShowMore,
  Dot,
  Spinner,
  type ItemAction,
  type MenuLink,
  type Moment,
} from '@nodaic/ui';
import {
  nothingHasFocus,
  RowButtons,
  rowAttribute,
  safeHref,
  toolsAttribute,
  useLargeView,
  useLayoutEffect,
  wayAttribute,
} from '@nodaic/ui/internal';
import {
  Fragment,
  memo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { Border } from './border.tsx';
import { headParts, StepLane, useScale, type StepScale } from './step-lane.tsx';
import { lastLine, watchLine } from './talk-line.ts';
import { useChatWords, type ChatWords } from './words.tsx';
import type {
  AskedEntry,
  Entry,
  EntryFile,
  EntryFix,
  EntrySender,
  IncomingEntry,
  InnerEntry,
  LineEntry,
  OwnEntry,
  StepEntry,
  TurnEntry,
  TurnPart,
  UserEntry,
} from './talk-entries.ts';
import { isRow, type Piece, type SideLine, type Tail } from './talk-plan.ts';
import { wordsOf } from './talk-words.ts';
import {
  andFailed,
  endOf,
  hasLines,
  isLong,
  lengthOf,
  lineParts,
  startOf,
  stateWords,
  turnSaid,
} from './talk-said.ts';
import { focusOn, itemStop } from './talk-stops.ts';
import type { TextBlock, TextFormat } from './text-format.ts';

// Each piece is one element with as few parts as possible. No piece has a listener: the list has one for all of them. `data-id`
// is the entry. `data-act` says what a press does in the list, and `data-do` is an action of the application, which can have
// each name. The spaces between the parts of a line are text, so that "Find" and a copy do not read two parts as one word.

export interface Drawing<Item extends Entry> {
  format: TextFormat;
  /** The form of the words of a person. */
  userFormat: TextFormat;
  /** Draws the entries of the application. */
  own: ((entry: Extract<Item, OwnEntry>) => ReactNode) | undefined;
  detail: ((entry: Item | InnerEntry) => ReactNode) | undefined;
  /** The menu of all entries. Without it, the application has no actions. */
  menu: MenuLink | undefined;
  /** This entry has actions now. Without them, it has no menu and no button for it. */
  hasActions: (entry: Entry) => boolean;
  /** Only on a touch screen, where no pointer brings the toolbar. It is always the same function. */
  touch: Touch | undefined;
  /** Where the files of a message stand. */
  filesAt: 'start' | 'end';
  /** So many lines of a message show before it is open. */
  messageLines?: number | undefined;
  /** A message opens by itself, for example for the focus in it. It is always the same function. */
  onOpen?: ((id: string, open: boolean) => void) | undefined;
}

export interface Touch {
  actionsOf: (entry: StepEntry | TurnEntry) => readonly ItemAction[];
  onAction: (value: string, id: string, target: HTMLElement) => void;
}

const never = (): (() => void) => () => undefined;

const Words = memo(function Words({
  block,
  entry,
  tail,
  format: { Block },
}: {
  block: TextBlock;
  entry: Entry;
  tail: Tail | undefined;
  format: TextFormat;
}): ReactElement {
  const read = tail?.read ?? (() => block);
  return <Block block={useSyncExternalStore(tail?.watch ?? never, read, read)} about={entry} />;
});

const formats = new Map<string, Intl.DateTimeFormat>();
function formatOf(day: boolean): Intl.DateTimeFormat {
  const key = day ? 'day' : 'time';
  const format =
    formats.get(key) ??
    new Intl.DateTimeFormat(undefined, {
      ...(day && { day: 'numeric', month: 'short' }),
      hour: 'numeric',
      minute: '2-digit',
    });
  formats.set(key, format);
  return format;
}

let fullFormat: Intl.DateTimeFormat | undefined;
/** The complete date with the seconds, for a tip. */
export function fullMoment(moment: Moment): string {
  const time = new Date(moment);
  if (Number.isNaN(time.getTime())) return '';
  fullFormat ??= new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'medium' });
  return fullFormat.format(time);
}

/** "10:05", and with the day if it is not today. */
export function momentText(moment: Moment, now = Date.now()): string {
  const time = new Date(moment);
  if (Number.isNaN(time.getTime())) return '';
  return formatOf(time.toDateString() !== new Date(now).toDateString()).format(time);
}

function Fix({ id, fix }: { id: string; fix: EntryFix | undefined }): ReactElement | null {
  return fix ? (
    <button type="button" className="nd-talk-fix nd" data-do={fix.value} data-id={id}>
      {fix.label}
    </button>
  ) : null;
}

interface Usable {
  /** With it, the toolbar can come to the entry, for example with its time. */
  menu: MenuLink | undefined;
  /** It has actions. */
  usable: boolean;
}

/** The attributes of an entry with actions. */
const usedAs = (id: string, menu: MenuLink | undefined, usable: boolean): object =>
  menu ? { [rowAttribute]: id, ...(usable && menu.area(id)) } : {};

/** The steps are a list. A piece in it is not always a step, and outside of a list it is a different element: so no `<li>`. */
const listItem = { role: 'listitem' };
/** For an entry between steps: how deep it is. */
const innerOf = (depth: number | undefined): object =>
  depth === undefined
    ? {}
    : { ...listItem, 'data-inner': '', ...(depth > 0 && { 'data-depth': Math.min(depth, 4) }) };

/** A press that is not for the row around it. */
const ownPress = { 'data-act': '' };
/** A touch screen can also have a mouse, and a line with its own buttons needs no toolbar. */
const ownTools = { [toolsAttribute]: 'none' };
const itemWay = { [wayAttribute]: '' };
const itemStopWay = { ...itemWay, ...itemStop };

/**
 * The menu for a screen reader, and the way of the keyboard to the toolbar. If the entry has a button of its own, that one is
 * the way. A finger sees this button with `shown`.
 */
export function More({
  id,
  name,
  menu,
  usable = true,
  shown = false,
  stop = itemWay,
}: {
  id: string;
  /** What a screen reader calls the menu. */
  name: string;
  menu: MenuLink | undefined;
  usable?: boolean;
  shown?: boolean;
  stop?: object;
}): ReactElement | null {
  return menu && usable ? (
    <button
      type="button"
      className="nd-talk-more nd"
      data-shown={shown ? '' : undefined}
      {...(shown ? ownTools : stop)}
      aria-label={name}
      {...ownPress}
      {...menu.button(id)}
    >
      {shown ? <MoreIcon /> : null}
    </button>
  ) : null;
}

/** The name of the menu of an entry. */
export function menuName(words: ChatWords, entry: Entry, format?: TextFormat): string {
  if (entry.label !== undefined) return words.actionsFor(entry.label);
  const nameOf = (text: string): string => words.actionsFor(format?.lineWords?.(text) ?? text);
  switch (entry.kind) {
    case 'turn':
      return words.turnActions;
    case 'step':
      return words.actionsFor([entry.action, entry.subject].filter(Boolean).join(' '));
    case 'asked':
      return nameOf(entry.question);
    case 'line':
      return nameOf(lineParts(entry).before.trim());
    case 'own':
      return words.entryActions;
    case 'incoming':
      return words.actionsFor(words.messageFrom(entry.sender.name));
    default:
      return words.messageActions;
  }
}

/** What a finger can press in the line of an entry: the most important actions of a turn, and the menu. */
function Buttons({
  entry,
  menu,
  touch,
  quick = false,
  keepsPlace = false,
}: {
  entry: StepEntry | TurnEntry;
  menu: MenuLink | undefined;
  touch: Touch;
  quick?: boolean;
  /** Without actions, the place stays free, so that all bars stand below each other. */
  keepsPlace?: boolean;
}): ReactElement | null {
  const words = useChatWords();
  const { id } = entry;
  const all = touch.actionsOf(entry);
  const own = quick ? all.filter(({ inRow }) => inRow) : [];
  if (all.length === 0) return keepsPlace ? <i className="nd-talk-more nd" data-shown="" /> : null;
  return (
    <>
      {own.length > 0 ? (
        <span className="nd-talk-quick nd" {...ownPress}>
          <RowButtons actions={own} onAction={(value, target) => touch.onAction(value, id, target)} />
        </span>
      ) : null}
      {all.length > own.length ? <More id={id} name={menuName(words, entry)} menu={menu} shown /> : null}
    </>
  );
}

/** The words of an answer that is not the end of its turn: they have buttons of their own, just below their end. */
export function Answer({
  entry,
  menu,
  usable,
  touch,
  children,
}: {
  entry: Entry;
  touch: boolean;
  children: ReactElement;
} & Usable): ReactElement {
  const words = useChatWords();
  if (!menu) return children;
  const { id } = entry;
  // Without its actions, the element stays: a different one would take the selection and the place of the reader.
  return (
    <div
      className="nd-talk-answer nd"
      data-talk-answer=""
      {...(usable && { [rowAttribute]: id, ...(touch && menu.area(id)) })}
    >
      {children}
      <More id={id} name={menuName(words, entry)} menu={menu} usable={usable} />
    </div>
  );
}

/** The pictures of a message. A press shows one large, and the others are before and after it. */
function Pictures({ id, files }: { id: string; files: readonly EntryFile[] }): ReactElement {
  const group = useRef<HTMLDivElement>(null);
  const series = files.filter(({ opens: own }) => !own);
  const { show, view } = useLargeView(
    undefined,
    series.map(({ name, detail, picture = '', fileName = name, facts = detail, original, download }) => ({
      src: picture,
      alt: name,
      fileName,
      facts,
      original,
      download,
    })),
    (index) => group.current?.querySelectorAll<HTMLElement>('button:not([data-do])')[index],
  );
  const alone = files.length === 1;
  return (
    <>
      <div ref={group} className="nd-talk-group nd">
        {files.map((file) => {
          const { id: act, name, picture = '', width, height, opens: own } = file;
          return (
            <ProseImage
              key={act}
              className={alone ? 'nd-talk-picture nd' : undefined}
              size={alone ? 'medium' : 'small'}
              src={picture}
              alt={name}
              {...(width !== undefined && height !== undefined && { width, height })}
              // The application decides what opens.
              {...(own && { 'data-do': act, 'data-id': id, 'aria-haspopup': false })}
              onClick={(event) => {
                // It has no large view of its own: the application shows the picture, or the message does.
                event.preventDefault();
                if (!own) show(series.indexOf(file));
              }}
            />
          );
        })}
      </div>
      {view}
    </>
  );
}

/** The pictures of a message, then its other files. */
function Files({ id, files }: { id: string; files: readonly EntryFile[] }): ReactElement {
  const pictures = files.filter(({ picture }) => picture !== undefined);
  const others = files.filter(({ picture }) => picture === undefined);
  return (
    <div className="nd-talk-files nd">
      {pictures.length > 0 ? <Pictures id={id} files={pictures} /> : null}
      {others.length > 0 ? (
        <div className="nd-talk-group nd">
          {others.map(({ id: act, name, detail, tone, href, opens: canOpen }) => {
            const className = 'nd-talk-file nd';
            const own = { className, 'data-do': act, 'data-id': id };
            const content = (
              <>
                {isPicture(name) ? <ImageIcon /> : <FileIcon />}
                {nameParts(name)}
                {detail ? (
                  <>
                    {' '}
                    <small className="nd-talk-size nd" data-tone={tone}>
                      {detail}
                    </small>
                  </>
                ) : null}
                {'\n'}
              </>
            );
            if (href !== undefined)
              return (
                <a key={act} href={href} {...own}>
                  {content}
                </a>
              );
            return canOpen === false ? (
              <span key={act} className={className}>
                {content}
              </span>
            ) : (
              <button key={act} type="button" {...own}>
                {content}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

const isPicture = (name: string): boolean => /\.(?:avif|bmp|gif|heic|jpe?g|png|svg|webp)$/i.test(name);

/** A name with more letters keeps its end, because the end says what the file is. */
const longName = 28;
const endOfName = 12;

function nameParts(name: string): ReactElement {
  const at = name.length > longName ? name.length - endOfName : name.length;
  return (
    <span className="nd-talk-name nd">
      <span className="nd-talk-start nd">{name.slice(0, at)}</span>
      {name.slice(at)}
    </span>
  );
}

/** The list itself hears the press. */
const nothing = (): void => undefined;

/** Who wrote a message. It stands in the first line of the text, and a long name goes on in the next one. */
function Sender({
  id,
  sender: { name, icon, opens: isButton, href },
}: {
  id: string;
  sender: EntrySender;
}): ReactElement {
  const content = (
    <>
      {icon}
      {name}
    </>
  );
  const press = { 'data-do': 'sender', 'data-id': id };
  const address = safeHref(href);
  return (
    <span className="nd-sender nd">
      {address === undefined ? (
        isButton ? (
          <Link {...press} onClick={nothing}>
            {content}
          </Link>
        ) : (
          content
        )
      ) : (
        <Link {...press} href={address}>
          {content}
        </Link>
      )}{' '}
    </span>
  );
}

/** When a message came. */
function Came({ time, detail }: IncomingEntry): ReactElement {
  return (
    <span className="nd-talk-came nd">
      {time === undefined ? null : (
        // A server can be in a different time zone.
        <time className="nd-part nd" title={fullMoment(time)} suppressHydrationWarning>
          {momentText(time)}
        </time>
      )}
      {time !== undefined && detail ? ' · ' : null}
      {detail}
    </span>
  );
}

const Message = memo(function Message({
  entry,
  menu,
  usable,
  format,
  open,
  filesAt,
  lines,
  onOpen,
}: {
  entry: UserEntry | IncomingEntry;
  format: TextFormat;
  open: boolean;
  filesAt: 'start' | 'end';
  lines: number | undefined;
  onOpen: ((id: string, open: boolean) => void) | undefined;
} & Usable): ReactElement {
  const words = useChatWords();
  const { id, files, state, note, fix, shortened } = entry;
  const other = entry.kind === 'incoming' ? entry : undefined;
  const folds = isLong(entry.text);
  const { blocks } = wordsOf(format, folds && !open ? startOf(entry.text) : entry.text).cut;
  const drawn = blocks.map((block, at) => (
    // A block has only its place.
    // oxlint-disable-next-line react/no-array-index-key
    <Fragment key={at}>
      <format.Block block={block} about={entry} />
      {'\n'}
    </Fragment>
  ));
  const hasFiles = files !== undefined && files.length > 0;
  const prose = 'nd-prose nd-flow nd';
  const large = { 'data-compact': '', 'data-size': 'large' };
  /** The words have a box of their own in the card. */
  const isBoxed = hasFiles || lines !== undefined || other !== undefined;
  const came =
    other && (other.time !== undefined || other.detail !== undefined) ? <Came {...other} /> : undefined;
  const box =
    drawn.length > 0 || other ? (
      <>
        {other ? <Sender id={id} sender={other.sender} /> : null}
        <div className={prose} {...large}>
          {drawn}
        </div>
      </>
    ) : null;
  const text =
    box && lines !== undefined ? (
      <ShowMore
        className="nd-talk-text nd"
        lines={lines}
        label={words.showMore}
        lessLabel={words.showLess}
        hasMore={folds}
        open={open}
        onOpenChange={(next) => onOpen?.(id, next)}
        end={came}
      >
        {box}
      </ShowMore>
    ) : other ? (
      <div className="nd-talk-text nd-more-text nd" data-end="">
        {box}
        {came}
      </div>
    ) : (
      box
    );
  const under =
    note ?? (state === 'sending' ? words.sending : state === 'failed' ? words.messageFailed : undefined);
  return (
    <article
      className="nd-talk-user nd"
      data-id={id}
      data-state={state}
      data-from={other ? 'other' : undefined}
      aria-label={entry.label ?? (other ? words.messageFrom(other.sender.name) : words.userMessage)}
      {...(menu && { [rowAttribute]: id })}
    >
      <div
        className={isBoxed ? 'nd-talk-card nd' : `nd-talk-card ${prose}`}
        {...(!isBoxed && large)}
        {...(usable && menu?.area(id))}
      >
        {isBoxed ? (
          <>
            {hasFiles && filesAt === 'start' ? <Files id={id} files={files} /> : null}
            {text}
            {hasFiles && filesAt === 'end' ? <Files id={id} files={files} /> : null}
          </>
        ) : (
          drawn
        )}
        {folds && lines === undefined ? (
          <button type="button" className="nd-talk-fix nd" data-act={opens} data-id={id} aria-expanded={open}>
            {open ? words.showLess : words.showAll}
          </button>
        ) : null}
        {/*
         * The page does not have the rest yet. In a message that folds, the button comes at the end of the open text. With an
         * exact number of lines, only the page knows if they are open: see `talk.css`.
         */}
        {shortened && (!folds || open) ? (
          <Fix id={id} fix={{ value: showAll, label: words.showAll }} />
        ) : null}
      </div>
      {under === undefined && !fix ? null : (
        <p className="nd-talk-note nd">
          {under} <Fix id={id} fix={fix} />
        </p>
      )}
      <More id={id} name={menuName(words, entry)} menu={menu} usable={usable} />
    </article>
  );
});

/** The press on "Show all" of a message that is shortened. */
export const showAll = 'showAll';
/** The press that opens an entry. The list does it itself. */
export const opens = 'open';
/** A press on a link that is for the browser: the person wants a new tab or a window, or the application has nothing for it. */
export const isForBrowser = (event: MouseEvent, part: HTMLElement | null, has: boolean): boolean =>
  part instanceof HTMLAnchorElement &&
  (!has || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey);
/** The press that closes an entry at the end of its content, and goes back to its line. */
export const closes = 'close';

/** A path that is too long loses its start: the text goes from right to left, and the path in it does not. */
function pathParts(path: string): ReactElement {
  const at = path.lastIndexOf('/') + 1;
  return (
    <bdi>
      {at > 0 ? <span className="nd-talk-folder nd">{path.slice(0, at)}</span> : null}
      {path.slice(at)}
    </bdi>
  );
}

/** The number of changed lines, after the words. */
function Lines({ of: entry, spaced }: { of: StepEntry | TurnPart; spaced: boolean }): ReactElement | null {
  return hasLines(entry) ? (
    <>
      {spaced ? ' ' : null}
      <DiffCount added={entry.added ?? 0} removed={entry.removed ?? 0} />
    </>
  ) : null;
}

/** The title of a step, which is a button if the step opens. The complete line takes the press too. */
function Title({ open, children }: { open: boolean | undefined; children: ReactNode }): ReactElement {
  return open === undefined ? (
    <span className="nd-talk-title nd">{children}</span>
  ) : (
    <button type="button" className="nd-talk-title nd" aria-expanded={open} {...itemStop}>
      {children}
    </button>
  );
}

const Step = memo(function Step({
  entry,
  open,
  depth,
  scaled,
  menu,
  usable,
  touch,
}: {
  entry: StepEntry;
  open: boolean;
  depth: number;
  scaled: boolean;
  touch: Touch | undefined;
} & Usable): ReactElement {
  const words = useChatWords();
  const {
    id,
    icon,
    action,
    subject,
    code,
    file,
    subjectOpens,
    subjectTitle,
    quiet,
    state,
    result,
    tone,
    since,
    clock,
    bar,
  } = entry;
  const running = state === 'running';
  const took = lengthOf(entry.took);
  const folds = entry.opens === true || entry.steps !== undefined;
  const word = stateWords(words, state);
  // The point says that it runs. With a bar, the color of the bar and of the words does.
  const point = running && !scaled;
  const counts = running && since !== undefined;
  const end = endOf(words, entry);
  const isEmpty = end === undefined && !point && entry.failed === undefined && !hasLines(entry);
  const form = file ? 'nd-talk-path nd' : 'nd-talk-target nd';
  const content =
    subject === undefined ? null : file ? (
      pathParts(subject)
    ) : code ? (
      <code className="nd-talk-code nd">{subject}</code>
    ) : (
      subject
    );
  const address = safeHref(entry.subjectHref);
  const isOwn = (subjectOpens === true || address !== undefined) && subject !== undefined;
  const isBeside = isOwn || file === true;
  const own = {
    className: form,
    title: subjectTitle,
    'data-do': 'subject',
    'data-id': id,
    ...(folds ? { tabIndex: -1 } : itemStop),
  };
  return (
    <div
      className="nd-talk-step nd"
      {...listItem}
      data-id={id}
      data-state={state}
      data-clock={clock ? '' : undefined}
      data-depth={depth > 0 ? Math.min(depth, 4) : undefined}
      data-scaled={scaled ? '' : undefined}
      data-quiet={quiet ? '' : undefined}
      data-short={isEmpty ? '' : undefined}
      data-act={folds ? opens : undefined}
      data-open={folds ? open : undefined}
      aria-current={running ? 'step' : undefined}
      {...usedAs(id, menu, usable)}
    >
      {clock ? (
        // A server can be in a different time zone.
        <time
          className="nd-talk-clock nd"
          title={since === undefined ? undefined : fullMoment(since)}
          suppressHydrationWarning
        >
          {since === undefined ? null : momentText(since)}
        </time>
      ) : null}
      {icon ?? <i className="nd-talk-point nd" />}
      <Title open={folds ? open : undefined}>
        <span className="nd-talk-did nd">{action}</span>
        {isBeside || content === null ? null : ' '}
        {isBeside ? null : content}
        {/* The name of the button says all that a person who hears only the buttons must know. */}
        {folds && isBeside && subject !== undefined ? <span className="nd-hidden nd"> {subject}</span> : null}
        {folds && word !== undefined ? <span className="nd-hidden nd"> {word}</span> : null}
      </Title>
      {isBeside && subject !== undefined ? ' ' : null}
      {isOwn && address !== undefined ? (
        <a {...own} href={address}>
          {content}
        </a>
      ) : isOwn ? (
        <button type="button" {...own}>
          {content}
        </button>
      ) : file && subject !== undefined ? (
        <span className={form} title={subjectTitle} aria-hidden={folds ? true : undefined}>
          {content}
        </span>
      ) : null}
      {isEmpty ? null : ' '}
      {isEmpty ? null : (
        <span
          className="nd-talk-result nd"
          data-tone={tone}
          // What failed is never cut away: the title gives way.
          data-long={entry.failed === undefined && (end?.length ?? 0) > 12 ? '' : undefined}
          // The name of the button has the word of the state.
          aria-hidden={
            folds && result === undefined && entry.failed === undefined && !hasLines(entry) ? true : undefined
          }
        >
          {point ? <Dot tone="work" /> : null}
          {end}
          {entry.failed === undefined ? null : (
            <>
              {end === undefined ? null : andFailed}
              <span className="nd-talk-failed nd">{entry.failed}</span>
            </>
          )}
          <Lines of={entry} spaced={end !== undefined || entry.failed !== undefined} />
        </span>
      )}
      {/* The color of the mark says it to the eye. */}
      {!folds && word !== undefined && word !== end ? <span className="nd-hidden nd"> {word}</span> : null}
      {scaled ? (
        <StepLane
          at={bar?.at}
          took={bar?.took}
          state={state ?? 'done'}
          tone={bar?.tone}
          alone={!counts && took === undefined}
        />
      ) : null}
      {counts ? (
        // A screen reader can say each change of a name, so a time that counts is not in it.
        <Duration since={since} short={scaled} aria-hidden="true" />
      ) : took === undefined ? null : (
        <Duration value={took} short={scaled} />
      )}
      {touch ? (
        <Buttons entry={entry} menu={menu} touch={touch} keepsPlace={scaled} />
      ) : folds || isOwn ? null : (
        <More id={id} name={menuName(words, entry)} menu={menu} usable={usable} stop={itemStopWay} />
      )}
    </div>
  );
});

/** The newest line of a step that runs. A new one changes only its text. */
const Below = memo(function Below({ entry, depth }: { entry: StepEntry; depth: number }): ReactElement {
  const line = useRef<HTMLDivElement>(null);
  const { below = '', clock } = entry;
  useLayoutEffect(() => {
    const { current } = line;
    return current && typeof below !== 'string'
      ? watchLine(below, (text) => {
          current.textContent = text;
        })
      : undefined;
  }, [below]);
  return (
    <div
      ref={line}
      className="nd-talk-below nd"
      {...listItem}
      data-clock={clock ? '' : undefined}
      data-depth={depth > 0 ? Math.min(depth, 4) : undefined}
    >
      {typeof below === 'string' ? lastLine(below) : null}
    </div>
  );
});

/** The box around some steps. A screen reader says how many of them there are. */
export function Steps({
  scale,
  label,
  children,
}: {
  scale: StepScale | undefined;
  /** Questions that have their answer need no name. */
  label: string | undefined;
  children: ReactNode;
}): ReactElement {
  const box: RefObject<HTMLDivElement | null> = useRef(null);
  useScale(box, scale);
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an `<ol>` takes only `<li>`, and a piece is also a line of news
    <div ref={box} className="nd-talk-steps nd" role="list" aria-label={label} data-talk-box="">
      {children}
    </div>
  );
}

const Turn = memo(function Turn({
  entry,
  open,
  depth,
  live,
  menu,
  usable,
  touch,
}: {
  entry: TurnEntry;
  open: boolean;
  /** Without it, it stands at the end of an answer, and not between steps. */
  depth: number | undefined;
  /** This is the turn that works now. Its mark is the only one that moves. */
  live: boolean;
  touch: Touch | undefined;
} & Usable): ReactElement {
  const words = useChatWords();
  const { id, state, tone, since, parts, steps } = entry;
  const running = state === 'running';
  const took = lengthOf(entry.took);
  const folds = entry.opens === true || (steps !== undefined && steps.length > 0);
  const said = turnSaid(words, entry);
  /** Between steps, it is a part of their list. */
  const stop = depth === undefined ? undefined : itemStop;
  const time = running
    ? // A screen reader can say each change of a name, so a time that counts is not in it.
      since !== undefined && <Duration since={since} short className="nd-talk-counts nd" aria-hidden="true" />
    : // After some minutes, nobody needs the seconds.
      took !== undefined && <Duration value={took} short={took >= 600_000} />;
  const line = (
    <>
      {running ? live ? <Spinner /> : <Dot tone="work" /> : null}
      {said === '' ? null : (
        <span
          className="nd-talk-said nd"
          data-tone={tone ?? (running ? 'work' : state === 'failed' ? 'danger' : undefined)}
        >
          {said}
        </span>
      )}
      {time && said !== '' ? ' ' : null}
      {time}
      {/* A time alone does not say what the press does. */}
      {entry.label !== undefined || (folds && said === '') ? (
        <span className="nd-hidden nd">, {entry.label ?? words.detailsOfTurn}</span>
      ) : null}
    </>
  );
  return (
    <div
      className="nd-talk-turn nd"
      data-id={id}
      {...innerOf(depth)}
      data-state={state}
      data-act={folds ? opens : undefined}
      data-open={folds ? open : undefined}
      {...(menu && { [toolsAttribute]: touch ? 'none' : '', ...(usable && menu.area(id)) })}
    >
      {folds ? (
        <button
          type="button"
          className="nd-talk-open nd"
          data-room={parts?.[0]?.opens ? undefined : ''}
          aria-expanded={open}
          {...stop}
        >
          {line}
        </button>
      ) : (
        <span className="nd-talk-open nd">{line}</span>
      )}
      {parts?.map((part, at) => {
        const content = (
          <>
            {part.text}
            <Lines of={part} spaced />
          </>
        );
        const own = {
          className: 'nd-talk-part nd',
          'data-tone': part.tone,
          'data-room': part.opens && folds && at === parts.length - 1 ? '' : undefined,
        };
        return (
          <Fragment key={part.id}>
            {at === 0 && time && said !== '' ? null : ' '}
            {part.opens ? (
              <button type="button" {...own} data-do={part.id} data-id={id} {...(stop && { tabIndex: -1 })}>
                {content}
              </button>
            ) : (
              <span {...own}>{content}</span>
            )}
          </Fragment>
        );
      })}
      {touch ? (
        <Buttons entry={entry} menu={menu} touch={touch} quick />
      ) : folds ? null : (
        <More
          id={id}
          name={menuName(words, entry)}
          menu={menu}
          usable={usable}
          stop={stop ? itemStopWay : itemWay}
        />
      )}
    </div>
  );
});

/** The words of one line, with the form of the answers. In a button, a link is only its words. */
const lineOf = (format: TextFormat, text: string, entry: Entry, inButton: boolean): ReactNode =>
  format.line?.(text, entry, inButton) ?? text;

interface LineProps {
  open: boolean;
  format: TextFormat;
}

/** A question that has its answer: a line between the steps, and the answer is the strong part of it. A long one goes on below. */
const Asked = memo(function Asked({
  entry,
  open,
  format,
  menu,
  usable,
}: { entry: AskedEntry } & LineProps & Usable): ReactElement {
  const words = useChatWords();
  const { id, question, answer, tone, by } = entry;
  const folds = entry.opens === true;
  return (
    <div
      className="nd-talk-step nd"
      {...listItem}
      data-asked=""
      data-id={id}
      data-act={folds ? opens : undefined}
      data-open={folds ? open : undefined}
      {...usedAs(id, menu, usable)}
    >
      <CircleQuestionIcon />
      <div className="nd-talk-asked nd">
        {by ? (
          <>
            <span className="nd-talk-by nd" title={by}>
              {by}
            </span>{' '}
          </>
        ) : null}
        <Title open={folds ? open : undefined}>{lineOf(format, question, entry, folds)}</Title>{' '}
        <b className="nd-talk-result nd" data-strong="" data-tone={tone}>
          <span className="nd-hidden nd">{words.answer} </span>
          {answer}
        </b>
      </div>
      {folds ? null : (
        <More id={id} name={menuName(words, entry, format)} menu={menu} usable={usable} stop={itemStopWay} />
      )}
    </div>
  );
});

function lineContent(format: TextFormat, entry: LineEntry, inButton: boolean): ReactNode {
  const { before, after } = lineParts(entry);
  const { until } = entry;
  if (after === undefined || until === undefined) {
    const words = lineOf(format, before, entry, inButton);
    // The button is a row of boxes, and code between the words must not become one of them.
    return inButton && format.line ? <span className="nd-part nd">{words}</span> : words;
  }
  // A form gives no space at the ends of a line.
  return (
    <span className="nd-part nd">
      {lineOf(format, before.trimEnd(), entry, inButton)}
      {before.endsWith(' ') ? ' ' : ''}
      {/* A screen reader can say each change of the name of a button. */}
      <Duration until={until} aria-hidden={inButton ? true : undefined} />
      {after.startsWith(' ') ? ' ' : ''}
      {lineOf(format, after.trimStart(), entry, inButton)}
    </span>
  );
}

/** What a screen reader says when the line comes. The count is not in it. */
export const alertText = (entry: LineEntry, format: TextFormat): string => {
  const { before, after } = lineParts(entry);
  const said = after === undefined ? before : `${before}…${after}`;
  return format.lineWords?.(said) ?? said;
};

const Line = memo(function Line({
  entry,
  open,
  depth,
  format,
  menu,
  usable,
}: { entry: LineEntry; depth: number | undefined } & LineProps & Usable): ReactElement {
  const words = useChatWords();
  const { id, icon, tone, border, fix } = entry;
  return (
    <p
      className={border ? 'nd-talk-border nd' : 'nd-talk-news nd'}
      data-id={id}
      data-tone={tone}
      {...innerOf(depth)}
      data-marked={depth !== undefined && icon ? '' : undefined}
      {...usedAs(id, menu, usable)}
    >
      {icon}
      {entry.opens ? (
        <button
          type="button"
          className="nd-talk-open nd"
          data-act={opens}
          data-id={id}
          aria-expanded={open}
          {...(depth !== undefined && itemStop)}
        >
          {lineContent(format, entry, true)}
        </button>
      ) : (
        <span className="nd-talk-news-text nd">{lineContent(format, entry, false)}</span>
      )}
      <Fix id={id} fix={fix} />
      {entry.opens ? null : (
        <More
          id={id}
          name={menuName(words, entry, format)}
          menu={menu}
          usable={usable}
          stop={depth === undefined ? itemWay : itemStopWay}
        />
      )}
    </p>
  );
});

function Side({ side, state, words: own }: SideLine & { side: string }): ReactElement {
  const words = useChatWords();
  return (
    <div className="nd-talk-side nd" data-side={side}>
      {state === 'loading' ? (
        <Spinner label={words.loading} late />
      ) : (
        <>
          {state === 'failed' ? <>{own ?? words.notLoaded} </> : null}
          {state === 'failed' || own !== undefined ? (
            <button type="button" className="nd-talk-fix nd" data-act={side}>
              {state === 'failed' ? words.tryAgain : own}
            </button>
          ) : null}
        </>
      )}
    </div>
  );
}

function Fault({
  id,
  inList,
  again,
}: {
  /** Without it, the element around it has it. */
  id?: string;
  inList?: boolean;
  again: () => void;
}): ReactElement {
  const words = useChatWords();
  /** The button goes away, and the focus must not go to the start of the page. */
  const press = ({ currentTarget }: MouseEvent): void => {
    const list = currentTarget.closest('.nd-talk-list');
    const own = currentTarget.closest<HTMLElement>('[data-id]')?.dataset['id'] ?? '';
    again();
    if (nothingHasFocus()) focusOn(list?.querySelector(`[data-id="${CSS.escape(own)}"]`) ?? list);
  };
  return (
    <p className="nd-talk-fault nd" data-id={id} {...(inList && listItem)}>
      {words.notShown}{' '}
      <button type="button" className="nd-talk-fix nd" onClick={press}>
        {words.tryAgain}
      </button>
    </p>
  );
}

/** An open content of this height needs a button at its end, in pixels. */
const highDetail = 600;

/** Closes what is open, at the end of a long content. */
function Less({ id }: { id: string }): ReactElement {
  return (
    <button type="button" className="nd-talk-fix nd" data-act={closes} data-id={id}>
      {useChatWords().showLess}
    </button>
  );
}

/** A part that the application draws. `Draw` is a component, so that a fault in `draw` is a fault below the border. */
const Draw = ({ draw }: { draw: () => ReactNode }): ReactNode => draw();

const Own = memo(
  function Own({
    entry,
    id,
    depth,
    draw,
    isDetail = false,
    menu,
    usable = false,
  }: {
    entry: Entry;
    id: string;
    depth: number | undefined;
    draw: () => ReactNode;
    isDetail?: boolean;
  } & Partial<Usable>): ReactElement {
    const words = useChatWords();
    const box = useRef<HTMLDivElement>(null);
    const [isHigh, setHigh] = useState(false);
    useLayoutEffect(() => {
      const { current } = box;
      if (!isDetail || !current) return undefined;
      const observer = new ResizeObserver(() => {
        if (current.offsetHeight > highDetail) setHigh(true);
      });
      observer.observe(current);
      return () => observer.disconnect();
    }, [isDetail]);
    return (
      <div
        ref={box}
        className={isDetail ? 'nd-talk-detail nd' : 'nd-talk-own nd'}
        data-id={id}
        {...innerOf(depth)}
        {...(usable && usedAs(id, menu, true))}
      >
        <Border of={[entry]} renderFault={(again) => <Fault again={again} />}>
          <Draw draw={draw} />
        </Border>
        {isHigh ? <Less id={id} /> : null}
        {usable ? <More id={id} name={menuName(words, entry)} menu={menu} /> : null}
      </div>
    );
  },
  // A new function in each render of the application is no change. The entry is.
  (one, two) => one.entry === two.entry && one.depth === two.depth && one.usable === two.usable,
);

const isOwn = <Item extends Entry>(entry: Item | InnerEntry): entry is Extract<Item, OwnEntry> =>
  entry.kind === 'own';

/** One piece of the plan, as exactly one element. */
export function drawPiece<Item extends Entry>(
  piece: Piece<Item>,
  drawing: Drawing<Item>,
): ReactElement | null {
  const drawn = drawOne(piece, drawing);
  // What the application draws has its border inside of its element.
  if (!drawn || !('entry' in piece) || piece.kind === 'detail' || piece.entry.kind === 'own') return drawn;
  return (
    <Border
      key={piece.key}
      of={[piece]}
      renderFault={(again) => (
        <Fault
          id={piece.entry.id}
          inList={
            piece.kind !== 'block' && (piece.kind !== 'entry' || piece.inner === true || isRow(piece.entry))
          }
          again={again}
        />
      )}
    >
      {drawn}
    </Border>
  );
}

function drawOne<Item extends Entry>(
  piece: Piece<Item>,
  { format, userFormat, own, detail, menu, hasActions, touch, filesAt, messageLines, onOpen }: Drawing<Item>,
): ReactElement | null {
  if (piece.kind === 'block')
    return (
      <Words key={piece.key} block={piece.block} entry={piece.entry} tail={piece.tail} format={format} />
    );
  if (piece.kind === 'side')
    return <Side key={piece.key} side={piece.side} state={piece.state} words={piece.words} />;
  if (piece.kind === 'slot')
    return (
      <div key={piece.key} className="nd-talk-own nd">
        {piece.node}
      </div>
    );
  const { key } = piece;
  if (piece.kind === 'below') return <Below key={key} entry={piece.entry} depth={piece.depth} />;
  if (piece.kind === 'head')
    return (
      <div key={key} {...listItem} className={`nd-lane-head${touch ? ' nd-talk-head' : ''} nd`}>
        {piece.entry.head ? headParts(piece.entry.head) : null}
      </div>
    );
  const { entry } = piece;
  if (piece.kind === 'less')
    return (
      <div key={key} {...listItem} className="nd-talk-less nd">
        <Less id={entry.id} />
      </div>
    );
  const inner = piece.inner || isRow(entry) ? piece.depth : undefined;
  if (piece.kind === 'detail')
    return <Own key={key} entry={entry} id={entry.id} depth={inner} draw={() => detail?.(entry)} isDetail />;
  const used = { menu, usable: menu !== undefined && hasActions(entry) };
  if (isOwn(entry))
    return <Own key={key} entry={entry} id={entry.id} depth={inner} draw={() => own?.(entry)} {...used} />;
  const { open, depth } = piece;
  // The type of an entry of the application does not become narrow by its kind.
  const known: Entry = entry;
  switch (known.kind) {
    case 'user':
    case 'incoming':
      return (
        <Message
          key={key}
          entry={known}
          open={open}
          {...used}
          format={userFormat}
          filesAt={filesAt}
          lines={messageLines}
          onOpen={onOpen}
        />
      );
    case 'step':
      return (
        <Step
          key={key}
          entry={known}
          open={open}
          depth={depth}
          scaled={piece.scaled === true}
          {...used}
          touch={touch}
        />
      );
    case 'turn':
      return (
        <Turn
          key={key}
          entry={known}
          open={open}
          depth={inner}
          live={piece.live === true}
          {...used}
          touch={touch}
        />
      );
    case 'asked':
      return <Asked key={key} entry={known} open={open} format={format} {...used} />;
    case 'line':
      return <Line key={key} entry={known} open={open} depth={inner} format={format} {...used} />;
    default:
      return null;
  }
}
