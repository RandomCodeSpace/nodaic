'use client';

import { cx, withRef } from '@nodaic/ui/internal';
import { useId, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import type { NativeProps } from '@nodaic/ui';

export interface PromptOption<Value extends string = string> {
  value: Value;
  label: string;
  /** One more line that explains the idea. */
  detail?: string;
  icon?: ReactNode;
}

export interface PromptsProps<Value extends string = string> extends Omit<
  NativeProps<'div'>,
  'title' | 'onSelect'
> {
  /** The title above the list. It is also the name of the list. */
  title?: string;
  options: readonly PromptOption<Value>[];
  onSelect?: (value: Value) => void;
  disabled?: boolean;
}

/** Ideas for a first message. */
export const Prompts = withRef(function Prompts<Value extends string = string>(
  { title, options, onSelect, disabled, className, ...rest }: PromptsProps<Value>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a fieldset is for form controls
      role="group"
      {...rest}
      ref={ref}
      aria-labelledby={title ? id : rest['aria-labelledby']}
      className={cx('nd-prompts', className)}
    >
      {title ? (
        // It is not a heading, so that it fits below a title of each level.
        <p id={id} className="nd-prompts-title">
          {title}
        </p>
      ) : null}
      <ul>
        {options.map((option) => (
          <li key={option.value}>
            <button
              type="button"
              className="nd-prompt"
              disabled={disabled}
              onClick={() => onSelect?.(option.value)}
            >
              {option.icon}
              <span className="nd-prompt-text">
                <span className="nd-prompt-label">{option.label}</span>
                {option.detail ? <span className="nd-prompt-detail">{option.detail}</span> : null}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
});
