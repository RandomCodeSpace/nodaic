'use client';

/* oxlint-disable jsx-a11y/prefer-tag-over-role -- a fieldset is for the fields of a form */
/* oxlint-disable jsx-a11y/no-noninteractive-element-interactions -- the log hears only Ctrl+A and a copy */

import {
  memo,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ForwardedRef,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import { announce } from './announce.ts';
import type { Name } from './closed-types.ts';
import { longestLine, textParts } from './code-lines.ts';
import {
  guessHeight,
  lastEntries,
  logPlanner,
  partsOf,
  textOf,
  wholeLog,
  wholeText,
  type CommandEntry,
  type LogPiece,
  type LogPlan,
} from './command-log-plan.ts';
import { useCommandLogWords, type CommandLogWords } from './command-log-words.ts';
import { CopyButton } from './copy-button.tsx';
import { cx } from './cx.ts';
import { Dot } from './dot.tsx';
import { CheckIcon, CircleCrossIcon } from './icons.tsx';
import { TextInput } from './input.tsx';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useNearView } from './use-near-view.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { withRef } from './with-ref.ts';
import type { BaseWords } from './words.tsx';

export type { CommandEntry, CommandState } from './command-log-plan.ts';

export interface CommandLogControl {
  /** Goes to the end, and follows it again. Use it after a person started a command. */
  toEnd: () => void;
}

export interface CommandLogProps<Label extends string = string> extends Omit<
  NativeProps<'div'>,
  'children' | 'aria-label' | 'role'
> {
  /** The name of the log for a screen reader, for example "The terminal". */
  label: Name<Label>;
  /** The commands in their order. A new command comes at the end. */
  entries: readonly CommandEntry[];
  /** Your buttons below the output of the last command, before "Copy". They show when the command ended. */
  actions?: ReactNode;
  control?: Ref<CommandLogControl> | undefined;
}

/** In your fields, the keys belong to the text. */
const typing = 'input, textarea, [contenteditable]';
const keyOf = ({ key }: LogPiece): string => key;
const isFoot = (key: string): boolean => key.endsWith('\nfoot');
/** An element is a text of many lines, so not many of them stay in the page. */
const steps = { first: 0.25, most: 10 };

type AllWords = BaseWords & CommandLogWords;

const stateOf = ({ state = 'done' }: CommandEntry): NonNullable<CommandEntry['state']> =>
  oneOf(state, ['running', 'done', 'failed', 'stopped'], 'done');
const wordOf = (entry: CommandEntry, words: AllWords): string =>
  ({ running: words.commandRuns, done: words.stepDone, failed: words.stepFailed, stopped: words.logStopped })[
    stateOf(entry)
  ];

/** The first words of a command, for its name. */
function nameOf(command: string): string {
  const line = command.trim().split('\n', 1)[0] ?? '';
  return line.length > 60 ? `${line.slice(0, 59).trimEnd()}…` : line;
}

/**
 * Commands with their output, as in a terminal. The command stays at the top while its output scrolls. It draws only what is
 * near the view, starts at its end, and follows the end until the reader goes up.
 */
