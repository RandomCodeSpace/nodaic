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
  toGo,
  useJoinedRef,
  useLayoutEffect,
  useScrollStop,
} from '@nodaic/ui/internal';
import {
  memo,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { contentOf, given, type StepContent } from './step-content.ts';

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
  /** One word for what runs, for example "Thinking". */
  state: string;
  /** `attention` waits for the person: its point stands still, and the line has the color of what needs a person. */
  tone?: 'work' | 'attention' | undefined;
  /** What it works on now. */
  text?: string | undefined;
  /** The text is a command or a path. */
  code?: boolean | undefined;
  /** The start. The time then counts. */
  since?: Moment | undefined;
  /** What a press on the line does, for a screen reader, for example "Show the steps". */
  openLabel?: string | undefined;
  progress?: ComposerProgress | undefined;
  /** A second line, for facts that no other part of the page shows now, for example on a phone: "3 agents, 1 failed". */
  counts?: ReactNode;
}

/** What a press on the line opens. */
type LiveOpens =
  | ({
      /**
       * What the press shows above the line, on the same sheet, for example a `StepList`. It starts at its end, and stays
       * there while the end is in view. Closed, it has no elements.
       */
      detail: StepContent;
      onOpen?: undefined;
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
      /** The press shows something at a different place, for example in a panel. */
      onOpen?: (() => void) | undefined;
      /** What the press shows is open now. The arrow and a screen reader say it. */
      open?: boolean | undefined;
      defaultOpen?: undefined;
      onOpenChange?: undefined;
    };

/** What works now. */
export type ComposerLive = LiveBase & LiveOpens;

function focusIfLost(...parts: (RefObject<HTMLElement | null> | undefined)[]): void {
  const { activeElement, body } = document;
  if (activeElement !== null && activeElement !== body) return;
  parts.find((part) => part?.current)?.current?.focus({ preventScroll: true });
}

/**
 * The turn ends while a button of the head has the focus. The person then goes on in the text, and not at the start of the
 * page. On a touch screen the keyboard would open, so there only a person who uses keys gets it. `first` gets the focus if
 * it is still there.
 */
function useFocusBack<Part extends HTMLElement>(
  area: RefObject<HTMLElement | null>,
  first?: RefObject<HTMLElement | null>,
): RefObject<Part | null> {
  const part = useRef<Part>(null);
  useLayoutEffect(() => {
    const own = part.current;
    return () => {
      if (!own?.contains(document.activeElement)) return;
      if (matchMedia('(pointer: coarse)').matches && !focusCameByKey()) return;
      // Now the part is still in the page. A different part can take the focus in the same change.
      queueMicrotask(() => {
        focusIfLost(first, area);
      });
    };
  }, [area, first]);
  return part;
}

/** After a press in the box, for so long, in milliseconds, a new height is from this press. */
const ownPress = 300;

/**
 * The box starts at its end, and stays there while new rows come. A reader who went up keeps the place, and so does a row
 * that a press opens. The order `column-reverse` needs no script, but then an old Safari without scroll anchoring moves the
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
    const follow = (): void => {
      if (performance.now() - pressed < ownPress) atEnd = toGo(view) < exact;
      else if (atEnd) view.scrollTo({ top: view.scrollHeight, behavior: 'instant' });
      last = view.scrollTop;
    };
    const scrolled = (): void => {
      // Only a move up stops it. A new row below the view is no move of the reader.
      if (toGo(view) < exact) atEnd = true;
      else if (view.scrollTop < last) atEnd = false;
      last = view.scrollTop;
    };
    const press = (): void => {
      pressed = performance.now();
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

/** The top edge of the field while something works. It has the one mark in the page that moves. */
export const LiveHead = memo(function LiveHead({
  live,
  area,
}: {
  live: ComposerLive;
  /** The text gets the focus of a part that goes away. */
  area: RefObject<HTMLElement | null>;
}): ReactElement {
  const { state, tone, text, code, since, onOpen, openLabel, progress, counts, detail } = live;
  const id = useId();
  const [own, setOwn] = useState(live.defaultOpen ?? false);
  const button = useRef<HTMLButtonElement>(null);
  const folds = given(detail);
  const shown = folds && (live.open ?? own);
  const open = folds ? shown : live.open;
  const press = folds
    ? (): void => {
        setOwn(!shown);
        live.onOpenChange?.(!shown);
      }
    : onOpen;
  const line = (
    <>
      {tone === 'attention' ? <Dot tone="attention" /> : <Spinner />}
      {/* The spaces are for a screen reader: without them, it reads two parts as one word. */}
      <b className="nd-live-state nd" dir="auto">
        {state}
      </b>{' '}
      {text ? (
        // A text with a direction of its own loses its end, and not its start.
        <span
          className="nd-live-text nd"
          dir={code ? 'ltr' : 'auto'}
          data-code={code ? '' : undefined}
          title={text}
        >
          {text}
        </span>
      ) : null}
      {/* A screen reader would say each change of the name of a button. */}
      {since === undefined ? null : (
        <Duration since={since} short aria-hidden={press ? true : undefined} className="nd-live-time nd" />
      )}
    </>
  );
  return (
    <div className="nd-live nd" data-tone={tone === 'attention' ? tone : undefined}>
      {/* It is before the line, because it stands above it. */}
      {shown ? (
        <Detail
          id={`${id}d`}
          labelledBy={`${id}l`}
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
      <div className="nd-live-row nd">
        {press ? (
          <Press
            id={`${id}l`}
            className="nd-live-line nd"
            area={area}
            button={button}
            onPress={press}
            aria-expanded={open}
            aria-controls={shown ? `${id}d` : undefined}
          >
            {line}
            {openLabel ? <span className="nd-hidden nd"> {openLabel}</span> : null}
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
  labelledBy,
  area,
  button,
  onLeave,
  children,
}: {
  id: string;
  labelledBy: string;
  area: RefObject<HTMLElement | null>;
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
      aria-labelledby={labelledBy}
      className="nd-live-detail nd"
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
  id?: string;
  className: string;
  'aria-label'?: string;
  'aria-expanded'?: boolean | undefined;
  'aria-controls'?: string | undefined;
  area: RefObject<HTMLElement | null>;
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
}: ComposerProgress & { area: RefObject<HTMLElement | null> }): ReactElement {
  const bar = { sorted: true, states, items };
  return onOpen ? (
    <Press className="nd-live-far nd" aria-label={`${label}: ${text}`} area={area} onPress={onOpen}>
      <SegmentMeter {...bar} decorative />
      {text}
    </Press>
  ) : (
    <div className="nd-live-far nd">
      <SegmentMeter {...bar} label={label} />
      {text}
    </div>
  );
}
