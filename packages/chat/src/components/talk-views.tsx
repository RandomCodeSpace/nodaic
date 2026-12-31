'use client';

import {
  CircleQuestionIcon,
  Duration,
  FileIcon,
  ImageIcon,
  MoreIcon,
  ProseImage,
  Dot,
  Spinner,
  type ItemAction,
  type MenuLink,
  type Moment,
} from '@nodaic/ui';
import { RowButtons, rowAttribute, toolsAttribute, useLayoutEffect } from '@nodaic/ui/internal';
import {
  Component,
  memo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { headParts, StepLane, useScale, type StepScale } from './step-lane.tsx';
import { lastLine, watchLine } from './talk-line.ts';
import { useChatWords, type ChatWords } from './words.tsx';
import type {
  AskedEntry,
  Entry,
  EntryFile,
  EntryFix,
  InnerEntry,
  LineEntry,
  OwnEntry,
  StepEntry,
  TurnEntry,
  UserEntry,
} from './talk-entries.ts';
import { isRow, type HistoryState, type Piece, type Tail } from './talk-plan.ts';
import { wordsOf } from './talk-words.ts';
import type { TextBlock, TextFormat } from './text-format.ts';

// Each piece is one element with as few parts as possible. No piece has a listener: the list has one for all of them, and
// `data-act` says what a press does. `data-id` is the entry.

export interface Drawing<Item extends Entry> {
  format: TextFormat;
  /** The form of the words of a person. */
  userFormat: TextFormat;
  /** Draws the entries of the application. */
  own: ((entry: Extract<Item, OwnEntry>) => ReactNode) | undefined;
  detail: ((entry: Item | InnerEntry) => ReactNode) | undefined;
  /** The menu of all entries. Without it, the application has no actions. */
  menu: MenuLink | undefined;
  /** Only on a touch screen, where no pointer brings the toolbar. It is always the same function. */
  touch: Touch | undefined;
  /** Where the files of a message stand. */
  filesAt: 'start' | 'end';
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
    <button type="button" className="nd-talk-fix nd" data-act={fix.value} data-id={id}>
      {fix.label}
    </button>
  ) : null;
}

interface Usable {
  menu: MenuLink | undefined;
}

/** For an entry between steps: how deep it is. */
const innerOf = (depth: number | undefined): object =>
  depth === undefined ? {} : { 'data-inner': '', ...(depth > 0 && { 'data-depth': Math.min(depth, 4) }) };

/** A press that is not for the row around it. */
const ownPress = { 'data-act': '' };
/** A touch screen can also have a mouse, and a line with its own buttons needs no toolbar. */
const ownTools = { [toolsAttribute]: 'none' };

/** The menu for a key and a screen reader. For a pointer, the toolbar has it. A finger sees it with `shown`. */
function More({ id, menu, shown = false }: Usable & { id: string; shown?: boolean }): ReactElement | null {
  const words = useChatWords();
  return menu ? (
    <button
      type="button"
      className="nd-talk-more nd"
      data-shown={shown ? '' : undefined}
      {...(shown && ownTools)}
      aria-label={words.messageActions}
      {...ownPress}
      {...menu.button(id)}
    >
      {shown ? <MoreIcon /> : null}
    </button>
  ) : null;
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
      {all.length > own.length ? <More id={id} menu={menu} shown /> : null}
    </>
  );
}

