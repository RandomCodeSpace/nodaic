import {
  ChevronDownIcon,
  ChevronRightIcon,
  Dot,
  Duration,
  SegmentMeter,
  Spinner,
  type MeterState,
  type Moment,
} from '@nodaic/ui';
import {
  exact,
  focusCameByKey,
  nothingHasFocus,
  toGo,
  useJoinedRef,
  useLayoutEffect,
  useScrollStop,
  useWords,
} from '@nodaic/ui/internal';
import {
  memo,
  useCallback,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { contentOf, given, type StepContent } from './step-content.ts';
import { useChatWords } from './words.tsx';

/** How far the work is, as one small bar with its words. */
export interface ComposerProgress {
  /** What the bar counts, for a screen reader, for example "Todos". */
  label: string;
  /** The words beside the bar, for example "3 of 8". */
  text: string;
  /** The states of a `SegmentMeter`, in their order. */
  states: readonly MeterState[];
  /** The state of each item. */
  items: readonly string[];
  /** A press on it, for example to open the list. */
  onOpen?: (() => void) | undefined;
}

interface LiveBase {
  /** One word for what runs or waits, for example "Thinking" or "Question". */
  state: string;
  /**
   * Only `work` has the mark that moves. `attention` waits for the person, and `danger` did not work: their point stands
   * still. `neutral` has no point, for example for something that the person does.
   */
  tone?: 'work' | 'attention' | 'neutral' | 'danger' | undefined;
  /** What it works on now. */
  text?: string | undefined;
  /** The text is a command or a path. */
  code?: boolean | undefined;
  progress?: ComposerProgress | undefined;
  /** A second line, for facts that no other part of the page shows now, for example on a phone: "3 agents, 1 failed". */
  counts?: ReactNode;
}

type LiveTime =
  | {
      /** The start. The time then counts. */
      since?: Moment | undefined;
      time?: undefined;
    }
  | {
      since?: undefined;
      /** A time that stands still, for example "3m". */
      time: string;
    };

/** What a press on the line opens. */
type LiveOpens =
  | ({
      /**
       * What the press shows above the line, on the same sheet, for example a `StepList`. It starts at its end, and stays
       * there while the end is in view. Closed, it has no elements.
       */
      detail: StepContent;
      /** A short name for what opens, for a screen reader: the line says it too. Without it, "Steps". */
      detailLabel?: string | undefined;
      onOpen?: undefined;
      openLabel?: undefined;
    } & (
      | {
          open?: undefined;
          defaultOpen?: boolean | undefined;
          onOpenChange?: ((open: boolean) => void) | undefined;
        }
      | { open: boolean; defaultOpen?: undefined; onOpenChange: (open: boolean) => void }
    ))
  | {
      detail?: undefined;
      detailLabel?: undefined;
      /** The press shows something at a different place, for example in a panel. */
      onOpen?: (() => void) | undefined;
      /** What the press does, for a screen reader, for example "Show the steps". While it is open, nobody hears it. */
      openLabel?: string | undefined;
      /** What the press shows is open now. The arrow and a screen reader say it. */
      open?: boolean | undefined;
      defaultOpen?: undefined;
      onOpenChange?: undefined;
    };

/** What works now, or what waits. */
export type ComposerLive = LiveBase & LiveTime & LiveOpens;

/** The focus in a text would open the keyboard of the screen, and the person did not ask for it. */
export const opensKeyboard = (): boolean => matchMedia('(pointer: coarse)').matches && !focusCameByKey();

/**
 * The element with the focus went away. The person then goes on in the first of these parts, or in the text, and never at the
 * start of the page. On a touch screen the text would open the keyboard, so there only a person who uses keys gets it, and the
 * field itself has the focus for the others.
 */
export function giveFocus(
  area: RefObject<HTMLTextAreaElement | null>,
  first?: RefObject<HTMLElement | null>,
): void {
  const text = area.current;
  for (const next of [first?.current, opensKeyboard() ? null : text]) {
    next?.focus({ preventScroll: true });
    if (next && document.activeElement === next) return;
  }
  if (text?.form) focusForm(text.form);
}

/** The field itself has the focus: no key does something there, and Tab goes to its first part. */
export function focusForm(form: HTMLFormElement): void {
  form.tabIndex = -1;
  form.addEventListener('blur', () => form.removeAttribute('tabindex'), { once: true });
  form.focus({ preventScroll: true });
}

/** A part of the head goes away while it has the focus. `first` gets the focus if it is still there. */
function useFocusBack<Part extends HTMLElement>(
  area: RefObject<HTMLTextAreaElement | null>,
  first?: RefObject<HTMLElement | null>,
): RefObject<Part | null> {
  const part = useRef<Part>(null);
  useLayoutEffect(() => {
    const own = part.current;
    return () => {
      if (!own?.contains(document.activeElement)) return;
      // Now the part is still in the page. A different part can take the focus in the same change.
      queueMicrotask(() => {
        if (nothingHasFocus()) giveFocus(area, first);
      });
    };
  }, [area, first]);
  return part;
}

/** After a press in the box, for so long, in milliseconds, a new height is from this press. */
const ownPress = 300;

/** The space below what a press opened, in pixels. After the last step, this is the end of the box. */
const below = 8;

/** The line of a step from data takes the press for its button. */
const openerOf = (target: Element): Element | null =>
  target.closest('[data-act][data-open]') ?? target.closest('[aria-expanded]');
const isOpen = (opener: Element): boolean => opener.matches('[data-open="true"], [aria-expanded="true"]');

const depthOf = (piece: Element): number => Number(piece.getAttribute('data-depth') ?? 0);

/** The last part of what a press opened: what the button names, or what follows the line of a step from data. */
function lastOpened(view: HTMLElement, opener: Element): Element | null {
  const ids = opener.getAttribute('aria-controls')?.split(' ') ?? [];
  const named = ids.map((id) => document.getElementById(id)).findLast((part) => view.contains(part));
  if (named) return named;
  const line = opener.closest('[data-talk-box] > *');
  if (!line) return null;
  const [id, depth] = [line.getAttribute('data-id'), depthOf(line)];
  let last = line;
  for (let next = line.nextElementSibling; next; next = next.nextElementSibling) {
    if (next.getAttribute('data-id') !== id && depthOf(next) <= depth) break;
    last = next;
  }
  return last;
}

/**
 * Shows what a press opened, by the smallest scroll of the box. The page never moves, and the line with the press stays in
 * view, below the head of a list: if the rest does not fit, it is the first line.
 */
function showOpened(view: HTMLElement, opener: Element): void {
  const seen = view.getBoundingClientRect();
  const end = lastOpened(view, opener)?.getBoundingClientRect().bottom ?? -Infinity;
  const head = Number.parseFloat(getComputedStyle(view).scrollPaddingBlockStart) || 0;
  const room = opener.getBoundingClientRect().top - seen.top - head;
  const step = Math.min(Math.max(end + below - seen.bottom, 0), room);
  if (step !== 0) view.scrollBy({ top: step, behavior: 'instant' });
}

/**
 * The box starts at its end, and stays there while new rows come. A reader who went up keeps the place. What a press opens
 * comes into view. The order `column-reverse` needs no script, but then an old Safari without scroll anchoring moves the
 * text of a reader who went up, and a row at the end goes up when it opens.
 */
function useEnd(box: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const view = box.current;
    const content = view?.firstElementChild;
    if (!view || !content) return undefined;
    let atEnd = true;
    let last = 0;
    let pressed = -ownPress;
    /** What the last press opens. Its content can come later, so it counts until the reader scrolls or presses again. */
    let opener: Element | null = null;
    const follow = (): void => {
      const shows = opener !== null && isOpen(opener);
      if (opener && shows) showOpened(view, opener);
      if (shows || performance.now() - pressed < ownPress) atEnd = toGo(view) < exact;
      else if (atEnd) view.scrollTo({ top: view.scrollHeight, behavior: 'instant' });
      last = view.scrollTop;
    };
    const scrolled = (): void => {
      if (view.scrollTop !== last) opener = null;
      // Only a move up stops it. A new row below the view is no move of the reader.
      if (toGo(view) < exact) atEnd = true;
      else if (view.scrollTop < last) atEnd = false;
      last = view.scrollTop;
    };
    const press = ({ target }: MouseEvent): void => {
      // The event of a scroll before this press can come after it.
      scrolled();
      pressed = performance.now();
      // React did not hear this press, so the element still says how it was.
      const next = target instanceof Element ? openerOf(target) : null;
      opener = next && !isOpen(next) ? next : null;
    };
    follow();
    const sizes = new ResizeObserver(follow);
    sizes.observe(view);
    sizes.observe(content);
    view.addEventListener('scroll', scrolled, { passive: true });
    view.addEventListener('click', press);
    return () => {
      sizes.disconnect();
      view.removeEventListener('scroll', scrolled);
      view.removeEventListener('click', press);
    };
  }, [box]);
}

