import type { ReactElement, ReactNode, Ref } from 'react';
import { cx } from './cx.ts';
import { given } from './given.ts';
import type { NativeProps } from './native-props.ts';
import { toneOf, type Tone } from './tone.ts';

export interface NoteBoxProps extends Omit<NativeProps<'div'>, 'title'> {
  tone?: Tone;
  title?: string | undefined;
  icon?: ReactElement | undefined;
  /** A button at the end, for example for a fault that a person can correct. In a narrow place, it is below the text. */
  action?: ReactNode;
  /**
   * `line` is the look of a note with an `action`: one line, for example above the field for a message. With `area`, the title
   * has its own line, for a fault or a text in the place of a content. An `area` needs no `action`.
   */
  form?: 'line' | 'area';
  close?: ReactElement;
}

/** What each note shows. */
export function NoteBox({
  tone = 'info',
  title,
  icon,
  action,
  form = 'line',
  close,
  target,
  className,
  children,
  ...rest
}: NoteBoxProps & { target: Ref<HTMLDivElement> }): ReactElement {
  const content = (
    <>
      {title ? (
        <strong className="nd-note-title nd">
          {icon}
          {icon ? <span className="nd-part nd">{title}</span> : title}
        </strong>
      ) : null}
      {children}
    </>
  );
  const hasAction = given(action);
  const isArea = form === 'area';
  const isBox = hasAction || isArea || close !== undefined;
  const isLine = hasAction && !isArea;
  const mark = title && icon ? 'icon' : '';
  return (
    <div
      {...rest}
      ref={target}
      className={cx(isBox ? 'nd-note' : 'nd-note nd-flow', className)}
      data-line={isLine ? mark : undefined}
      data-area={isArea ? mark : undefined}
      data-tone={toneOf(tone, 'info')}
    >
      {isBox ? <div className="nd-note-body nd-flow nd">{content}</div> : content}
      {hasAction ? <div className="nd-note-action nd">{action}</div> : null}
      {close}
    </div>
  );
}