export const CommandLog = withRef(function CommandLog<Label extends string>(
  { label, entries, actions, control, className, onKeyDown, onCopy, ...rest }: CommandLogProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  useScrollMark();
  const words = useCommandLogWords();
  const [planner] = useState(logPlanner);
  const [isWhole, setWhole] = useState(false);
  useEffect(() => {
    const later = setTimeout(() => setWhole(true));
    return () => clearTimeout(later);
  }, []);
  const given = useMemo(() => (isWhole ? entries : lastEntries(entries)), [isWhole, entries]);
  const plan = useMemo(() => planner(given), [planner, given]);
  const near = useNearView<LogPiece>({
    items: plan.pieces,
    keyOf,
    guess: (piece, width) => guessHeight(piece, plan, width),
    follow: true,
    steps,
    loose: isFoot,
    elements: (body) => body.querySelectorAll('[data-nd-piece]'),
  });
  const { view, body, range } = near;
  const joined = useJoinedRef(view, ref);
  useImperativeHandle(control, () => ({ toEnd: near.control.toEnd }));
  useLayoutEffect(() => near.control.grew(), [near.control, plan]);

  // A screen reader hears the end of a command. All lines of an output would never end.
  const last = entries.at(-1);
  const told = last && `${last.id}\n${stateOf(last)}`;
  const isEnded = last !== undefined && stateOf(last) !== 'running';
  const problem = last && `${last.id}\n${last.problem ?? ''}`;
  const heard = useRef({ told, problem: isEnded ? problem : undefined });
  useEffect(() => {
    const before = heard.current;
    // While the command runs, its problem waits for the end.
    heard.current = { told, problem: isEnded ? problem : before.problem };
    if (!isEnded || !view.current) return;
    const text = [
      before.told === told
        ? ''
        : words.logEnded(nameOf(last.command), wordOf(last, words), last.result ?? ''),
      before.problem === problem ? '' : last.problem,
    ];
    if (text.some(Boolean)) announce(view.current, text.filter(Boolean).join('. '));
  });

  const parts = useMemo(() => partsOf(plan.pieces, range.first, range.end), [plan, range]);
  return (
    <div
      {...rest}
      ref={joined}
      role="group"
      aria-label={label}
      // The keyboard scrolls it.
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- allow keyboard scrolling
      tabIndex={0}
      className={cx('nd-log', className)}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        const { key, ctrlKey, metaKey, shiftKey, altKey } = event;
        if (
          event.defaultPrevented ||
          key.toLowerCase() !== 'a' ||
          !(ctrlKey || metaKey) ||
          shiftKey ||
          altKey
        )
          return;
        if (!body.current || (event.target instanceof Element && event.target.matches(typing))) return;
        event.preventDefault();
        document.getSelection()?.selectAllChildren(body.current);
      }}
      onCopy={(event) => {
        onCopy?.(event);
        // Only a selection of all has its start in the body itself. The page has only the lines near the view.
        if (event.defaultPrevented || document.getSelection()?.anchorNode !== body.current) return;
        event.clipboardData.setData('text/plain', wholeLog(entries));
        event.preventDefault();
      }}
    >
      <div ref={body} className="nd-log-body nd">
        {parts.map((part) => {
          const own = plan.entries.get(part.id);
          return own ? (
            <Entry
              key={part.id}
              own={own}
              hasHead={part.hasHead}
              hasFoot={part.hasFoot}
              from={part.from}
              to={part.to}
              actions={part.hasFoot ? actions : undefined}
              words={words}
              view={view}
            />
          ) : null;
        })}
      </div>
    </div>
  );
});

interface EntryProps {
  own: NonNullable<ReturnType<LogPlan['entries']['get']>>;
  hasHead: boolean;
  hasFoot: boolean;
  from: number;
  to: number;
  actions: ReactNode;
  words: AllWords;
  view: RefObject<HTMLElement | null>;
}

const sameEntry = (one: EntryProps, two: EntryProps): boolean =>
  one.own.output === two.own.output &&
  one.own.slices === two.own.slices &&
  one.own.entry.command === two.own.entry.command &&
  one.own.entry.state === two.own.entry.state &&
  one.own.entry.result === two.own.entry.result &&
  one.own.entry.note === two.own.entry.note &&
  one.own.entry.problem === two.own.entry.problem &&
  one.hasHead === two.hasHead &&
  one.hasFoot === two.hasFoot &&
  one.from === two.from &&
  one.to === two.to &&
  one.actions === two.actions &&
  one.words === two.words;

/** A command of so many letters has room in one line, also on a phone. */
const oneLine = 20;

