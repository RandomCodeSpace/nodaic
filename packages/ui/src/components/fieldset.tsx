'use client';

import { useId, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import type { Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { given } from './given.ts';
import { Explained } from './info-tip.tsx';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface FieldsetProps<Legend extends ReactNode = ReactNode> extends NativeProps<'fieldset'> {
  /** The name of the group. A screen reader says it before the first control. */
  legend: Title<Legend>;
  hint?: ReactNode;
  /** What the legend means, in the tip of a small "i" after it. */
  info?: ReactNode;
  /** What is wrong with the controls together, for example a start after the end. */
  error?: ReactNode;
}

/** Controls that belong together, for example an address. `disabled` turns all of them off. */
export const Fieldset = withRef(function Fieldset<Legend extends ReactNode>(
  { legend, hint, info, error, className, children, ...rest }: FieldsetProps<Legend>,
  ref: ForwardedRef<HTMLFieldSetElement>,
): ReactElement {
  const id = useId();
  const hintId = `${id}hint`;
  const errorId = `${id}error`;
  const infoId = given(info) ? `${id}info` : '';
  const describedBy = [rest['aria-describedby'], error ? errorId : '', hint ? hintId : '', infoId]
    .filter(Boolean)
    .join(' ');
  return (
    <fieldset
      aria-labelledby={infoId ? id : undefined}
      {...rest}
      ref={ref}
      aria-describedby={describedBy || undefined}
      className={cx('nd-fieldset', className)}
    >
      <legend className="nd-part nd">
        {infoId ? (
          <Explained id={id} textId={infoId} info={info}>
            {legend}
          </Explained>
        ) : (
          legend
        )}
      </legend>
      {hint ? (
        <p id={hintId} className="nd-field-hint nd">
          {hint}
        </p>
      ) : null}
      {children}
      {error ? (
        <p id={errorId} className="nd-field-error nd" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
});