interface LiveRoom {
  /** What the line took of the content of the field when the work ended, in pixels. */
  width: number;
  /** The message went since then. */
  sent?: boolean;
}

/**
 * The work can end while a person types beside its line. The room of the line then stays, so that the text does not move,
 * until the message goes, or until the field is empty and without the focus.
 */
export function useLiveRoom(
  area: RefObject<HTMLTextAreaElement | null>,
  text: string,
  /** The field has one line, and nothing works or waits. */
  free: boolean,
): {
  /** The width of the room, if there is one now. */
  room: number | undefined;
  /** `LiveHead` calls it with its line, before this line goes away. */
  keepRoom: (row: HTMLElement) => void;
  sentRoom: () => void;
  /** The field lost the focus. */
  checkRoom: () => void;
} {
  const [room, setRoom] = useState<LiveRoom>();
  const keepRoom = useCallback(
    (row: HTMLElement): void => {
      const field = area.current;
      const holds = field && (field.value !== '' || document.activeElement === field);
      // Without `contents`, it is a line of its own, above the text.
      if (!holds || !row.parentElement || getComputedStyle(row.parentElement).display !== 'contents') {
        setRoom(undefined);
        return;
      }
      // Its start is at the edge of the field, before the place where the content starts.
      const before = Number.parseFloat(getComputedStyle(row).marginInlineStart) || 0;
      setRoom({ width: row.getBoundingClientRect().width + before });
    },
    [area],
  );
  const sentRoom = useCallback((): void => setRoom((now) => now && { ...now, sent: true }), []);
  const checkRoom = (): void => {
    if (!room) return;
    const isLeft = room.sent || document.activeElement !== area.current;
    if (!free || (text === '' && isLeft)) setRoom(undefined);
  };
  useLayoutEffect(checkRoom, [area, free, room, text]);
  return { room: free ? room?.width : undefined, keepRoom, sentRoom, checkRoom };
}

