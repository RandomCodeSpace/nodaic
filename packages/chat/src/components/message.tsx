'use client';

import { cx, useJoinedRef, withRef } from '@nodaic/ui/internal';
import { Button, ShowMore, Spinner } from '@nodaic/ui';
import {
  useContext,
  useEffect,
  useId,
  useRef,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { ConversationContext } from './conversation-context.ts';
import { listenToHolds } from './message-hold.ts';
import { useChatWords } from './words.tsx';
import type { NativeProps } from '@nodaic/ui';

export type MessageState = 'sending' | 'waiting' | 'growing' | 'stopped' | 'failed';

interface MessageBase extends NativeProps<'article'> {
  /**
   * Who wrote it. A message of the user is at the end of the line. `other` is for one that comes in from somebody else, for example
   * from a different agent: give the `author`. It stands at the end of the line too, in a quiet grey.
   */
  from: 'user' | 'assistant' | 'system' | 'other';
  /** With `other`, it stands in the first line of the text, for example a `Link` with an icon. */
  author?: ReactNode;
  avatar?: ReactNode;
  /** The time, as the application writes it, for example a `time` element. With `other`, it stands at the end of the text. */
  time?: ReactNode;
  /**
   * Leave it out for a complete message. `growing` is for a text that still arrives, and `sending` for a message of the
   * user that the server does not have yet. It keeps its height when it is there.
   */
  state?: MessageState;
  /** The text of the state. Each state has an English text. */
  stateLabel?: ReactNode;
  /** With it, a failed message has a button that tries again. */
  onRetry?: () => void;
  /** Files of the message, for example `FileCard`. */
  attachments?: ReactNode;
  /**
   * `large` is for texts that people read for a long time. Without it, the message has the size of its `Conversation`. For
   * a `Prose` in the message, set the same `size` there.
   */
  size?: 'medium' | 'large';
  /** Cuts a high message, and a button shows the rest. */
  cut?: boolean;
  /** Shows exactly so many lines of the text, and a button shows the rest. It is in place of `cut`. */
  lines?: number | undefined;
}

type Actions =
  | {
      /** Buttons for the message, for example `MessageActions`. */
      actions: ReactNode;
      /**
       * `over` takes no room: the buttons show with the pointer or the focus. With a finger, a long press shows them as a
       * menu.
       */
      actionsPlace?: 'below' | 'over' | undefined;
    }
  | { actions?: undefined; actionsPlace?: undefined };

export type MessageProps = MessageBase & Actions;

const stateWord = {
  sending: 'sending',
  waiting: 'thinking',
  growing: 'writing',
  stopped: 'stopped',
  failed: 'messageFailed',
} as const satisfies Record<MessageState, string>;

/** The name of a message without an author, for a screen reader. */
const fromWord = {
  user: 'userMessage',
  assistant: 'assistantMessage',
  system: 'systemMessage',
  other: 'message',
} as const satisfies Record<MessageProps['from'], string>;

function sentence(...parts: (Element | null)[]): string {
  return parts
    .map((part) => part?.textContent?.trim() ?? '')
    .filter(Boolean)
    .join(': ');
}

/**
 * One message. The content is yours: text, Markdown that you made into elements, a table.
 *
 * In a `Conversation`, a screen reader says the state when the answer starts, and the complete text
 * when the answer ends. It does not say each word that arrives.
 */
export const Message = withRef(function Message(
  {
    from: writer,
    author,
    avatar,
    time,
    state: given,
    stateLabel,
    onRetry,
    attachments,
    actions,
    actionsPlace,
    size,
    cut = false,
    lines,
    className,
    children,
    ...rest
  }: MessageProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const words = useChatWords();
  // A value that does not exist, from JavaScript, gives a complete message of the assistant.
  const from = Object.hasOwn(fromWord, writer) ? writer : 'assistant';
  const state = given && Object.hasOwn(stateWord, given) ? given : undefined;
  const id = useId();
  const chat = useContext(ConversationContext);
  const root = useRef<HTMLElement | null>(null);
  const name = useRef<HTMLSpanElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const note = useRef<HTMLSpanElement>(null);
  const last = useRef<MessageState | 'done' | 'none'>('none');

  useEffect(() => {
    const was = last.current;
    const now = state ?? 'done';
    last.current = now;
    if (!chat || !root.current || was === now) return;
    // A message that was there from the start is not news.
    const fresh = was !== 'none' || chat.isNew(root.current);
    if (now === 'failed') {
      if (fresh) chat.announce(sentence(name.current, note.current));
    } else if (from === 'user' || from === 'other') {
      // The user knows what the user wrote, and a message that comes in is complete.
    } else if (now === 'waiting' || now === 'growing') {
      if (fresh && was !== 'waiting' && was !== 'growing')
        chat.announce(sentence(name.current, note.current));
    } else if (fresh) {
      chat.announce(sentence(name.current, body.current, note.current));
    }
  }, [chat, from, state]);

  const over = Boolean(actions) && actionsPlace === 'over';
  useEffect(() => {
    if (over) listenToHolds();
  }, [over]);

  const joinedRef = useJoinedRef(root, ref);

  const busy = state === 'waiting' || state === 'growing';
  const buttons = actions ? (
    <footer className={over ? 'nd-message-actions nd-late nd' : 'nd-message-actions nd'}>{actions}</footer>
  ) : null;
  // On a card of the user, the buttons are beside the card.
  const other = from === 'other';
  const own = from === 'user' || other;
  const beside = over && own && Boolean(children || attachments);
  const files = attachments ? (
    <div className="nd-message-files nd" data-words={own && children ? '' : undefined}>
      {attachments}
    </div>
  ) : null;
  const text = other ? (
    <>
      {author ? (
        <span ref={name} id={id} className="nd-sender nd">
          {author}{' '}
        </span>
      ) : null}
      {children}
    </>
  ) : (
    children
  );
  const content =
    lines !== undefined ? (
      <ShowMore
        lines={lines}
        label={words.showMore}
        lessLabel={words.showLess}
        end={other && time ? <span className="nd-message-time nd">{time}</span> : undefined}
      >
        {text}
      </ShowMore>
    ) : cut ? (
      <ShowMore label={words.showAll} lessLabel={words.showLess}>
        <div className="nd-message-cut nd-flow nd">{text}</div>
      </ShowMore>
    ) : (
      text
    );
  return (
    <article
      {...rest}
      ref={joinedRef}
      aria-labelledby={author ? id : rest['aria-labelledby']}
      aria-label={author ? undefined : (rest['aria-label'] ?? words[fromWord[from]])}
      aria-busy={busy || undefined}
      className={cx('nd-message nd-chat', className)}
      // It has the form of a message of the user, with a different color.
      data-from={other ? 'user' : from}
      data-other={other ? '' : undefined}
      data-state={state}
      data-size={size === 'large' || size === 'medium' ? size : undefined}
      data-avatar={avatar ? true : undefined}
      data-actions={over ? 'over' : undefined}
      data-only-card={beside && !avatar && !author && !time && !state ? '' : undefined}
    >
      {avatar ? <div className="nd-message-avatar nd">{avatar}</div> : null}
      {(author || time) && !other ? (
        <header className="nd-message-head nd">
          {author ? (
            <span ref={name} id={id} className="nd-message-author nd">
              {author}
            </span>
          ) : null}
          {time ? <span className="nd-message-time nd">{time}</span> : null}
        </header>
      ) : null}
      {own ? null : files}
      {children || (own && files) ? (
        <div ref={body} className="nd-message-body nd-flow nd">
          {own ? files : null}
          {content}
          {other && time && lines === undefined ? <span className="nd-message-time nd"> {time}</span> : null}
          {beside ? buttons : null}
        </div>
      ) : null}
      {state === 'sending' ? (
        // The card shows it, so nothing moves when the message is there.
        <span ref={note} className="nd-hidden nd">
          {stateLabel ?? words.sending}
        </span>
      ) : state ? (
        <div className="nd-message-state nd" data-tone={state === 'failed' ? 'danger' : undefined}>
          {busy ? (
            <Spinner />
          ) : (
            <span
              className="nd-chat-path nd"
              aria-hidden="true"
              data-tone={state === 'failed' ? 'danger' : undefined}
            />
          )}
          {/* The spinner shows that the text grows. The words are for a screen reader. */}
          <span
            ref={note}
            className={state === 'growing' && !stateLabel ? 'nd-hidden nd' : 'nd-message-note nd'}
          >
            {stateLabel ?? words[stateWord[state]]}
          </span>
          {state === 'failed' && onRetry ? <Button onClick={onRetry}>{words.tryAgain}</Button> : null}
        </div>
      ) : null}
      {beside ? null : buttons}
    </article>
  );
});
