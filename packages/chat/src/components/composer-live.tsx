import {
  ChevronRightIcon,
  Dot,
  Duration,
  SegmentMeter,
  Spinner,
  type MeterState,
  type Moment,
} from '@nodaic/ui';
import { focusCameByKey } from '@nodaic/ui/internal';
import { memo, useLayoutEffect, useRef, type ReactElement, type ReactNode, type RefObject } from 'react';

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

/** What works now. */
export interface ComposerLive {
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
  /** A press on the line, for example to show the steps. */
  onOpen?: (() => void) | undefined;
  /** What this press does, for a screen reader, for example "Show the steps". */
  openLabel?: string | undefined;
  progress?: ComposerProgress | undefined;
  /** A second line for a narrow field, for example on a phone, where the page has no other place for these facts. */
  counts?: ReactNode;
}

function focusIfLost({ current }: RefObject<HTMLElement | null>): void {
  const { activeElement, body } = document;
  if (activeElement === null || activeElement === body) current?.focus({ preventScroll: true });
}

/**
 * The turn ends while a button of the head has the focus. The person then goes on in the text, and not at the start of the
 * page. On a touch screen the keyboard would open, so there only a person who uses keys gets it.
 */
function useFocusBack<Part extends HTMLElement>(area: RefObject<HTMLElement | null>): RefObject<Part | null> {
  const part = useRef<Part>(null);
  useLayoutEffect(() => {
    const own = part.current;
    return () => {
      if (!own?.contains(document.activeElement)) return;
      if (matchMedia('(pointer: coarse)').matches && !focusCameByKey()) return;
      // Now the part is still in the page. A different part can take the focus in the same change.
      queueMicrotask(() => {
        focusIfLost(area);
      });
    };
  }, [area]);
  return part;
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
  const { state, tone, text, code, since, onOpen, openLabel, progress, counts } = live;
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
        <Duration since={since} short aria-hidden={onOpen ? true : undefined} className="nd-live-time nd" />
      )}
    </>
  );
  return (
    <div className="nd-live nd" data-tone={tone === 'attention' ? tone : undefined}>
      <div className="nd-live-row nd">
        {onOpen ? (
          <Press className="nd-live-line nd" area={area} onPress={onOpen}>
            {line}
            {openLabel ? <span className="nd-hidden nd"> {openLabel}</span> : null}
            <ChevronRightIcon />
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

function Press({
  area,
  onPress,
  ...rest
}: {
  className: string;
  'aria-label'?: string;
  area: RefObject<HTMLElement | null>;
  onPress: () => void;
  children: ReactNode;
}): ReactElement {
  return <button {...rest} ref={useFocusBack<HTMLButtonElement>(area)} type="button" onClick={onPress} />;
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
