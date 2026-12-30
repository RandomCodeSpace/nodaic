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

interface PromptsBase<Value extends string> extends Omit<
  NativeProps<'div'>,
  'title' | 'children' | 'onSelect' | 'aria-label' | 'aria-labelledby'
> {
  options: readonly PromptOption<Value>[];
  onSelect: (value: Value) => void;
  disabled?: boolean;
}

/** A list needs a name. */
type Name =
  | {
      /** The title above the list. It is also the name of the list. */
      title: string;
      'aria-label'?: undefined;
      'aria-labelledby'?: undefined;
    }
  | { title?: undefined; 'aria-label': string; 'aria-labelledby'?: undefined }
  | { title?: undefined; 'aria-label'?: undefined; 'aria-labelledby': string };

export type PromptsProps<Value extends string = string> = PromptsBase<Value> & Name;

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
      className={cx('nd-prompts nd-chat', className)}
    >
      {title ? (
        // It is not a heading, so that it fits below a title of each level.
        <p id={id} className="nd-prompts-title nd">
          {title}
        </p>
      ) : null}
      <ul className="nd-prompts-list nd">
        {options.map((option) => (
          <li key={option.value} className="nd-prompts-item nd">
            <button
              type="button"
              className="nd-prompt nd"
              disabled={disabled}
              data-detail={option.detail ? '' : undefined}
              onClick={() => onSelect?.(option.value)}
            >
              {option.icon}
              <span className="nd-prompt-text nd">
                <span className="nd-prompt-label nd">{option.label}</span>
                {option.detail ? <span className="nd-prompt-detail nd">{option.detail}</span> : null}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
});