/**
 * The command and its result. A long command has all its lines where it starts, and only one line while it stays at the top. The
 * height of a head must not change in a scroll, so this line is a `bar` of its own, which lies behind the `full` head.
 */
function Head({
  entry,
  words,
  form,
}: {
  entry: CommandEntry;
  words: AllWords;
  form: 'full' | 'bar' | 'line' | undefined;
}): ReactElement {
  const state = stateOf(entry);
  return (
    <div
      className="nd-log-head nd"
      dir="ltr"
      data-nd-form={form}
      aria-hidden={form === 'bar' ? true : undefined}
    >
      <code className="nd-log-command nd" translate="no">
        {entry.command}
      </code>
      <span className="nd-log-result nd" data-nd-state={state}>
        {state === 'done' ? <CheckIcon /> : null}
        {(state === 'failed' || state === 'stopped') && !entry.result ? (
          wordOf(entry, words)
        ) : (
          // The words in view can be only a time.
          <span className="nd-hidden nd">{wordOf(entry, words)}</span>
        )}
        {entry.result}
      </span>
    </div>
  );
}

/** One command, with what is in the page of its output. */
const Entry = memo(function Entry({
  own: { entry, output, slices },
  hasHead,
  hasFoot,
  from,
  to,
  actions,
  words,
  view,
}: EntryProps): ReactElement {
  const { command, note, problem } = entry;
  /** The end of the output is in the page, or there is no output. */
  const hasEnd = slices.length === 0 ? hasHead : to > from && to === slices.length;
  const state = stateOf(entry);
  const isLong = command.length > oneLine || command.includes('\n');
  return (
    <div
      role="group"
      aria-label={nameOf(command)}
      className="nd-log-entry nd"
      data-nd-piece={hasHead ? '' : undefined}
      data-nd-over={hasHead ? undefined : ''}
    >
      {hasHead && isLong ? <Head entry={entry} words={words} form="bar" /> : null}
      <Head entry={entry} words={words} form={hasHead ? (isLong ? 'full' : undefined) : 'line'} />
      {note && hasHead ? (
        <p className="nd-log-note nd" dir="ltr">
          {note}
        </p>
      ) : null}
      {to > from ? (
        <div
          className="nd-log-output nd"
          dir="ltr"
          translate="no"
          data-nd-start={from === 0 ? '' : undefined}
          data-nd-end={to === slices.length ? '' : undefined}
        >
          {slices.slice(from, to).map((slice, index) => (
            // oxlint-disable-next-line react/no-array-index-key -- a slice has only its place
            <Lines key={from + index} text={textOf(output, slice)} words={words} />
          ))}
        </div>
      ) : null}
      {problem && hasEnd ? (
        <p className="nd-log-note nd" dir="ltr" data-nd-state="failed">
          <CircleCrossIcon />
          {/* A letter and no margin: the side of the sign comes from the language of the words. */}
          {'\u2002'}
          {problem}
        </p>
      ) : null}
      {hasFoot ? (
        <Foot view={view}>
          {state === 'running' ? (
            <span className="nd-log-runs nd">
              <Dot tone="work" />
              {words.logRuns}
            </span>
          ) : (
            <>
              {actions}
              {slices.length > 0 ? (
                <CopyButton
                  showLabel
                  variant="quiet"
                  tone="neutral"
                  size="small"
                  text={() => wholeText(output)}
                />
              ) : null}
            </>
          )}
        </Foot>
      ) : null}
    </div>
  );
}, sameEntry);

/**
 * While an output grows, only its last slice has a new text. React writes a text again from its start, and the browser then
 * takes the selection of a person away. So React writes it one time, and after that only its end changes.
 */
