'use client';

import { cx, withRef } from '@nodaic/ui/internal';
import { CheckIcon, CopyIcon, IconButton } from '@nodaic/ui';
import { useEffect, useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import { AgainIcon, BadIcon, GoodIcon } from './icons.tsx';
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

  const write = (): void => {
    if (copy === undefined) return;
    navigator.clipboard.writeText(typeof copy === 'string' ? copy : copy()).then(
      () => {
        setCopied(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(setCopied, 2000, false);
        return undefined;
      },
      // The browser refused. The button keeps its icon, so the user sees that nothing was copied.
      () => undefined,
    );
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
      className={cx('nd-chat nd-message-tools', className)}
    >
      {copy === undefined ? null : (
        <IconButton label={copied ? words.copied : words.copy} onClick={write}>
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
            <GoodIcon />
          </IconButton>
          <IconButton
            label={words.bad}
            aria-pressed={opinion === 'bad'}
            onClick={() => {
              rate('bad');
            }}
          >
            <BadIcon />
          </IconButton>
        </>
      ) : null}
      {onAgain ? (
        <IconButton label={words.again} onClick={onAgain}>
          <AgainIcon />
        </IconButton>
      ) : null}
      {children}
      {copy === undefined ? null : <output className="nd-hidden">{copied ? words.copied : ''}</output>}
    </div>
  );
});
