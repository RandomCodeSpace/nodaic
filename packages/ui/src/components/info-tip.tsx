'use client';

import { useContext, useId, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { InfoIcon } from './icons.tsx';
import type { NativeProps } from './native-props.ts';
import { tipAttribute } from './tooltip-control.ts';
import { DelayContext, Popup } from './tooltip-popup.tsx';
import { useTip } from './use-tip.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

/** A person goes to this mark only to read, so it opens earlier than the name of a button. */
const soon = 150;

export interface InfoTipProps<Label extends string = string> extends Omit<
  NativeProps<'button'>,
  'children' | 'type' | 'aria-label' | 'aria-labelledby' | 'aria-describedby'
> {
  /** The name of what it explains. The button has the name "About" and this text. */
  label: Name<Label>;
  /** One to three sentences, without a link or a button. */
  children: ReactNode;
}

/**
 * A small "i" directly after a name. Its text opens with the pointer, with the focus and with a press. Use it for a text that
 * explains the name. What changes, a fault, and what a person loses must be visible in the page.
 */
export const InfoTip = withRef(function InfoTip<Label extends string>(
  { label, children, ...rest }: InfoTipProps<Label>,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const { about } = useWords();
  return (
    <InfoMark {...rest} ref={ref} aria-label={`${about} ${label}`}>
      {children}
    </InfoMark>
  );
});

interface InfoMarkProps extends Omit<NativeProps<'button'>, 'children' | 'type'> {
  /** The id of the name that it explains, if that is an element. */
  nameId?: string | undefined;
  /** The text is in the page with this id, also while the tip is closed, for a control that it describes. */
  textId?: string | undefined;
  children: ReactNode;
}

/** The mark for the `info` of a part, which has the name as an element already. */
export const InfoMark = withRef(function InfoMark(
  { nameId, textId, className, children, ...rest }: InfoMarkProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const words = useWords();
  const id = useId();
  const delay = Math.min(useContext(DelayContext), soon);
  const open = useTip(id, { delay, press: true, cut: false });
  const names = nameId
    ? { id: `${id}mark`, 'aria-label': words.about, 'aria-labelledby': `${id}mark ${nameId}` }
    : undefined;
  return (
    <>
      <button
        {...names}
        {...rest}
        {...{ [tipAttribute]: id }}
        data-nd-explains=""
        ref={ref}
        type="button"
        aria-describedby={textId ?? (open ? `${id}tip` : undefined)}
        className={cx('nd-info', className)}
      >
        <InfoIcon />
      </button>
      {textId === undefined ? null : (
        <span id={textId} hidden className="nd-part nd">
          {children}
        </span>
      )}
      {open ? (
        <Popup id={`${id}tip`} side="top" text={children} control={open.element} by={open.by} explains />
      ) : null}
    </>
  );
});

/** The mark directly after the last word of a name, and never on a line of its own. */
export function InfoAfter(props: InfoMarkProps): ReactElement {
  return (
    <span className="nd-info-after nd">
      {/* No line can end before this character, and none in this element. */}
      {'\u2060'}
      <InfoMark {...props} />
    </span>
  );
}

/** The content of an element with a name and its mark. The mark is not a part of the name, which is the one with the `id`. */
export function Explained({
  id,
  textId,
  info,
  children,
}: {
  id: string;
  textId?: string | undefined;
  info: ReactNode;
  children: ReactNode;
}): ReactElement {
  return (
    <>
      <span id={id} className="nd-part nd">
        {children}
      </span>
      <InfoAfter nameId={id} textId={textId}>
        {info}
      </InfoAfter>
    </>
  );
}
