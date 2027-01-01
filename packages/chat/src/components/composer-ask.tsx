import {
  announce,
  controlsIn,
  nothingHasFocus,
  sameValue,
  tabStops,
  useLayoutEffect,
} from '@nodaic/ui/internal';
import {
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { focusForm, giveFocus, opensKeyboard, type ComposerLive } from './composer-live.tsx';

/** A question that waits for the person. */
export interface ComposerAsk {
  /**
   * A name for this question that no other question has. With a new one, the answers take no press for half a second,
   * because the person aimed at the question before.
   */
  id: string;
  /**
   * The question, for example a command, some choices or the fields of a form. It scrolls if it is high. With
   * `null`, `live` says the complete question.
   */
  question: ReactNode;
  /**
   * A press on `live` folds the question, for example to read the conversation: only this line stays. A second press shows it
   * again, with all that the person chose and wrote. A new question is open. The press then opens no `detail` of `live`.
   */
  folds?: boolean | undefined;
  /** With `false`, there is no field for a text, for example below a form or a password. The draft stays. */
  field?: boolean | undefined;
  /**
   * `known`: the text of the field belongs to this question, for example a message that the person changes. Without it, a text
   * from before the question needs a second press.
   */
  draft?: 'known' | undefined;
  /** Some quiet words before the buttons, for example "2 of 12 chosen", or what `wider` permits. */
  note?: string | undefined;
  /** The button that says no. Each of the three buttons has the same place in all questions. */
  no?: ReactNode;
  /** The button for a yes that also counts for later. On a phone, it has a line of its own with the `note` in it. */
  wider?: ReactNode;
  /** The button that says yes. With `type="submit"`, it calls `onSend` with the text. */
  yes?: ReactNode;
}

/**
 * For so long, in milliseconds, a new question takes no answer. Chromium and Firefox wait the same time before the buttons
 * of a permission work: it is longer than the second click of a double click, and shorter than the time to read a question.
 */
const settles = 500;

interface AskGuard {
  /**
   * A press that began at this time was not for this question, or its draft was for the one before. The person then sees the
   * sign, and the next press counts. A press that counts takes the sign away.
   */
  refuses: (began: number, draft?: string) => boolean;
  /** The first letter of a draft: it is for the question that is there now. */
  startDraft: () => void;
  /** The person pressed too early, so the field says it. */
  early: boolean;
}

/** Keeps a press for one question away from the next one. */
export function useAskGuard(
  id: string | undefined,
  draftKnown: boolean,
  text: string,
  folded: boolean,
): AskGuard {
  const since = useRef(0);
  const about = useRef(id);
  /** The question that the person answered too early, and the text of that time. The sign is only for these two. */
  const [pressed, setPressed] = useState<{ id: string; text: string }>();
  const early = pressed !== undefined && pressed.id === id && pressed.text === text;
  if (pressed && !early) setPressed(undefined);
  useLayoutEffect(() => {
    since.current = performance.now();
    // The answers come back below the pointer: the second click of a double click is for none of them.
  }, [id, folded]);
  return {
    refuses: (began, draft = '') => {
      if (id === undefined) return false;
      const isEarly =
        began < since.current + settles || (draft !== '' && !draftKnown && about.current !== id);
      if (isEarly) about.current = id;
      setPressed(isEarly ? { id, text } : undefined);
      return isEarly;
    },
    startDraft: () => {
      about.current = id;
    },
    early,
  };
}

/**
 * A screen reader says a new question one time. All parts of a page have one voice, so a line of the conversation that says
 * the same in this moment takes its place. What is there from the start is no news.
 */
export function useSaidQuestion(
  ask: ComposerAsk | undefined,
  live: ComposerLive | undefined,
  area: RefObject<HTMLTextAreaElement | null>,
): void {
  const last = useRef(ask?.id);
  useEffect(() => {
    if (last.current === ask?.id) return;
    last.current = ask?.id;
    const text = area.current;
    if (!ask || !text) return;
    const words = live
      ? [live.state, live.text].filter(Boolean).join(': ')
      : text.form?.querySelector('.nd-composer-over')?.textContent.slice(0, mostSaid);
    if (words) announce(text, words);
  }, [ask, live, area]);
}

const mostSaid = 300;

/** For so long, in milliseconds, a note must stay the same before a screen reader says it. A person who writes has no such pause. */
const noteStays = 1000;

/** A screen reader says a new note of the same question, for example "2 of 6 answered", after what it says now. */
export function useSaidNote(ask: ComposerAsk | undefined, area: RefObject<HTMLTextAreaElement | null>): void {
  const id = ask?.id;
  const note = ask?.note;
  const last = useRef({ id, note });
  useEffect(() => {
    // The words of a new question come first, and its note is no news.
    if (last.current.id !== id) last.current = { id, note };
    if (!note || last.current.note === note) return undefined;
    const timer = setTimeout(() => {
      last.current = { id, note };
      if (area.current) announce(area.current, note);
    }, noteStays);
    return () => clearTimeout(timer);
  }, [id, note, area]);
}

/**
 * The last element with the same content. An application that keeps the draft gives a new one with each letter, and then a
 * large command or a form is not drawn again.
 */
export function useSame(question: ReactNode): ReactNode {
  const [kept, setKept] = useState(question);
  if (kept === question || sameValue(kept, question)) return kept;
  setKept(question);
  return question;
}

/**
 * Enter in a field of a question does not send it, because a person also presses it to go on. Ctrl+Enter or Cmd+Enter presses
 * the yes button, if this button sends.
 */
export function keyInQuestion(event: KeyboardEvent<HTMLElement>): void {
  const { target, key, nativeEvent } = event;
  if (key !== 'Enter' || event.defaultPrevented || nativeEvent.isComposing || event.keyCode === 229) return;
  const strong = event.ctrlKey || event.metaKey;
  const isField =
    target instanceof HTMLInputElement && !target.matches('[type=submit], [type=button], [type=file]');
  if (!strong && !isField) return;
  // A browser sends a form with one field also without a button for it.
  event.preventDefault();
  if (strong && !event.repeat)
    event.currentTarget
      .closest('form')
      ?.querySelector<HTMLElement>('.nd-composer-yes [type=submit]')
      ?.click();
}

/**
 * The focus was in the question before. In the next one, it goes to the first field, or to the text, and never to a button: a
 * person who presses Enter again must not say yes to what nobody read.
 */
function focusQuestion(area: RefObject<HTMLTextAreaElement | null>): void {
  const question = area.current?.form?.querySelector('[data-nd-question]');
  const [first] = question
    ? tabStops(question, (one) => one.matches('input, select, textarea') && !(isText(one) && opensKeyboard()))
    : [];
  giveFocus(area, { current: first ?? null });
}

/** The question takes the place of the text while a person writes: the field gets the focus, so no letter goes into the question. */
export function useLeftText(hidden: boolean, area: RefObject<HTMLTextAreaElement | null>): void {
  useLayoutEffect(() => {
    const text = area.current;
    // It is not in view now, but it keeps the focus until the next picture.
    if (hidden && text?.form && document.activeElement === text) focusForm(text.form);
  }, [hidden, area]);
}

const places = ['.nd-composer-no', '.nd-composer-wider', '.nd-composer-yes'] as const;

/**
 * A part that belongs to the question. If the element with the focus goes away, the button in the same place gets the focus,
 * or the text of the field. In the next question, no button gets it.
 */
export function AskPart({
  area,
  of,
  children,
  ...rest
}: {
  area: RefObject<HTMLTextAreaElement | null>;
  /** The question. */
  of?: string;
  className: string;
  children: ReactNode;
  'data-nd-question'?: '';
} & HTMLAttributes<HTMLElement>): ReactElement {
  const part = useRef<HTMLDivElement>(null);
  /** The part has the focus, and in which place. A menu of the part counts too, and it is at a different place of the page. */
  const held = useRef<{ place: string | undefined }>(null);
  const about = useRef(of);
  useLayoutEffect(() => {
    const isNext = about.current !== of;
    about.current = of;
    if (!held.current) return;
    const { activeElement: active } = document;
    if (isNext && (nothingHasFocus() || (held.current.place && part.current?.contains(active)))) {
      held.current = null;
      focusQuestion(area);
      return;
    }
    // A button that is off now keeps the focus only until the next picture.
    if (!nothingHasFocus() && !(part.current?.contains(active) && active?.matches(':disabled'))) return;
    const { place } = held.current;
    const same = place === undefined ? null : part.current?.querySelector(place);
    giveFocus(area, { current: (same && controlsIn(same)[0]) ?? null });
  });
  useLayoutEffect(
    () => () => {
      if (!held.current) return;
      // A field that was hidden takes no focus when it shows again.
      held.current = null;
      // Now the part is still in the page. A different part can take the focus in the same change.
      queueMicrotask(() => {
        if (nothingHasFocus()) focusQuestion(area);
      });
    },
    [area],
  );
  return (
    <div
      {...rest}
      ref={part}
      onFocus={({ target }) => {
        held.current = { place: places.find((place) => target.closest(place)) };
      }}
      onBlur={({ target }) => {
        // It is still the active element if the person went to a different window.
        if (document.activeElement !== target) held.current = null;
      }}
    >
      {children}
    </div>
  );
}

function stop(event: MouseEvent | KeyboardEvent): void {
  event.preventDefault();
  event.stopPropagation();
}

/** The person writes in it. */
function isText(target: EventTarget): boolean {
  if (target instanceof HTMLInputElement)
    return !target.matches(
      '[type=button], [type=checkbox], [type=color], [type=file], [type=radio], [type=range], [type=reset], [type=submit]',
    );
  return target instanceof HTMLTextAreaElement || (target instanceof HTMLElement && target.isContentEditable);
}

const choices =
  'button, a, input, label, select, summary, [role=option], [role=radio], [role=checkbox], [role=tab]';

/** A press on it in a question chooses, opens or changes something. */
function isChoice(target: Element): boolean {
  const own = target.closest(choices);
  const named = own instanceof HTMLLabelElement ? own.control : own;
  return named !== null && !isText(named);
}

/** Takes the presses on a part that began before the person could read the question. */
function useGuardedPress(
  guard: AskGuard,
  counts: (target: Element) => boolean = () => true,
): HTMLAttributes<HTMLElement> {
  /** When the press began. It counts for the question of that time, also if it ends later. */
  const began = useRef({ pointer: 0, key: 0 });
  const isOurs = (target: EventTarget): boolean => target instanceof Element && counts(target);
  return {
    onPointerDownCapture: (event) => {
      began.current.pointer = event.timeStamp;
    },
    // The guard of the page can take the click of a button that is new below the pointer. The sign comes also then.
    onPointerUpCapture: ({ target }) => {
      if (began.current.pointer && isOurs(target)) guard.refuses(began.current.pointer);
    },
    onKeyDownCapture: (event) => {
      if ((event.key !== 'Enter' && event.key !== ' ') || isText(event.target)) return;
      if (!event.repeat) {
        began.current.key = event.timeStamp;
        if (guard.refuses(event.timeStamp)) stop(event);
      } else if (event.key === 'Enter' || !began.current.key) {
        // A key that is held down presses the button again and again, or it began before the question.
        began.current.key ||= -1;
        stop(event);
        guard.refuses(event.timeStamp);
      }
    },
    onClickCapture: (event) => {
      const { pointer, key } = began.current;
      began.current = { pointer: 0, key: 0 };
      if (!isOurs(event.target)) return;
      // A screen reader presses without a key and without a pointer.
      if (guard.refuses((event.detail > 0 ? pointer : key) || event.timeStamp)) stop(event);
    },
  };
}

/** The question itself. A person who writes when it comes chooses nothing in it with the next key. */
export function Question({
  area,
  guard,
  children,
}: {
  area: RefObject<HTMLTextAreaElement | null>;
  guard: AskGuard;
  children: ReactNode;
}): ReactElement {
  const presses = useGuardedPress(guard, isChoice);
  return (
    <AskPart
      {...presses}
      data-nd-question=""
      className="nd-part nd-flow nd"
      area={area}
      onKeyDown={keyInQuestion}
    >
      {children}
    </AskPart>
  );
}

/** The buttons of a question, at the end of the last line. */
export function Answers({
  id,
  name,
  ask: { note, no, wider, yes },
  guard,
}: {
  id: string;
  /** The id of the word for what waits, for example "Permission". The person heard the complete question before. */
  name: string | undefined;
  ask: ComposerAsk;
  guard: AskGuard;
}): ReactElement {
  const presses = useGuardedPress(guard);
  return (
    <div
      {...presses}
      className="nd-composer-answers nd"
      {...(name && { role: 'group', 'aria-labelledby': name })}
    >
      {note ? (
        <span id={id} className="nd-composer-note nd">
          {note}
        </span>
      ) : null}
      {no ? <span className="nd-composer-no nd">{no}</span> : null}
      {wider ? (
        // The words say what this button permits.
        <span className="nd-composer-wider nd" {...(note && { role: 'group', 'aria-labelledby': id })}>
          {wider}
        </span>
      ) : null}
      {yes ? <span className="nd-composer-yes nd">{yes}</span> : null}
    </div>
  );
}