/** Holds the place of the line that went away. */
export function LiveRest({ width }: { width: number }): ReactElement {
  return (
    <div
      ref={(element) => element?.style.setProperty('inline-size', `${String(width)}px`)}
      className="nd-live-rest nd"
    />
  );
}

const tones = ['attention', 'neutral', 'danger'] as const;

/** The top edge of the field while something works or waits. It has the one mark in the page that moves. */
export const LiveHead = memo(function LiveHead({
  live,
  name,
  area,
  onEnd,
  whole,
  folded,
  onFold,
}: {
  live: ComposerLive;
  /** The ids of the state and of the text. A question takes its name from them. */
  name: readonly [string, string];
  /** The text gets the focus of a part that goes away. */
  area: RefObject<HTMLTextAreaElement | null>;
  /** The line goes away. Only for a field of one line: it reads a size. */
  onEnd: ((row: HTMLElement) => void) | undefined;
  /** It is the head of a question, so its text breaks into lines and nothing is cut. */
  whole: boolean;
  /** The question below is folded now. */
  folded: boolean;
  /** The press folds the question, and opens it again. */
  onFold: (() => void) | undefined;
}): ReactElement {
  const { state, text, code, since, onOpen, openLabel, progress, counts, detail, detailLabel } = live;
  const tone = tones.find((one) => one === live.tone);
  const words = useChatWords();
  const { durationUnits: units } = useWords();
  /** Each long form of a time that counts. The time has the room of the widest one, so nothing beside it moves. */
  const forms = [units.second, units.minute, units.hour, units.day].map((unit) => `00${unit}`).join('\n');
  const id = useId();
  const [own, setOwn] = useState(live.defaultOpen ?? false);
  const button = useRef<HTMLButtonElement>(null);
  const time = useRef<HTMLTimeElement>(null);
  // A browser leaves a timer out of the name of a button.
  useLayoutEffect(() => time.current?.removeAttribute('role'));
  const row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const head = row.current;
    if (!onEnd) return undefined;
    // Now the line is still in the page.
    return () => {
      if (head) onEnd(head);
    };
  }, [onEnd]);
  /** The time when the button got the focus. A screen reader says each new name of the button that has the focus. */
  const [heard, setHeard] = useState<string>();
  const folds = given(detail) && !onFold;
  const shown = folds && (live.open ?? own);
  const open = onFold ? !folded : folds ? shown : live.open;
  const press = onFold
    ? onFold
    : folds
      ? (): void => {
          setOwn(!shown);
          live.onOpenChange?.(!shown);
        }
      : onOpen;
  const opens = detailLabel ?? words.steps;
  // The name of what opens is also true while it is open. What a press does is not.
  const does = onFold ? words.questionDetails : folds ? opens : open ? undefined : openLabel;
  const line = (
    <>
      {tone === undefined ? <Spinner /> : tone === 'neutral' ? null : <Dot tone={tone} />}
      {/* The spaces are for a screen reader: without them, it reads two parts as one word. */}
      <b id={name[0]} className="nd-live-state nd" dir="auto">
        {state}
      </b>{' '}
      {text ? (
        // A text with a direction of its own loses its end, and not its start.
        <span
          id={name[1]}
          className="nd-live-text nd"
          dir={code ? 'ltr' : 'auto'}
          data-code={code ? '' : undefined}
          title={whole ? undefined : text}
        >
          {text}
        </span>
      ) : null}
      {text ? ' ' : null}
      {live.time ? (
        <span className="nd-live-time nd" dir="auto">
          {live.time}
        </span>
      ) : since === undefined ? null : (
        <span className="nd-live-time nd">
          <Duration ref={time} since={since} short />
          <span className="nd-live-forms nd" aria-hidden="true" data-forms={forms} />
        </span>
      )}
    </>
  );
  return (
    <div
      className="nd-live nd"
      data-tone={tone}
      data-whole={whole ? '' : undefined}
      data-open={shown ? '' : undefined}
    >
      {/* It is before the line, because it stands above it. */}
      {shown ? (
        <Detail
          id={`${id}d`}
          label={opens}
          area={area}
          button={button}
          onLeave={() => {
            button.current?.focus({ preventScroll: true });
            press?.();
          }}
        >
          {contentOf(detail)}
        </Detail>
      ) : null}
      <div ref={row} className="nd-live-row nd">
        {press ? (
          <Press
            className="nd-live-line nd"
            area={area}
            button={button}
            onPress={press}
            aria-label={heard && [state, text, heard, does].filter(Boolean).join(' ')}
            onFocus={() => setHeard(time.current?.textContent ?? undefined)}
            onBlur={() => setHeard(undefined)}
            aria-expanded={open}
            aria-controls={shown ? `${id}d` : undefined}
          >
            {line}
            {does ? <span className="nd-hidden nd"> {does}</span> : null}
            {open ? <ChevronDownIcon /> : <ChevronRightIcon />}
          </Press>
        ) : (
          <div className="nd-live-line nd">{line}</div>
        )}
        {progress ? <Progress {...progress} area={area} /> : null}
      </div>
      {counts ? <div className="nd-live-counts nd">{counts}</div> : null}
    </div>
  );
});

