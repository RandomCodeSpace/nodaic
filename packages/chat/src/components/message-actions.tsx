'use client';

import { CheckIcon, CopyIcon, IconButton } from '@nodaic/ui';
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ForwardedRef,
  type ReactElement,
} from 'react';
import { cx } from './cx.ts';
import { AgainIcon, BadIcon, GoodIcon } from './icons.tsx';
import { withRef } from './with-ref.ts';

export type Opinion = 'good' | 'bad';

export interface MessageActionsProps extends Omit<ComponentProps<'div'>, 'defaultValue'> {
  /** The name of the group of buttons. */
  label?: string;
  /** The text that the copy button copies. Without it, there is no copy button. */
  copy?: string | (() => string);
  copyLabel?: string;
  copiedLabel?: string;
  /** The opinion of the user. With one of these three props, the two opinion buttons show. */
  value?: Opinion | null;
  defaultValue?: Opinion | null;
  onValueChange?: (value: Opinion | null) => void;
  goodLabel?: string;
  badLabel?: string;
  /** With it, a button asks for a new answer. */
  onAgain?: () => void;
  againLabel?: string;
}

/** The buttons below an answer: copy, good, bad and again. Put more buttons in it as children. */
export const MessageActions = withRef(function MessageActions(
  {
    label = 'Message actions',
    copy,
    copyLabel = 'Copy',
    copiedLabel = 'Copied',
    value,
    defaultValue,
    onValueChange,
    goodLabel = 'Good answer',
    badLabel = 'Bad answer',
    onAgain,
    againLabel = 'Answer again',
    className,
    children,
    ...rest
  }: MessageActionsProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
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
      aria-label={label}
      className={cx('nd-message-tools', className)}
    >
      {copy === undefined ? null : (
        <IconButton label={copied ? copiedLabel : copyLabel} onClick={write}>
          {copied ? <CheckIcon /> : <CopyIcon />}
        </IconButton>
      )}
      {rated ? (
        <>
          <IconButton
            label={goodLabel}
            aria-pressed={opinion === 'good'}
            onClick={() => {
              rate('good');
            }}
          >
            <GoodIcon />
          </IconButton>
          <IconButton
            label={badLabel}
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
        <IconButton label={againLabel} onClick={onAgain}>
          <AgainIcon />
        </IconButton>
      ) : null}
      {children}
      {copy === undefined ? null : <output className="nd-hidden">{copied ? copiedLabel : ''}</output>}
    </div>
  );
});
