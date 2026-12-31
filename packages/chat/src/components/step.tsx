'use client';

import { cx, FileName, toneOrNone, useJoinedRef, withRef } from '@nodaic/ui/internal';
import { Dot } from '@nodaic/ui';
import {
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { contentOf, given, textOf, type Filled, type Fold, type StepContent } from './step-content.ts';
import { placeOf, StepContext } from './step-context.ts';
import { headParts, StepLane, useScale, type StepHead, type StepScale } from './step-lane.tsx';
import { useLineStops } from './step-stops.ts';
import { useChatWords, type ChatWords } from './words.tsx';
import type { NativeProps, Tone } from '@nodaic/ui';

export type { StepHead, StepScale } from './step-lane.tsx';

/** `lost` is a step that ended without a result, for example because the connection stopped. */
export type StepState = 'waiting' | 'running' | 'done' | 'failed' | 'lost';

const stateWord = {
  waiting: 'waiting',
  running: 'running',
  done: 'done',
  failed: 'failed',
  lost: 'noResult',
} as const satisfies Record<StepState, keyof ChatWords>;

interface StepBase<Heading extends ReactNode> extends Omit<
  NativeProps<'div'>,
  'title' | 'children' | 'aria-current' | 'aria-expanded'
> {
  /** What the step does, in one line. */
  title: Filled<Heading>;
  state?: StepState;
  /** The word for the state, if it is not the normal one, for example "Answered". */
  stateLabel?: string;
  /** Who or what the step is about, for example a name. It stands before the title, and it is stronger. */
  subject?: ReactNode;
  /** The kind of the step. Without it, a small mark shows the state. */
  icon?: ReactElement;
  /** The name of a file after the title, with or without its folder. */
  file?: string;
  /** The length of the step, for example a `Duration`. */
  time?: ReactNode;
  /** The time of day at the start of the row, for example "09:14" or "10:26 AM". */
  clock?: ReactNode;
  /** A control after the title, for example a link. It is beside the button of the step, and not in it. */
  control?: ReactNode;
  /** Buttons at the end of the row, for example a menu. With a pointer, they show when it is on the row. */
  actions?: ReactNode;
  /** Something below the row that also shows when the step is closed, for example pictures. */
  below?: ReactNode;
  /** A long title goes to more lines. Without it, the title is cut. */
  wrap?: boolean;
}

interface Result {
  /** What came out, for example "3 matches". It is directly after the title. A long result is cut before the title. */
  result?: ReactNode;
  /** The result is a text to read, for example the answer to a question. Then it has the color of the title. */
  strongResult?: boolean;
  /** The meaning of the result, or of the word for the state. */
  tone?: Tone;
}

type Content =
  | {
      /** What shows when the step opens. It has no elements before that. With `undefined` or `false`, nothing opens. */
      detail?: StepContent;
      steps?: never;
    }
  | {
      detail?: never;
      /** The steps of a group. They show below it, with a space at the start. */
      steps: StepContent;
    };

/** The bar of the step in a `StepList` with a `scale`. */
type Bar =
  | {
      /** When it started: the time from the start of the scale, in milliseconds. */
      at: number | undefined;
      /** How long it took, in milliseconds. Without it, a step that runs or waits goes to the end of the scale. */
      took?: number | undefined;
      /** The color of the bar, if it is not the one of the state, for example `success` for a step that changed files. */
      barTone?: Tone | undefined;
    }
  | { at?: undefined; took?: undefined; barTone?: undefined };

export type StepProps<Heading extends ReactNode = ReactNode> = StepBase<Heading> &
  Result &
  Content &
  Bar &
  Fold;

/**
 * One line for one step of an agent. With `detail` or `steps`, a press opens it. In a `StepList`, it is an entry of the
 * list. Alone, it is a line in the answer, for example for a thought or for a question that has its answer.
 */
export const Step = withRef(function Step<Heading extends ReactNode>(
  {
    title,
    subject,
    state: givenState = 'done',
    stateLabel,
    icon,
    file,
    result,
    strongResult = false,
    tone,
    time,
    clock,
    control,
    actions,
    below,
    wrap = false,
    detail,
    steps,
    at,
    took,
    barTone,
    open,
    defaultOpen = false,
    onOpenChange,
    className,
    ...rest
  }: StepProps<Heading>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const words = useChatWords();
  const list = useContext(StepContext);
  const inner = list ?? placeOf(false, false);
  const id = useId();
  const [own, setOwn] = useState(defaultOpen);
  // A state that does not exist, from JavaScript, is a step that is done.
  const state = Object.hasOwn(stateWord, givenState) ? givenState : 'done';
  const folds = given(detail) || given(steps);
  const shown = folds && (open ?? own);
  const word = stateLabel ?? words[stateWord[state]];
  // The word stands in the place of the result. The color is never the only sign.
  const plain = !given(result) && state !== 'done' && state !== 'running';
  const running = state === 'running';
  const resultTone = toneOrNone(tone) ?? (plain && state === 'failed' ? 'danger' : undefined);
  const long = textOf(plain ? word : result).length > 12;
  const scaled = list?.scaled === true;
  /** Why it failed is more important than its name, so there the title gives way first. */
  const fails = scaled && long && resultTone === 'danger' ? '' : undefined;
  const hasClock = list?.clocks === true || clock !== undefined;

  // "Running the tests" says the state already.
  const said = textOf(given(subject) ? subject : title)
    .toLowerCase()
    .startsWith(word.toLowerCase());

  const about = given(subject) ? '' : undefined;
  const name = given(subject) ? (
    <>
      <span className="nd-work-subject nd">{subject}</span> {title}
    </>
  ) : (
    title
  );

  // The spaces are for a screen reader: without them, it reads two parts as one word.
  const start = (
    <>
      {hasClock ? <span className="nd-work-clock nd">{clock}</span> : null}{' '}
      <span className={icon ? 'nd-work-mark nd' : 'nd-work-mark nd-work-stop nd'}>{icon}</span>
      {file === undefined ? (
        // In a page of the other direction, a title loses its end too, and not its start.
        <span className="nd-work-title nd" dir={wrap ? undefined : 'auto'} data-subject={about}>
          {name}
        </span>
      ) : (
        <span className="nd-work-title nd" data-file="" data-subject={about}>
          <span className="nd-work-words nd">{name}</span> <FileName path={file} />
        </span>
      )}{' '}
      {plain || said ? null : <span className="nd-hidden nd">{word}</span>}
    </>
  );
  const end = (
    <>
      {plain || running || given(result) ? (
        <span
          className="nd-work-result nd"
          data-tone={resultTone}
          data-strong={strongResult ? '' : undefined}
          data-long={long ? '' : undefined}
        >
          {running ? <Dot tone="work" /> : null}
          {plain ? word : result}
        </span>
      ) : null}{' '}
      {scaled ? (
        <StepLane at={at} took={took} state={state} tone={barTone} alone={!given(time) && !given(actions)} />
      ) : null}
      {given(time) || given(actions) ? (
        // A time that counts is no part of the name, because a screen reader can say each change of a name.
        <span className="nd-work-time nd" aria-hidden={running || undefined}>
          {time}
        </span>
      ) : null}
    </>
  );
  const press = {
    // The list makes one of its lines a stop of the Tab key.
    tabIndex: list ? -1 : undefined,
    'aria-expanded': shown,
    // Closed, the details and the steps have no element.
    'aria-controls':
      [shown && given(detail) && `${id}c`, shown && given(steps) && `${id}d`].filter(Boolean).join(' ') ||
      undefined,
    onClick: (): void => {
      setOwn(!shown);
      onOpenChange?.(!shown);
    },
  } as const;

  const parts = (
    <>
      {given(control) ? (
        <div
          className="nd-work-line nd"
          data-control=""
          data-fails={fails}
          data-folds={folds ? '' : undefined}
          data-open={shown ? '' : undefined}
        >
          {folds ? (
            <button
              type="button"
              {...press}
              id={`${id}a`}
              aria-labelledby={`${id}a ${id}b`}
              className="nd-work-press nd"
            >
              {start}
            </button>
          ) : (
            <span className="nd-work-press nd">{start}</span>
          )}
          <span className="nd-work-control nd">{control}</span>
          {/* The button has it in its name. */}
          <span id={`${id}b`} className="nd-work-rest nd" aria-hidden={folds || undefined}>
            {end}
          </span>
        </div>
      ) : folds ? (
        <button type="button" {...press} className="nd-work-line nd" data-folds="" data-fails={fails}>
          {start}
          {end}
        </button>
      ) : (
        <div className="nd-work-line nd" data-fails={fails}>
          {start}
          {end}
        </div>
      )}
      {given(actions) ? <span className="nd-work-actions nd-late nd">{actions}</span> : null}
      {given(below) ? <div className="nd-work-below nd-flow nd">{below}</div> : null}
      {shown && given(detail) ? (
        <StepContext.Provider value={null}>
          <div id={`${id}c`} className="nd-work-detail nd-flow nd">
            {contentOf(detail)}
          </div>
        </StepContext.Provider>
      ) : null}
      {shown && given(steps) ? (
        <StepContext.Provider value={inner}>
          {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari says it only with a role */}
          <ul id={`${id}d`} role="list" className="nd-work-inner nd">
            {contentOf(steps)}
          </ul>
        </StepContext.Provider>
      ) : null}
    </>
  );
  const values = {
    'data-state': state,
    'data-clock': hasClock ? (textOf(clock).length > 5 ? 'long' : '') : undefined,
    'data-scaled': scaled ? '' : undefined,
    'data-wrap': wrap ? '' : undefined,
    'data-actions': given(actions) ? '' : undefined,
    'aria-current': running ? 'step' : undefined,
  } as const;
  return list ? (
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- both elements have these attributes
    <li {...(rest as NativeProps<'li'>)} {...values} ref={ref as Ref} className={cx('nd-work', className)}>
      {parts}
    </li>
  ) : (
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the element is one of the two
    <div {...rest} {...values} ref={ref as Ref} className={cx('nd-work nd-work-alone nd-chat', className)}>
      {parts}
    </div>
  );
});

type Ref = ForwardedRef<HTMLElement & HTMLLIElement & HTMLDivElement>;

interface StepListBase extends Omit<NativeProps<'ul'>, 'role'> {
  /** What the steps are, for a screen reader. */
  label?: string;
  /**
   * Keeps a column at the start for the `clock` of each step. It is wide enough for "10:26 AM" when a step has such a
   * text. For a component that writes the time, use `long`.
   */
  clocks?: boolean | 'long';
  /** A thin line joins the marks of steps that follow each other. A `StepPause` breaks it. */
  joined?: boolean;
}

type Scaled =
  | {
      /**
       * Each row gets a bar that shows when its step was at work: give each step `at` and `took`. While the work runs, give a
       * new `length`, for example each second. It draws no row again if the steps are the same elements. A narrow list has
       * no bars.
       */
      scale: StepScale | undefined;
      /** A line above the rows, with the ends of the scale above the bars. */
      head?: StepHead | undefined;
    }
  | { scale?: undefined; head?: undefined };

export type StepListProps = StepListBase & Scaled;

/** The steps of an agent, one line for each. Put `Step`, `EarlierSteps` and `StepPause` in it. */
export const StepList = withRef(function StepList(
  {
    label,
    clocks = false,
    joined = false,
    scale,
    head,
    className,
    onFocus,
    onKeyDown,
    children,
    ...rest
  }: StepListProps,
  ref: ForwardedRef<HTMLUListElement>,
): ReactElement {
  const words = useChatWords();
  const list = useRef<HTMLUListElement>(null);
  useScale(list, scale);
  const stops = useLineStops(list);
  const place = placeOf(Boolean(clocks), scale !== undefined);
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys are for the buttons in it
    <ul
      {...rest}
      ref={useJoinedRef(list, ref)}
      // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari says it only with a role if there are no points
      role="list"
      aria-label={label ?? words.steps}
      className={cx('nd-work-list nd-chat', className)}
      data-clocks={clocks === 'long' ? 'long' : undefined}
      data-joined={joined ? '' : undefined}
      data-scaled={scale ? '' : undefined}
      onFocus={(event) => {
        onFocus?.(event);
        stops.onFocus(event);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        stops.onKeyDown(event);
      }}
    >
      {scale && head ? <li className="nd-lane-head nd">{headParts(head)}</li> : null}
      <StepContext.Provider value={place}>{children}</StepContext.Provider>
    </ul>
  );
});

