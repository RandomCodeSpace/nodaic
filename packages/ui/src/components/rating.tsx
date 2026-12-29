'use client';

import type { ForwardedRef, ReactElement } from 'react';
import type { Valued } from './closed-types.ts';
import { cx } from './cx.ts';
import { ChoiceGroup } from './radio-group.tsx';
import { clamp } from './step.ts';
import { useFieldGroup } from './use-field-group.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

interface RatingBase extends Omit<NativeProps<'div'>, 'defaultValue' | 'onChange' | 'children'> {
  /** How many stars there are. */
  max?: number;
  /** The name of one star for a screen reader. */
  starLabel?: (value: number, max: number) => string;
  name?: string;
  disabled?: boolean;
}

type Shown =
  | (Valued<number> & { readOnly?: false; required?: boolean })
  | {
      /** 0 is no rating. With `readOnly`, it can be a part of a star, for example an average of 4.3. */
      value: number;
      defaultValue?: never;
      onValueChange?: never;
      required?: never;
      /** Shows a rating that the user cannot change. */
      readOnly: true;
    };

export type RatingProps = RatingBase & Shown;

/** An opinion as a number of stars. Each star is a radio button. */
export const Rating = withRef(function Rating(
  {
    value,
    defaultValue,
    onValueChange,
    max = 5,
    starLabel,
    name,
    disabled = false,
    readOnly = false,
    required = false,
    className,
    ...rest
  }: RatingProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useWords();
  const stars = Array.from({ length: max }, (_, index) => index + 1);
  if (readOnly) {
    const shown = value ?? 0;
    return (
      <Stars
        {...rest}
        ref={ref}
        text={(starLabel ?? words.stars)(shown, max)}
        className={cx('nd-rating', className)}
      >
        {stars.map((star) => (
          <Star key={star} part={clamp(shown - star + 1, 0, 1)} />
        ))}
        {name ? (
          <input className="nd-part nd" type="hidden" name={name} value={shown} disabled={disabled} />
        ) : null}
      </Stars>
    );
  }
  return (
    <ChoiceGroup
      {...rest}
      ref={ref}
      name={name}
      disabled={disabled}
      required={required}
      {...(value === undefined ? { defaultValue: String(defaultValue) } : { value: String(value) })}
      onValueChange={(star: string) => onValueChange?.(Number(star))}
      className={cx('nd-rating', className)}
      optionClass="nd-star-option nd"
      options={stars.map((star) => ({
        value: String(star),
        label: (
          <>
            <Star part={1} />
            <span className="nd-hidden nd">{(starLabel ?? words.stars)(star, max)}</span>
          </>
        ),
      }))}
    />
  );
});

/** A rating that nobody can change is a picture. Its name is the name of the control and the value. */
const Stars = withRef(function Stars(
  { text, id, ...rest }: NativeProps<'div'> & { text: string },
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const { controlId, names } = useFieldGroup({
    id,
    'aria-label': rest['aria-label'],
    'aria-labelledby': rest['aria-labelledby'],
    'aria-describedby': rest['aria-describedby'],
  });
  const label = names['aria-label'];
  const labelledBy = names['aria-labelledby'];
  return (
    <div
      {...rest}
      {...names}
      ref={ref}
      id={controlId}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the picture is made of parts
      role="img"
      aria-label={label ? `${label}: ${text}` : text}
      aria-labelledby={labelledBy ? `${labelledBy} ${controlId}` : undefined}
    />
  );
});

const star = 'M8 1.6l1.95 3.95 4.35.65-3.15 3.05.75 4.35L8 11.55 4.1 13.6l.75-4.35L1.7 6.2l4.35-.65z';

function Star({ part }: { part: number }): ReactElement {
  return (
    <svg
      className="nd-star nd"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      aria-hidden="true"
      focusable="false"
    >
      <path d={star} />
      {/* An inner drawing cuts what is outside of it, so its width is the part of the star. */}
      <svg className="nd-star-full nd" width={16 * part} height="16">
        <path d={star} />
      </svg>
    </svg>
  );
}
