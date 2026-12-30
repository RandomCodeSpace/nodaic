import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import type { Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { toneOf, type Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

/** Events in their order, on a line. Put `TimelineItem` in it. */
export const Timeline = withRef(function Timeline(
  { className, ...rest }: NativeProps<'ol'>,
  ref: ForwardedRef<HTMLOListElement>,
): ReactElement {
  return <ol {...rest} ref={ref} className={cx('nd-timeline', className)} />;
});

export interface TimelineItemProps<Heading extends ReactNode = ReactNode> extends Omit<
  NativeProps<'li'>,
  'title'
> {
  title: Title<Heading>;
  /** When it was, for example a `time` element. */
  time?: ReactNode;
  /** What happened in one word, for example a `Tag`. */
  state?: ReactNode;
  /** The color of the stop. Say the state in the text too. */
  tone?: Tone;
}

export const TimelineItem = withRef(function TimelineItem<Heading extends ReactNode>(
  { title, time, state, tone = 'neutral', className, children, ...rest }: TimelineItemProps<Heading>,
  ref: ForwardedRef<HTMLLIElement>,
): ReactElement {
  return (
    <li {...rest} ref={ref} className={cx('nd-timeline-item', className)}>
      <span
        className="nd-timeline-stop nd"
        data-tone={toneOf(tone, 'neutral') === 'neutral' ? undefined : tone}
        aria-hidden="true"
      />
      {time === undefined ? null : <div className="nd-timeline-time nd">{time}</div>}
      {state === undefined ? null : <div className="nd-timeline-state nd">{state}</div>}
      <div className="nd-timeline-main nd">
        <div className="nd-timeline-title nd">{title}</div>
        {children === undefined ? null : <div className="nd-timeline-text nd">{children}</div>}
      </div>
    </li>
  );
});