export interface EarlierStepsProps extends Omit<NativeProps<'li'>, 'children'> {
  /** How many steps are not in the list. */
  count: number;
  /** Add the steps to the list, and take this row away. */
  onShow: () => void;
}

/** The first row of a long list: it says how many steps came before, and a press shows them. */
export const EarlierSteps = withRef(function EarlierSteps(
  { count, onShow, className, ...rest }: EarlierStepsProps,
  ref: ForwardedRef<HTMLLIElement>,
): ReactElement {
  const words = useChatWords();
  const list = useContext(StepContext);
  const button = useRef<HTMLButtonElement>(null);
  useFocusAfter(button);
  return (
    <li {...rest} ref={ref} className={cx('nd-work', className)} data-clock={list?.clocks ? '' : undefined}>
      <button ref={button} type="button" tabIndex={-1} className="nd-work-line nd" onClick={onShow}>
        {list?.clocks ? <span className="nd-work-clock nd" /> : null}
        <span className="nd-work-mark nd" />
        <span className="nd-work-title nd">{words.earlierSteps(count)}</span>{' '}
        <span className="nd-work-all nd">{words.showAll}</span>
      </button>
    </li>
  );
});

/**
 * The button goes away with its press. Then the focus goes to the step that comes in its place, and not to the start of
 * the page.
 */
function useFocusAfter(button: RefObject<HTMLButtonElement | null>): void {
  useLayoutEffect(() => {
    const element = button.current;
    const row = element?.closest('li');
    const list = row?.parentElement;
    return () => {
      if (!element || !row || document.activeElement !== element) return;
      const before = row.previousElementSibling;
      queueMicrotask(() => {
        const next = before ? before.nextElementSibling : list?.firstElementChild;
        if (element.isConnected || !(next instanceof HTMLElement)) return;
        const control = next.querySelector<HTMLElement>('button, a');
        // A step with nothing to press takes the focus itself, but it is no stop for the Tab key.
        if (!control) next.tabIndex = -1;
        (control ?? next).focus();
      });
    };
  }, [button]);
}

/** A row that says that nothing happened for a long time, for example "2h without work". */
export const StepPause = withRef(function StepPause(
  { className, children, ...rest }: NativeProps<'li'>,
  ref: ForwardedRef<HTMLLIElement>,
): ReactElement {
  const list = useContext(StepContext);
  return (
    <li
      {...rest}
      ref={ref}
      className={cx('nd-work-pause', className)}
      data-clock={list?.clocks ? '' : undefined}
    >
      <span className="nd-work-pause-text nd">{children}</span>
    </li>
  );
});