function Detail({
  id,
  label,
  area,
  button,
  onLeave,
  children,
}: {
  id: string;
  label: string;
  area: RefObject<HTMLTextAreaElement | null>;
  /** It gets the focus when only this part goes away. */
  button: RefObject<HTMLElement | null>;
  onLeave: () => void;
  children: ReactNode;
}): ReactElement {
  const box = useFocusBack<HTMLDivElement>(area, button);
  useEnd(box);
  // The keyboard must be able to scroll it.
  useScrollStop(box);
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the key is for all that is in it
    <div
      ref={box}
      id={id}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- it is no part of the form
      role="group"
      aria-label={label}
      className="nd-live-detail nd"
      // It starts at its end, so a list in it does too: `step-stops.ts`.
      data-nd-end=""
      onKeyDown={(event: KeyboardEvent) => {
        // A menu in it, or the letters that a person puts together, take the key first.
        if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing) return;
        event.preventDefault();
        // It must not also close a window around the field.
        event.stopPropagation();
        onLeave();
      }}
    >
      <div className="nd-live-content nd-flow nd">{children}</div>
    </div>
  );
}

function Press({
  area,
  button,
  onPress,
  ...rest
}: {
  className: string;
  'aria-label'?: string | undefined;
  onFocus?: () => void;
  onBlur?: () => void;
  'aria-expanded'?: boolean | undefined;
  'aria-controls'?: string | undefined;
  area: RefObject<HTMLTextAreaElement | null>;
  button?: RefObject<HTMLButtonElement | null>;
  onPress: () => void;
  children: ReactNode;
}): ReactElement {
  const own = useFocusBack<HTMLButtonElement>(area);
  return <button {...rest} ref={useJoinedRef(own, button ?? null)} type="button" onClick={onPress} />;
}

function Progress({
  label,
  text,
  states,
  items,
  onOpen,
  area,
}: ComposerProgress & { area: RefObject<HTMLTextAreaElement | null> }): ReactElement {
  const bar = { sorted: true, states, items };
  // In a page from right to left, "3 of 8" must not become "of 8 3".
  const words = (
    <span className="nd-part nd" dir="auto">
      {text}
    </span>
  );
  return onOpen ? (
    <Press className="nd-live-far nd" aria-label={`${label}: ${text}`} area={area} onPress={onOpen}>
      <SegmentMeter {...bar} decorative />
      {words}
    </Press>
  ) : (
    <div className="nd-live-far nd">
      <SegmentMeter {...bar} label={label} />
      {words}
    </div>
  );
}
