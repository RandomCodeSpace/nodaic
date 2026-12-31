'use client';

import { announce, copyText, cx, withRef } from '@nodaic/ui/internal';
import {
  RefreshIcon,
  BadIcon,
  BadFilledIcon,
  GoodIcon,
  GoodFilledIcon,
  CheckIcon,
  CopyIcon,
  IconButton,
} from '@nodaic/ui';
import { useEffect, useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import { useChatWords } from './words.tsx';
import type { NativeProps } from '@nodaic/ui';

export type Opinion = 'good' | 'bad';

interface MessageActionsBase extends Omit<NativeProps<'div'>, 'defaultValue'> {
  /** The text that the copy button copies. Without it, there is no copy button. */
  copy?: string | (() => string);
  /** The user has a new opinion. With it, or with a value, the two opinion buttons show. */
  onValueChange?: (value: Opinion | null) => void;
  /** With it, a button asks for a new answer. */
  onAgain?: () => void;
}

/** The application has the opinion, or the buttons have it. */
type Rating =
  | {
      /** The opinion of the user. */
      value: Opinion | null;
      defaultValue?: undefined;
    }
  | { value?: undefined; defaultValue?: Opinion | null | undefined };

export type MessageActionsProps = MessageActionsBase & Rating;

/** The buttons below an answer: copy, good, bad and again. Put more buttons in it as children. */
export const MessageActions = withRef(function MessageActions(
  { copy, value, defaultValue, onValueChange, onAgain, className, children, ...rest }: MessageActionsProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useChatWords();
  const [copied, setCopied] = useState(false);
  const [own, setOwn] = useState(defaultValue ?? null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  const write = async (button: HTMLElement): Promise<void> => {
    if (copy === undefined) return;
    // If the browser refuses, the button keeps its icon, so the user sees that nothing was copied.
    if (!(await copyText(typeof copy === 'string' ? copy : copy(), button))) return;
    setCopied(true);
    announce(button, words.copied);
    clearTimeout(timer.current);
    timer.current = setTimeout(setCopied, 2000, false);
  };

  const opinion = value === undefined ? own : value;
  const rate = (next: Opinion): void => {
    const result = opinion === next ? null : next;
    setOwn(result);
    onValueChange?.(result);
  };
  const rated = value !== undefined || defaultValue !== undefined || onValueChange !== undefined;

  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a fieldset is for form controls
      role="group"
      {...rest}
      ref={ref}
      aria-label={words.messageActions}
      className={cx('nd-message-tools nd-chat', className)}
    >
      {copy === undefined ? null : (
        <IconButton
          label={copied ? words.copied : words.copy}
          onClick={(event) => void write(event.currentTarget)}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </IconButton>
      )}
      {rated ? (
        <>
          <IconButton
            label={words.good}
            aria-pressed={opinion === 'good'}
            onClick={() => {
              rate('good');
            }}
          >
            {opinion === 'good' ? <GoodFilledIcon /> : <GoodIcon />}
          </IconButton>
          <IconButton
            label={words.bad}
            aria-pressed={opinion === 'bad'}
            onClick={() => {
              rate('bad');
            }}
          >
            {opinion === 'bad' ? <BadFilledIcon /> : <BadIcon />}
          </IconButton>
        </>
      ) : null}
      {onAgain ? (
        <IconButton label={words.again} onClick={onAgain}>
          <RefreshIcon />
        </IconButton>
      ) : null}
      {children}
    </div>
  );
});
