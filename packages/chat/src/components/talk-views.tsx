'use client';

import {
  CircleQuestionIcon,
  Duration,
  FileIcon,
  ImageIcon,
  ProseImage,
  Dot,
  Spinner,
  type MenuLink,
  type Moment,
} from '@nodaic/ui';
import { rowAttribute, toolsAttribute } from '@nodaic/ui/internal';
import {
  memo,
  useMemo,
  useSyncExternalStore,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { useChatWords, type ChatWords } from './words.tsx';
import type {
  AskedEntry,
  Entry,
  EntryFile,
  EntryFix,
  LineEntry,
  OwnEntry,
  StepEntry,
  TurnEntry,
  UserEntry,
} from './talk-entries.ts';
import type { HistoryState, Piece, Tail } from './talk-plan.ts';
import type { TextBlock, TextFormat } from './text-format.ts';

// Each piece is one element with as few parts as possible. No piece has a listener: the list has one for all of them, and
// `data-act` says what a press does. `data-id` is the entry.

export interface Drawing<Item extends Entry> {
  format: TextFormat;
  /** The form of the words of a person. */
  userFormat: TextFormat;
  /** Draws the entries of the application. */
  own: ((entry: Extract<Item, OwnEntry>) => ReactNode) | undefined;
  detail: ((entry: Item | StepEntry) => ReactNode) | undefined;
  /** The menu of all entries. Without it, the application has no actions. */
  menu: MenuLink | undefined;
}

const never = (): (() => void) => () => undefined;

const Words = memo(function Words({
  block,
  tail,
  format: { Block },
}: {
  block: TextBlock;
  tail: Tail | undefined;
  format: TextFormat;
}): ReactElement {
  const read = tail?.read ?? (() => block);
  return <Block block={useSyncExternalStore(tail?.watch ?? never, read, read)} />;
});

const formats = new Map<string, Intl.DateTimeFormat>();
function formatOf(day: boolean): Intl.DateTimeFormat {
  const key = day ? 'day' : 'time';
  const format =
    formats.get(key) ??
    new Intl.DateTimeFormat(undefined, {
      ...(day && { day: 'numeric', month: 'short' }),
      hour: '2-digit',
      minute: '2-digit',
    });
  formats.set(key, format);
  return format;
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

/** The menu for a finger, a key and a screen reader. For a pointer, the toolbar has it. */
function More({ id, menu }: Usable & { id: string }): ReactElement | null {
  const words = useChatWords();
  return menu ? (
    <button
      type="button"
      className="nd-talk-more nd"
      aria-label={words.messageActions}
      {...menu.button(id)}
    />
  ) : null;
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
          {others.map(({ id: act, name, detail }) => (
            <button key={act} type="button" className="nd-talk-file nd" data-act={act} data-id={id}>
              {isPicture(name) ? <ImageIcon /> : <FileIcon />}
              <span className="nd-talk-name nd">{name}</span>{' '}
              {detail === undefined ? null : <small className="nd-talk-size nd">{detail}</small>}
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

const User = memo(function User({
  entry,
  menu,
  format,
}: { entry: UserEntry; format: TextFormat } & Usable): ReactElement {
  const words = useChatWords();
  const { id, text, files, state, note, fix, shortened } = entry;
  const blocks = useMemo(() => format.cut(text, false).blocks, [format, text]);
  const drawn = blocks.map((block, at) => (
    // A block has only its place.
    // oxlint-disable-next-line react/no-array-index-key
    <format.Block key={at} block={block} />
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
            <Files id={id} files={files} />
            {drawn.length > 0 ? (
              <div className={prose} {...large}>
                {drawn}
              </div>
            ) : null}
          </>
        ) : (
          drawn
        )}
        {shortened ? <Fix id={id} fix={{ value: showAll, label: words.showAll }} /> : null}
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
function Path({ path }: { path: string }): ReactElement {
  const at = path.lastIndexOf('/') + 1;
  return (
    <span className="nd-talk-path nd">
      <bdi>
        {at > 0 ? <span className="nd-talk-folder nd">{path.slice(0, at)}</span> : null}
        {path.slice(at)}
      </bdi>
    </span>
  );
}

const Step = memo(function Step({
  entry,
  open,
  depth,
  menu,
}: {
  entry: StepEntry;
  open: boolean;
  depth: number;
} & Usable): ReactElement {
  const words = useChatWords();
  const { id, icon, action, subject, code, file, state, result, tone, took, since, clock } = entry;
  const running = state === 'running';
  // The loader says that it runs.
  const end = result ?? (running ? undefined : stateWords(words, state));
  const content = (
    <>
      {clock ? (
        // A server can be in a different time zone.
        <time className="nd-talk-clock nd" suppressHydrationWarning>
          {since === undefined ? null : momentText(since)}
        </time>
      ) : null}
      {icon ?? <i className="nd-talk-point nd" />}
      <span className="nd-talk-title nd">
        {action}
        {subject === undefined || file ? null : ' '}
        {subject === undefined || file ? null : code ? (
          <code className="nd-talk-code nd">{subject}</code>
        ) : (
          subject
        )}
      </span>
      {file && subject !== undefined ? <Path path={subject} /> : null}
      {end === undefined && !running ? null : (
        <span
          className="nd-talk-result nd"
          data-tone={tone}
          data-long={end !== undefined && end.length > 12 ? '' : undefined}
        >
          {running ? <Dot tone="work" label={words.running} /> : null}
          {end}
        </span>
      )}
      {/* The color of the mark says it to the eye. */}
      {result !== undefined && state === 'failed' ? (
        <span className="nd-hidden nd"> {words.failed}</span>
      ) : null}
      {running && since !== undefined ? (
        // A screen reader can say each change of a name, so a time that counts is not in it.
        <Duration since={since} aria-hidden="true" />
      ) : took === undefined ? null : (
        <Duration value={took} />
      )}
    </>
  );
  const own = {
    className: 'nd-talk-step nd',
    'data-id': id,
    'data-state': state,
    'data-clock': clock ? '' : undefined,
    'data-depth': depth > 0 ? Math.min(depth, 4) : undefined,
    'aria-current': running ? 'step' : undefined,
    // A step has a menu, but no toolbar: its result and its time stand where a toolbar would be.
    ...menu?.area(id),
  } as const;
  return entry.opens || entry.steps ? (
    <button {...own} type="button" data-act={opens} aria-expanded={open}>
      {content}
    </button>
  ) : (
    <div {...own}>{content}</div>
  );
});

/** The words of a turn: its state, its time and more words, with a point between them. */
const turnWords = (words: ChatWords, { state, stateLabel, text }: TurnEntry): string[] =>
  [stateLabel ?? (state === 'running' ? undefined : stateWords(words, state)), text].flatMap((part) =>
    part ? [part] : [],
  );

const Turn = memo(function Turn({
  entry,
  open,
  live,
  menu,
}: {
  entry: TurnEntry;
  open: boolean;
  /** This is the turn that works now. Its mark is the only one that moves. */
  live: boolean;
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
    : took !== undefined && <Duration value={took} short />;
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
      data-state={state}
      data-act={folds ? opens : undefined}
      data-open={folds ? open : undefined}
      {...(menu && { [toolsAttribute]: '', ...menu.area(id) })}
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
      <More id={id} menu={menu} />
    </div>
  );
});

/** A question that has its answer: a line as a step, and the answer is the strong part of it. */
const Asked = memo(function Asked({ entry, open }: { entry: AskedEntry; open: boolean }): ReactElement {
  const { id, question, answer } = entry;
  const content = (
    <>
      <CircleQuestionIcon />
      <span className="nd-talk-title nd">{question}</span>
      <b className="nd-talk-result nd" data-strong="">
        {answer}
      </b>
    </>
  );
  return entry.opens ? (
    <button type="button" className="nd-talk-step nd" data-act={opens} data-id={id} aria-expanded={open}>
      {content}
    </button>
  ) : (
    <div className="nd-talk-step nd" data-id={id}>
      {content}
    </div>
  );
});

const Line = memo(function Line({ entry, open }: { entry: LineEntry; open: boolean }): ReactElement {
  const { id, text, icon, tone, border, fix } = entry;
  return (
    <p className={border ? 'nd-talk-border nd' : 'nd-talk-news nd'} data-id={id} data-tone={tone}>
      {icon}
      {entry.opens ? (
        <button type="button" className="nd-talk-open nd" data-act={opens} data-id={id} aria-expanded={open}>
          {text}
        </button>
      ) : (
        <span className="nd-part nd">{text}</span>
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

const Own = memo(
  function Own({
    id,
    draw,
    form,
  }: {
    entry: Entry;
    id: string;
    draw: () => ReactNode;
    form: string;
  }): ReactElement {
    return (
      <div className={`${form} nd`} data-id={id}>
        {draw()}
      </div>
    );
  },
  // A new function in each render of the application is no change. The entry is.
  (one, two) => one.entry === two.entry,
);

const isOwn = <Item extends Entry>(entry: Item | StepEntry): entry is Extract<Item, OwnEntry> =>
  entry.kind === 'own';

/** One piece of the plan, as exactly one element. */
export function drawPiece<Item extends Entry>(
  piece: Piece<Item>,
  { format, userFormat, own, detail, menu }: Drawing<Item>,
): ReactElement | null {
  if (piece.kind === 'block')
    return <Words key={piece.key} block={piece.block} tail={piece.tail} format={format} />;
  if (piece.kind === 'side') return <SideLine key={piece.key} side={piece.side} state={piece.state} />;
  if (piece.kind === 'slot')
    return (
      <div key={piece.key} className="nd-talk-own nd">
        {piece.node}
      </div>
    );
  const { key, entry } = piece;
  if (piece.kind === 'detail')
    return <Own key={key} entry={entry} id={entry.id} draw={() => detail?.(entry)} form="nd-talk-detail" />;
  if (isOwn(entry))
    return <Own key={key} entry={entry} id={entry.id} draw={() => own?.(entry)} form="nd-talk-own" />;
  const { open, depth } = piece;
  // The type of an entry of the application does not become narrow by its kind.
  const known: Entry = entry;
  switch (known.kind) {
    case 'user':
      return <User key={key} entry={known} menu={menu} format={userFormat} />;
    case 'step':
      return <Step key={key} entry={known} open={open} depth={depth} menu={menu} />;
    case 'turn':
      return <Turn key={key} entry={known} open={open} live={piece.live === true} menu={menu} />;
    case 'asked':
      return <Asked key={key} entry={known} open={open} />;
    case 'line':
      return <Line key={key} entry={known} open={open} />;
    default:
      return null;
  }
}
