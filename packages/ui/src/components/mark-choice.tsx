import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import type { Valued } from './closed-types.ts';
import { ChoiceGroup, type ChoiceGroupBase } from './radio-group.tsx';
import { withRef } from './with-ref.ts';

interface MarkOption<Value extends string> {
  value: Value;
  /** A screen reader reads it, and it shows at the pointer. */
  label: string;
  disabled?: boolean | undefined;
  /** What fills the round mark. */
  face: ReactNode;
}

type MarkChoiceProps<Value extends string> = Omit<ChoiceGroupBase<Value>, 'options'> &
  Valued<NoInfer<Value>> & { options: readonly MarkOption<Value>[]; listClass?: string };

/** What `ColorChoice` and `IconChoice` share: radio buttons that are round marks, with a ring around the chosen one. */
export const MarkChoice = withRef(function MarkChoice<Value extends string>(
  { options, ...rest }: MarkChoiceProps<Value>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <ChoiceGroup
      {...rest}
      ref={ref}
      optionClass="nd-mark-option nd"
      inputClass="nd-mark-radio nd"
      options={options.map(({ value, label, disabled, face }) => ({
        value,
        disabled,
        label: (
          <span className="nd-mark nd" title={label}>
            {face}
            <span className="nd-hidden nd">{label}</span>
          </span>
        ),
      }))}
    />
  );
});