const Lines = memo(function Lines({ text, words }: { text: string; words: AllWords }): ReactElement {
  const element = useRef<HTMLPreElement>(null);
  const next = text.length > longestLine ? shorten(text, words) : text;
  const [first] = useState(next);
  const written = useRef(first);
  useLayoutEffect(() => {
    if (element.current) changeEnd(element.current, written.current, next);
    written.current = next;
  }, [next]);
  return (
    <pre ref={element} className="nd-log-lines nd" data-nd-piece="">
      {textParts(first)}
    </pre>
  );
});

/** Changes only what comes after the start that both texts have. */
function changeEnd(element: Element, last: string, next: string): void {
  if (last === next) return;
  let same = last.length;
  if (!next.startsWith(last)) {
    for (same = 0; last[same] === next[same];) same += 1;
    let left = same;
    for (const node of element.childNodes) {
      const { length } = node.nodeValue ?? '';
      if (left < length) {
        const old = document.createRange();
        old.setStart(node, left);
        old.setEnd(element, element.childNodes.length);
        old.deleteContents();
        break;
      }
      left -= length;
    }
  }
  const more = next.slice(same);
  const end = element.lastChild;
  if (end instanceof Text && end.length + more.length <= 5000) end.appendData(more);
  else element.append(...[textParts(more)].flat());
}

/** A line of a million letters would stop the page. A copy still has all of them. */
const shorten = (text: string, words: AllWords): string =>
  text
    .split('\n')
    .map((line) =>
      line.length > longestLine
        ? `${line.slice(0, longestLine)}… ${words.logMoreLetters(line.length - longestLine)}`
        : line,
    )
    .join('\n');

function Foot({
  view,
  children,
}: {
  view: RefObject<HTMLElement | null>;
  children: ReactNode;
}): ReactElement {
  const element = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const own = element.current;
    return () => {
      // A new command takes the buttons away. The focus must not go to the page.
      // oxlint-disable-next-line react/exhaustive-deps -- at the start, the log has no element yet
      if (own?.contains(document.activeElement)) view.current?.focus({ preventScroll: true });
    };
  }, [view]);
  return (
    <div ref={element} className="nd-log-foot nd" data-nd-piece="">
      {children}
    </div>
  );
}

export interface CommandPromptProps<Label extends string = string> extends Omit<
  NativeProps<'input'>,
  'type' | 'value' | 'defaultValue' | 'aria-label'
> {
  /** The name of the field, for example "Command". */
  label: Name<Label>;
  value: string;
  onValueChange: (value: string) => void;
  /** The person pressed Enter. It is not called for an empty line. Then set an empty `value`. */
  onRun: (command: string) => void;
}

/** React writes the attributes of an `input` again each time. A log beside it can draw many times in a second. */
const Field = memo(TextInput);

/** The line where a person types a command, for example in a `PaneFoot` below a `CommandLog`. */
export const CommandPrompt = withRef(function CommandPrompt<Label extends string>(
  { label, value, onValueChange, onRun, className, onKeyDown, ...rest }: CommandPromptProps<Label>,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  const latest = useRef({ value, onValueChange, onRun, onKeyDown });
  useLayoutEffect(() => {
    latest.current = { value, onValueChange, onRun, onKeyDown };
  });
  const [change] = useState(() => (event: ChangeEvent<HTMLInputElement>): void => {
    latest.current.onValueChange(event.target.value);
  });
  const [press] = useState(() => (event: KeyboardEvent<HTMLInputElement>): void => {
    const now = latest.current;
    now.onKeyDown?.(event);
    if (event.key !== 'Enter' || event.defaultPrevented || event.nativeEvent.isComposing) return;
    // A form around it must not send.
    event.preventDefault();
    if (now.value.trim() !== '') now.onRun(now.value);
  });
  return (
    <span className={cx('nd-log-prompt', className)} dir="ltr">
      <Field
        autoComplete="off"
        enterKeyHint="go"
        {...rest}
        ref={ref}
        code
        aria-label={label}
        className="nd-log-field nd"
        value={value}
        onChange={change}
        onKeyDown={press}
      />
    </span>
  );
});