/** The pictures of a message, then its other files. */
function Files({ id, files }: { id: string; files: readonly EntryFile[] }): ReactElement {
  const pictures = files.filter(({ picture }) => picture !== undefined);
  const others = files.filter(({ picture }) => picture === undefined);
  const alone = pictures.length === 1;
  return (
    <div className="nd-talk-files nd">
      {pictures.length > 0 ? (
        <div className="nd-talk-group nd">
          {pictures.map(({ id: act, name, picture = '', width, height, opens: own }) => (
            <ProseImage
              key={act}
              className={alone ? 'nd-talk-picture nd' : undefined}
              size={alone ? 'medium' : 'small'}
              src={picture}
              alt={name}
              {...(width !== undefined && height !== undefined && { width, height })}
              {...(own && { 'data-act': act, 'data-id': id, onClick: preventOwn })}
            />
          ))}
        </div>
      ) : null}
      {others.length > 0 ? (
        <div className="nd-talk-group nd">
          {others.map(({ id: act, name, detail, tone }) => (
            <button key={act} type="button" className="nd-talk-file nd" data-act={act} data-id={id}>
              {isPicture(name) ? <ImageIcon /> : <FileIcon />}
              <span className="nd-talk-name nd">{name}</span>{' '}
              {detail === undefined ? null : (
                <small className="nd-talk-size nd" data-tone={tone}>
                  {detail}
                </small>
              )}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** The application shows the picture itself. */
const preventOwn = (event: MouseEvent): void => event.preventDefault();

const isPicture = (name: string): boolean => /\.(?:avif|bmp|gif|heic|jpe?g|png|svg|webp)$/i.test(name);

/** A message with more letters shows only its start: a log that somebody pasted has thousands of lines. */
const longMessage = 8000;
const startOfLong = 1500;
const linesOfLong = 20;

/** The start of a long message, up to the end of a line. */
function startOf(text: string): string {
  const start = text.slice(0, startOfLong).split('\n');
  // The last line is not complete. If it is most of the start, the text has long lines.
  if (start.length > 1 && (start.at(-1)?.length ?? 0) < startOfLong / 2) start.pop();
  return start.slice(0, linesOfLong).join('\n');
}

const User = memo(function User({
  entry,
  menu,
  format,
  open,
  filesAt,
}: { entry: UserEntry; format: TextFormat; open: boolean; filesAt: 'start' | 'end' } & Usable): ReactElement {
  const words = useChatWords();
  const { id, files, state, note, fix, shortened } = entry;
  const isLong = entry.text.length > longMessage;
  const { blocks } = wordsOf(format, isLong && !open ? startOf(entry.text) : entry.text).cut;
  const drawn = blocks.map((block, at) => (
    // A block has only its place.
    // oxlint-disable-next-line react/no-array-index-key
    <format.Block key={at} block={block} about={entry} />
  ));
  const hasFiles = files !== undefined && files.length > 0;
  const prose = 'nd-prose nd-flow nd';
  const large = { 'data-compact': '', 'data-size': 'large' };
  const under =
    note ?? (state === 'sending' ? words.sending : state === 'failed' ? words.messageFailed : undefined);
  return (
    <article
      className="nd-talk-user nd"
      data-id={id}
      data-state={state}
      aria-label={words.userMessage}
      {...(menu && { [rowAttribute]: id })}
    >
      <div
        className={hasFiles ? 'nd-talk-card nd' : `nd-talk-card ${prose}`}
        {...(!hasFiles && large)}
        {...menu?.area(id)}
      >
        {hasFiles ? (
          <>
            {filesAt === 'start' ? <Files id={id} files={files} /> : null}
            {drawn.length > 0 ? (
              <div className={prose} {...large}>
                {drawn}
              </div>
            ) : null}
            {filesAt === 'end' ? <Files id={id} files={files} /> : null}
          </>
        ) : (
          drawn
        )}
        {isLong ? (
          <button type="button" className="nd-talk-fix nd" data-act={opens} data-id={id} aria-expanded={open}>
            {open ? words.showLess : words.showAll}
          </button>
        ) : shortened ? (
          <Fix id={id} fix={{ value: showAll, label: words.showAll }} />
        ) : null}
      </div>
      {under === undefined && !fix ? null : (
        <p className="nd-talk-note nd">
          {under} <Fix id={id} fix={fix} />
        </p>
      )}
      <More id={id} menu={menu} />
    </article>
  );
});

/** The press on "Show all" of a message that is shortened. */
export const showAll = 'showAll';
/** The press that opens an entry. The list does it itself. */
export const opens = 'open';
/** The press that closes an entry at the end of its content, and goes back to its line. */
export const closes = 'close';

const stateWords = (words: ChatWords, state: StepEntry['state']): string | undefined =>
  state === 'failed'
    ? words.failed
    : state === 'running'
      ? words.running
      : state === 'waiting'
        ? words.waiting
        : state === 'stopped'
          ? words.stopped
          : undefined;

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

/** The title of a step, which is a button if the step opens. The complete line takes the press too. */
function Title({ open, children }: { open: boolean | undefined; children: ReactNode }): ReactElement {
  return open === undefined ? (
    <span className="nd-talk-title nd">{children}</span>
  ) : (
    <button type="button" className="nd-talk-title nd" aria-expanded={open}>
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
    quiet,
    state,
    result,
    tone,
    took,
    since,
    clock,
    bar,
  } = entry;
  const running = state === 'running';
  const folds = entry.opens === true || entry.steps !== undefined;
  const word = stateWords(words, state);
  // The point says that it runs. With a bar, the color of the bar and of the words does.
  const point = running && !scaled;
  const end = result ?? (running ? undefined : word);
  const form = file ? 'nd-talk-path nd' : 'nd-talk-target nd';
  const content =
    subject === undefined ? null : file ? (
      pathParts(subject)
    ) : code ? (
      <code className="nd-talk-code nd">{subject}</code>
    ) : (
      subject
    );
  const isOwn = subjectOpens === true && subject !== undefined;
  const isBeside = isOwn || file === true;
  return (
    <div
      className="nd-talk-step nd"
      data-id={id}
      data-state={state}
      data-clock={clock ? '' : undefined}
      data-depth={depth > 0 ? Math.min(depth, 4) : undefined}
      data-scaled={scaled ? '' : undefined}
      data-quiet={quiet ? '' : undefined}
      data-short={end === undefined && !point ? '' : undefined}
      data-act={folds ? opens : undefined}
      data-open={folds ? open : undefined}
      aria-current={running ? 'step' : undefined}
      {...(menu && { [rowAttribute]: id, ...menu.area(id) })}
    >
      {clock ? (
        // A server can be in a different time zone.
        <time className="nd-talk-clock nd" suppressHydrationWarning>
          {since === undefined ? null : momentText(since)}
        </time>
      ) : null}
      {icon ?? <i className="nd-talk-point nd" />}
      <Title open={folds ? open : undefined}>
        {scaled ? <span className="nd-talk-did nd">{action}</span> : action}
        {isBeside || content === null ? null : ' '}
        {isBeside ? null : content}
        {/* The name of the button says all that a person who hears only the buttons must know. */}
        {folds && isBeside && subject !== undefined ? <span className="nd-hidden nd"> {subject}</span> : null}
        {folds && word !== undefined ? <span className="nd-hidden nd"> {word}</span> : null}
      </Title>
      {isOwn ? (
        <button type="button" className={form} data-act="subject" data-id={id}>
          {content}
        </button>
      ) : file && subject !== undefined ? (
        <span className={form} aria-hidden={folds ? true : undefined}>
          {content}
        </span>
      ) : null}
      {end === undefined && !point ? null : (
        <span
          className="nd-talk-result nd"
          data-tone={tone}
          data-long={end !== undefined && end.length > 12 ? '' : undefined}
          aria-hidden={folds && result === undefined ? true : undefined}
        >
          {point ? <Dot tone="work" /> : null}
          {end}
        </span>
      )}
      {/* The color of the mark says it to the eye. */}
      {!folds && word !== undefined && word !== end ? <span className="nd-hidden nd"> {word}</span> : null}
      {scaled ? <StepLane at={bar?.at} took={bar?.took} state={state ?? 'done'} tone={bar?.tone} /> : null}
      {running && since !== undefined ? (
        // A screen reader can say each change of a name, so a time that counts is not in it.
        <Duration since={since} short={scaled} aria-hidden="true" />
      ) : took === undefined ? null : (
        <Duration value={took} short={scaled} />
      )}
      {touch ? <Buttons entry={entry} menu={menu} touch={touch} keepsPlace={scaled} /> : null}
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
      data-clock={clock ? '' : undefined}
      data-depth={depth > 0 ? Math.min(depth, 4) : undefined}
    >
      {typeof below === 'string' ? lastLine(below) : null}
    </div>
  );
});

/** The box around some steps. */
export function Steps({
  scale,
  label,
  children,
}: {
  scale: StepScale | undefined;
  label: string;
  children: ReactNode;
}): ReactElement {
  const box: RefObject<HTMLDivElement | null> = useRef(null);
  useScale(box, scale);
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a group of steps is no part of a form
    <div ref={box} className="nd-talk-steps nd" role="group" aria-label={label} data-talk-box="">
      {children}
    </div>
  );
}

/** The words of a turn: its state, its time and more words, with a point between them. */
const turnWords = (words: ChatWords, { state, stateLabel, text }: TurnEntry): string[] =>
  [stateLabel ?? (state === 'running' ? undefined : stateWords(words, state)), text].flatMap((part) =>
    part ? [part] : [],
  );

const Turn = memo(function Turn({
  entry,
  open,
  depth,
  live,
  menu,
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
  const { id, state, tone, took, since, parts, steps } = entry;
  const running = state === 'running';
  const folds = entry.opens === true || (steps !== undefined && steps.length > 0);
  const said = turnWords(words, entry);
  const nothing = said.length === 0 && took === undefined && !running;
  const time = running
    ? // A screen reader can say each change of a name, so a time that counts is not in it.
      since !== undefined && <Duration since={since} short aria-hidden="true" />
    : // After some minutes, nobody needs the seconds.
      took !== undefined && <Duration value={took} short={took >= 600_000} />;
  const line = (
    <>
      {running ? live ? <Spinner /> : <Dot tone="work" /> : null}
      {said.length > 0 || running ? (
        <span
          className="nd-talk-said nd"
          data-tone={tone ?? (running ? 'work' : state === 'failed' ? 'danger' : undefined)}
        >
          {said.join(' · ') || words.running}
        </span>
      ) : null}
      {time && said.length > 0 && !running ? ' · ' : null}
      {time}
      {nothing && folds ? words.steps : null}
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
      {...(menu && { [toolsAttribute]: touch ? 'none' : '', ...menu.area(id) })}
    >
      {folds ? (
        <button type="button" className="nd-talk-open nd" aria-expanded={open}>
          {line}
        </button>
      ) : (
        <span className="nd-talk-open nd">{line}</span>
      )}
      {parts?.map((part) => {
        const content = (
          <>
            {part.text}
            {part.added === undefined ? null : <ins className="nd-talk-added nd">+{part.added}</ins>}
            {part.removed === undefined ? null : <del className="nd-talk-removed nd">−{part.removed}</del>}
          </>
        );
        const own = { className: 'nd-talk-part nd', 'data-tone': part.tone };
        return part.opens ? (
          <button key={part.id} type="button" {...own} data-act={part.id} data-id={id}>
            {content}
          </button>
        ) : (
          <span key={part.id} {...own}>
            {content}
          </span>
        );
      })}
      {touch ? <Buttons entry={entry} menu={menu} touch={touch} quick /> : <More id={id} menu={menu} />}
    </div>
  );
});

/** The words of one line, with the form of the answers. In a button, nothing else can be a link. */
const lineOf = (format: TextFormat, text: string, entry: Entry, inButton: boolean | undefined): ReactNode =>
  (inButton ? format.lineWords?.(text) : format.line?.(text, entry)) ?? text;

interface LineProps {
  open: boolean;
  format: TextFormat;
  menu?: MenuLink | undefined;
}

/** A question that has its answer: a line as a step, and the answer is the strong part of it. */
const Asked = memo(function Asked({
  entry,
  open,
  format,
  menu,
}: { entry: AskedEntry } & LineProps): ReactElement {
  const { id, question, answer, tone, by } = entry;
  const folds = entry.opens === true;
  return (
    <div
      className="nd-talk-step nd"
      data-id={id}
      data-act={folds ? opens : undefined}
      data-open={folds ? open : undefined}
      {...(menu && { [rowAttribute]: id, ...menu.area(id) })}
    >
      <CircleQuestionIcon />
      {by === undefined ? null : <span className="nd-talk-by nd">{by}</span>}
      <Title open={folds ? open : undefined}>{lineOf(format, question, entry, folds)}</Title>
      <b className="nd-talk-result nd" data-strong="" data-tone={tone}>
        {lineOf(format, answer, entry, false)}
      </b>
    </div>
  );
});

/** The place of the time in the words of a line that counts down. */
const timeSign = '{time}';

function lineParts(format: TextFormat, entry: LineEntry, inButton: boolean): ReactNode {
  const { text, until } = entry;
  const at = until === undefined ? -1 : text.indexOf(timeSign);
  if (until === undefined || at < 0) return lineOf(format, text, entry, inButton);
  const [before, after] = [text.slice(0, at), text.slice(at + timeSign.length)];
  // A form gives no space at the ends of a line.
  return (
    <span className="nd-part nd">
      {lineOf(format, before.trimEnd(), entry, inButton)}
      {before.endsWith(' ') ? ' ' : ''}
      <Duration until={until} aria-hidden="true" />
      {after.startsWith(' ') ? ' ' : ''}
      {lineOf(format, after.trimStart(), entry, inButton)}
    </span>
  );
}

/** What a screen reader says when the line comes. The count is not in it. */
export const alertText = ({ text, until }: LineEntry, format: TextFormat): string => {
  const said = until === undefined ? text : text.replace(timeSign, '…');
  return format.lineWords?.(said) ?? said;
};

const Line = memo(function Line({
  entry,
  open,
  depth,
  format,
}: { entry: LineEntry; depth: number | undefined } & LineProps): ReactElement {
  const { id, icon, tone, border, fix } = entry;
  return (
    <p
      className={border ? 'nd-talk-border nd' : 'nd-talk-news nd'}
      data-id={id}
      data-tone={tone}
      {...innerOf(depth)}
      data-marked={depth !== undefined && icon ? '' : undefined}
    >
      {icon}
      {entry.opens ? (
        <button type="button" className="nd-talk-open nd" data-act={opens} data-id={id} aria-expanded={open}>
          {lineParts(format, entry, true)}
        </button>
      ) : (
        <span className="nd-part nd">{lineParts(format, entry, false)}</span>
      )}
      <Fix id={id} fix={fix} />
    </p>
  );
});

function SideLine({ side, state }: { side: string; state: HistoryState }): ReactElement {
  const words = useChatWords();
  return (
    <div className="nd-talk-side nd">
      {state === 'failed' ? (
        <>
          {words.notLoaded}{' '}
          <button type="button" className="nd-talk-fix nd" data-act={side}>
            {words.tryAgain}
          </button>
        </>
      ) : state === 'loading' ? (
        <Spinner label={words.loading} late />
      ) : null}
    </div>
  );
}

/** Keeps a fault of the application in one entry. All other entries stay. */
class Border extends Component<
  { children: ReactNode; words: ChatWords; entry: Entry },
  { entry: Entry | undefined; failed: boolean }
> {
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  /** A new entry with the same id can have what was missing. */
  static getDerivedStateFromProps(
    { entry }: { entry: Entry },
    last: { entry: Entry | undefined },
  ): { entry: Entry; failed: boolean } | null {
    return entry === last.entry ? null : { entry, failed: false };
  }
  override state = { entry: undefined, failed: false };
  override render(): ReactNode {
    const { children, words } = this.props;
    if (!this.state.failed) return children;
    return (
      <p className="nd-talk-fault nd">
        {words.notShown}{' '}
        <button type="button" className="nd-talk-fix nd" onClick={() => this.setState({ failed: false })}>
          {words.tryAgain}
        </button>
      </p>
    );
  }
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
  }: {
    entry: Entry;
    id: string;
    depth: number | undefined;
    draw: () => ReactNode;
    isDetail?: boolean;
  }): ReactElement {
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
      >
        <Border words={words} entry={entry}>
          <Draw draw={draw} />
        </Border>
        {isHigh ? <Less id={id} /> : null}
      </div>
    );
  },
  // A new function in each render of the application is no change. The entry is.
  (one, two) => one.entry === two.entry && one.depth === two.depth,
);

const isOwn = <Item extends Entry>(entry: Item | InnerEntry): entry is Extract<Item, OwnEntry> =>
  entry.kind === 'own';

/** One piece of the plan, as exactly one element. */
export function drawPiece<Item extends Entry>(
  piece: Piece<Item>,
  { format, userFormat, own, detail, menu, touch, filesAt }: Drawing<Item>,
): ReactElement | null {
  if (piece.kind === 'block')
    return (
      <Words key={piece.key} block={piece.block} entry={piece.entry} tail={piece.tail} format={format} />
    );
  if (piece.kind === 'side') return <SideLine key={piece.key} side={piece.side} state={piece.state} />;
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
      <div key={key} className={`nd-lane-head${touch ? ' nd-talk-head' : ''} nd`}>
        {piece.entry.head ? headParts(piece.entry.head) : null}
      </div>
    );
  const { entry } = piece;
  if (piece.kind === 'less')
    return (
      <div key={key} className="nd-talk-less nd">
        <Less id={entry.id} />
      </div>
    );
  const inner = piece.inner || isRow(entry) ? piece.depth : undefined;
  if (piece.kind === 'detail')
    return <Own key={key} entry={entry} id={entry.id} depth={inner} draw={() => detail?.(entry)} isDetail />;
  if (isOwn(entry))
    return <Own key={key} entry={entry} id={entry.id} depth={inner} draw={() => own?.(entry)} />;
  const { open, depth } = piece;
  // The type of an entry of the application does not become narrow by its kind.
  const known: Entry = entry;
  switch (known.kind) {
    case 'user':
      return <User key={key} entry={known} open={open} menu={menu} format={userFormat} filesAt={filesAt} />;
    case 'step':
      return (
        <Step
          key={key}
          entry={known}
          open={open}
          depth={depth}
          scaled={piece.scaled === true}
          menu={menu}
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
          menu={menu}
          touch={touch}
        />
      );
    case 'asked':
      return <Asked key={key} entry={known} open={open} format={format} menu={menu} />;
    case 'line':
      return <Line key={key} entry={known} open={open} depth={inner} format={format} />;
    default:
      return null;
  }
}
