'use client';

import { Duration, Spinner, type MenuLink, type Moment } from '@nodaic/ui';
import { rowAttribute } from '@nodaic/ui/internal';
import { memo, useSyncExternalStore, type ReactElement, type ReactNode } from 'react';
import { MoreIcon } from '../components/icons.tsx';
import { useChatWords, type ChatWords } from '../components/words.tsx';
import type {
  AskedEntry,
  Entry,
  EntryFix,
  LineEntry,
  OwnEntry,
  StepEntry,
  TurnEntry,
  UserEntry,
} from './entries.ts';
import type { HistoryState, Piece, Tail } from './plan.ts';
import type { TextBlock, TextFormat } from './text-format.ts';

// Each piece is one element with as few parts as possible. No piece has a listener: the list has one for all of them, and
// `data-act` says what a press does. `data-id` is the entry.

export interface Drawing<Item extends Entry> {
  format: TextFormat;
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

function Time({ at }: { at: Moment | undefined }): ReactElement | null {
  if (at === undefined) return null;
  // A server can be in a different time zone.
  return (
    <time className="nd-talk-time nd" suppressHydrationWarning>
      {momentText(at)}
    </time>
  );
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

/** The element of an entry with actions: the toolbar comes into it, and a right click or a long press opens the menu. */
const usable = (id: string, menu: MenuLink | undefined): object =>
  menu ? { [rowAttribute]: id, ...menu.area(id) } : {};

/** For a finger and a screen reader: the toolbar comes only with a pointer or a key. */
function More({ id, menu }: Usable & { id: string }): ReactElement | null {
  const words = useChatWords();
  return menu ? (
    <button type="button" className="nd-talk-more nd" aria-label={words.messageActions} {...menu.button(id)}>
      <MoreIcon />
    </button>
  ) : null;
}

const User = memo(function User({ entry, menu }: { entry: UserEntry } & Usable): ReactElement {
  const words = useChatWords();
  const { id, text, time, files, state, note, fix, shortened } = entry;
  const under =
    note ?? (state === 'sending' ? words.sending : state === 'failed' ? words.messageFailed : undefined);
  return (
    <article
      className="nd-talk-user nd"
      data-id={id}
      data-state={state}
      aria-label={words.userMessage}
      {...usable(id, menu)}
    >
      <p className="nd-typed nd">{text}</p>
      <Time at={time} />
      {files && files.length > 0 ? (
        <ul className="nd-talk-files nd">
          {files.map((file) => (
            <li key={file.id} className="nd-talk-file nd">
              <button type="button" className="nd-talk-link nd" data-act={file.id} data-id={id}>
                {file.name}
              </button>
              {file.detail}
            </li>
          ))}
        </ul>
      ) : null}
      {shortened ? <Fix id={id} fix={{ value: showAll, label: words.showAll }} /> : null}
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
  const { id, action, subject, code, file, state, result, tone, took, since } = entry;
  const content = (
    <>
      <span className="nd-talk-action nd">{action}</span>
      {/* A path that is too long loses its start: the text goes from right to left, and the path in it does not. */}
      <span className="nd-talk-subject nd" data-form={file ? 'file' : code ? 'code' : undefined}>
        {file ? <bdi>{subject}</bdi> : subject}
      </span>
      <span className="nd-talk-result nd">{result ?? stateWords(words, state)}</span>
      {since !== undefined && state === 'running' ? (
        <Duration since={since} />
      ) : took === undefined ? null : (
        <Duration value={took} />
      )}
    </>
  );
  const own = {
    className: 'nd-talk-step nd',
    'data-id': id,
    'data-state': state,
    'data-tone': tone,
    'data-depth': depth > 0 ? Math.min(depth, 4) : undefined,
    // A step has a menu, but no toolbar: its result and its time stand where a toolbar would be.
    ...menu?.area(id),
  };
  return entry.opens || entry.steps ? (
    <button {...own} type="button" data-act={opens} aria-expanded={open}>
      {content}
    </button>
  ) : (
    <div {...own}>{content}</div>
  );
});

const Turn = memo(function Turn({
  entry,
  open,
  menu,
}: {
  entry: TurnEntry;
  open: boolean;
} & Usable): ReactElement {
  const { id, text, state, parts, time, steps, note, fix } = entry;
  return (
    <div className="nd-talk-turn nd" data-id={id} data-state={state} {...usable(id, menu)}>
      {steps && steps.length > 0 ? (
        <button type="button" className="nd-talk-open nd" data-act={opens} data-id={id} aria-expanded={open}>
          {text}
        </button>
      ) : (
        <span className="nd-talk-open nd">{text}</span>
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
      <Time at={time} />
      {note === undefined && !fix ? null : (
        <p className="nd-talk-note nd">
          {note} <Fix id={id} fix={fix} />
        </p>
      )}
      <More id={id} menu={menu} />
    </div>
  );
});

const Asked = memo(function Asked({ entry, open }: { entry: AskedEntry; open: boolean }): ReactElement {
  const words = useChatWords();
  const content = (
    <>
      {entry.question} <b className="nd-talk-answer nd">{entry.answer}</b>
    </>
  );
  return entry.opens ? (
    <button
      type="button"
      className="nd-talk-asked nd"
      data-act={opens}
      data-id={entry.id}
      aria-expanded={open}
    >
      {content}
    </button>
  ) : (
    <p className="nd-talk-asked nd" data-id={entry.id} aria-label={words.answerIs(entry.answer)}>
      {content}
    </p>
  );
});

const Line = memo(function Line({ entry, open }: { entry: LineEntry; open: boolean }): ReactElement {
  const { id, text, tone, border, time, fix } = entry;
  return (
    <p className="nd-talk-line nd" data-id={id} data-tone={tone} data-border={border ? '' : undefined}>
      {entry.opens ? (
        <button type="button" className="nd-talk-open nd" data-act={opens} data-id={id} aria-expanded={open}>
          {text}
        </button>
      ) : (
        text
      )}
      <Time at={time} />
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
  { format, own, detail, menu }: Drawing<Item>,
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
      return <User key={key} entry={known} menu={menu} />;
    case 'step':
      return <Step key={key} entry={known} open={open} depth={depth} menu={menu} />;
    case 'turn':
      return <Turn key={key} entry={known} open={open} menu={menu} />;
    case 'asked':
      return <Asked key={key} entry={known} open={open} />;
    case 'line':
      return <Line key={key} entry={known} open={open} />;
    default:
      return null;
  }
}
