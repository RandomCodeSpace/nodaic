import type { ComponentProps, ReactElement } from 'react';
import { cx } from './cx.ts';

/** A meaning, not a color. Each look selects the color. */
export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface TagProps extends ComponentProps<'span'> {
  tone?: Tone;
}

/** A state in one or two words. */
export function Tag({ tone = 'neutral', className, ...rest }: TagProps): ReactElement {
  return <span {...rest} className={cx('nd-tag', className)} data-tone={tone} />;
}

export interface DotProps extends Omit<ComponentProps<'span'>, 'children'> {
  tone?: Tone;
  /** The state in words. Leave it out only if a text beside the dot says the same. */
  label?: string;
}

/** A state as a small mark. The color is never the only sign, so give a `label` or a text. */
export function Dot({ tone = 'neutral', label, className, ...rest }: DotProps): ReactElement {
  const name = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return <span {...name} {...rest} className={cx('nd-dot', className)} data-tone={tone} />;
}

export interface ProgressProps extends Omit<ComponentProps<'div'>, 'children' | 'role'> {
  /** What makes progress, for a screen reader. */
  label: string;
  /** Leave it out while the end is not known. */
  value?: number;
  max?: number;
  /** `meter` is an amount that can go up and down, for example a budget. */
  kind?: 'progress' | 'meter';
  tone?: Tone;
  /** The value in words, for example "18 of 24 parts". */
  valueText?: string;
}

export function Progress({
  label,
  value,
  max = 100,
  kind = 'progress',
  tone = 'info',
  valueText,
  className,
  ...rest
}: ProgressProps): ReactElement {
  const part = value === undefined || max <= 0 ? undefined : Math.min(1, Math.max(0, value / max));
  return (
    <div
      {...rest}
      role={kind === 'meter' ? 'meter' : 'progressbar'}
      aria-label={label}
      aria-valuemin={part === undefined ? undefined : 0}
      aria-valuemax={part === undefined ? undefined : max}
      aria-valuenow={part === undefined ? undefined : value}
      aria-valuetext={valueText}
      className={cx('nd-progress', className)}
      data-tone={tone}
      data-endless={part === undefined || undefined}
    >
      {/* The width is an SVG attribute. A strict content policy blocks a style attribute, but not this. */}
      <svg aria-hidden="true" focusable="false" width="100%" height="100%">
        <rect width={part === undefined ? '30%' : `${String(part * 100)}%`} height="100%" />
      </svg>
    </div>
  );
}

export interface NoteProps extends Omit<ComponentProps<'div'>, 'title'> {
  tone?: Tone;
  title?: string;
}

/** A message in the page. For news that a screen reader must say at once, add `role="alert"`. */
export function Note({ tone = 'info', title, className, children, ...rest }: NoteProps): ReactElement {
  return (
    <div {...rest} className={cx('nd-note', className)} data-tone={tone}>
      {title ? <strong className="nd-note-title">{title}</strong> : null}
      {children}
    </div>
  );
}
