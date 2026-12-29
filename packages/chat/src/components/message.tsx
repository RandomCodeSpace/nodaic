'use client';

import { cx, withRef } from '@nodaic/ui/internal';
import { Button } from '@nodaic/ui';
import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  type ComponentProps,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { ConversationContext } from './conversation-context.ts';
import { useChatWords } from './words.tsx';

export type MessageState = 'waiting' | 'growing' | 'stopped' | 'failed';

export interface MessageProps extends ComponentProps<'article'> {
  /** Who wrote it. A message of the user is at the end of the line. */
  from: 'user' | 'assistant' | 'system';
  author?: ReactNode;
  avatar?: ReactNode;
  /** The time, as the application writes it, for example a `time` element. */
  time?: ReactNode;
  /** Leave it out for a complete message. `growing` is for a text that still arrives. */
  state?: MessageState;
  /** The text of the state. Each state has an English text. */
  stateLabel?: ReactNode;
  /** With it, a failed message has a button that tries again. */
  onRetry?: () => void;
  /** Files of the message, for example `FileCard`. */
  attachments?: ReactNode;
  /** Buttons below the message, for example `MessageActions`. */
  actions?: ReactNode;
}

const stateWord = {
  waiting: 'thinking',
  growing: 'writing',
  stopped: 'stopped',
  failed: 'messageFailed',
} as const satisfies Record<MessageState, string>;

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
    from,
    author,
    avatar,
    time,
    state,
    stateLabel,
    onRetry,
    attachments,
    actions,
    className,
    children,
    ...rest
  }: MessageProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const words = useChatWords();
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
    } else if (from === 'user') {
      // The user knows what the user wrote.
    } else if (now === 'waiting' || now === 'growing') {
      if (fresh && was !== 'waiting' && was !== 'growing')
        chat.announce(sentence(name.current, note.current));
    } else if (fresh) {
      chat.announce(sentence(name.current, body.current, note.current));
    }
  }, [chat, from, state]);

  // The same function in each render. Else React gives the ref of the application null and the
  // element again for each word.
  const setRoot = useCallback(
    (element: HTMLElement | null): void => {
      root.current = element;
      if (typeof ref === 'function') ref(element);
      else if (ref) ref.current = element;
    },
    [ref],
  );

  const busy = state === 'waiting' || state === 'growing';
  return (
    <article
      {...rest}
      ref={setRoot}
      aria-labelledby={author ? id : undefined}
      aria-busy={busy || undefined}
      className={cx('nd-message', className)}
      data-from={from}
      data-state={state}
      data-avatar={avatar ? true : undefined}
    >
      {avatar ? <div className="nd-message-avatar">{avatar}</div> : null}
      {author || time ? (
        <header className="nd-message-head">
          {author ? (
            <span ref={name} id={id} className="nd-message-author">
              {author}
            </span>
          ) : null}
          {time ? <span className="nd-message-time">{time}</span> : null}
        </header>
      ) : null}
      {attachments ? <div className="nd-message-files">{attachments}</div> : null}
      {children ? (
        <div ref={body} className="nd-message-body">
          {children}
        </div>
      ) : null}
      {state ? (
        <div className="nd-message-state" data-tone={state === 'failed' ? 'danger' : undefined}>
          <span
            className="nd-chat-path"
            aria-hidden="true"
            data-moving={busy || undefined}
            data-tone={state === 'failed' ? 'danger' : undefined}
          />
          {/* The moving stop shows that the text grows. The words are for a screen reader. */}
          <span ref={note} className={state === 'growing' && !stateLabel ? 'nd-hidden' : undefined}>
            {stateLabel ?? words[stateWord[state]]}
          </span>
          {state === 'failed' && onRetry ? <Button onClick={onRetry}>{words.tryAgain}</Button> : null}
        </div>
      ) : null}
      {actions ? <footer className="nd-message-actions">{actions}</footer> : null}
    </article>
  );
});
