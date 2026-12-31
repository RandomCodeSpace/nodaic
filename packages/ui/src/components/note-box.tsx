import type { ReactElement, ReactNode, Ref } from 'react';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { toneOf, type Tone } from './tone.ts';

export interface NoteBoxProps extends Omit<NativeProps<'div'>, 'title'> {
  tone?: Tone;
  title?: string | undefined;
  icon?: ReactElement | undefined;
  /** A button at the end. With it, the note is one line, for example above the field for a message. */
  action?: ReactNode;
  close?: ReactElement;
}

/** What each note shows. */
export function NoteBox({
  tone = 'info',
  title,
  icon,
  action,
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
  return (
    <div
      {...rest}
      ref={target}
      className={cx(close || action ? 'nd-note' : 'nd-note nd-flow', className)}
      data-line={action ? (title && icon ? 'icon' : '') : undefined}
      data-tone={toneOf(tone, 'info')}
    >
      {close || action ? <div className="nd-note-body nd-flow nd">{content}</div> : content}
      {action ? <div className="nd-note-action nd">{action}</div> : null}
      {close}
    </div>
  );
}
