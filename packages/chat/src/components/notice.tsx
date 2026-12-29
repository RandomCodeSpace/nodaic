'use client';

import { cx, toneOrNone, withRef } from '@nodaic/ui/internal';
import { useState, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { contentOf, given, type Filled, type Fold, type NoFold, type StepContent } from './step-content.ts';
import { StepContext } from './step-context.ts';
import type { NativeProps, Tone } from '@nodaic/ui';

interface NoticeBase<Words extends ReactNode> extends Omit<NativeProps<'div'>, 'children'> {
  /** What happened, in one sentence. */
  children: Filled<Words>;
  /** The kind of the notice. Without it, there is a small mark. */
  icon?: ReactElement;
  /** The meaning. The color is never the only sign, so the words must say it too. */
  tone?: Tone;
  time?: ReactNode;
  /** Buttons at the end, for example "Try again". */
  actions?: ReactNode;
}

type Detail =
  | ({
      /** More text. With it, a press on the line opens it. */
      detail: StepContent;
    } & Fold)
  | ({ detail?: undefined } & NoFold);

export type NoticeProps<Words extends ReactNode = ReactNode> = NoticeBase<Words> & Detail;

/**
 * One line about the conversation, for example "The connection was away for 2 minutes". It has no box and starts where
 * the answer starts. For news that a screen reader must say at once, add `role="alert"`.
 */
export const Notice = withRef(function Notice<Words extends ReactNode>(
  {
    children,
    icon,
    tone,
    time,
    actions,
    detail,
    open,
    defaultOpen = false,
    onOpenChange,
    className,
    ...rest
  }: NoticeProps<Words>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const [own, setOwn] = useState(defaultOpen);
  const folds = detail !== undefined;
  const shown = folds && (open ?? own);
  const line = (
    <>
      <span className={icon ? 'nd-work-mark' : 'nd-work-mark nd-work-stop'}>{icon}</span>
      <span className="nd-work-title">{children}</span>{' '}
      {given(time) ? <span className="nd-work-time">{time}</span> : null}
    </>
  );
  return (
    <div
      {...rest}
      ref={ref}
      className={cx('nd-work nd-work-alone nd-notice nd-chat', className)}
      data-wrap=""
      data-tone={toneOrNone(tone)}
    >
      {folds ? (
        <button
          type="button"
          className="nd-work-line"
          data-folds=""
          data-untimed={given(time) ? undefined : ''}
          aria-expanded={shown}
          onClick={() => {
            setOwn(!shown);
            onOpenChange?.(!shown);
          }}
        >
          {line}
        </button>
      ) : (
        <div className="nd-work-line">{line}</div>
      )}
      {given(actions) ? <span className="nd-notice-actions">{actions}</span> : null}
      {shown ? (
        <StepContext.Provider value={null}>
          <div className="nd-work-detail nd-flow">{contentOf(detail)}</div>
        </StepContext.Provider>
      ) : null}
    </div>
  );
});
