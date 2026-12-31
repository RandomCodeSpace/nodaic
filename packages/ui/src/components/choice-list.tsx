'use client';

import type { ForwardedRef, ReactElement } from 'react';
import { Choices, useElementOf, type ChoiceField, type ChoiceNewName, type ChoicesBase } from './choices.tsx';
import type { Valued } from './closed-types.ts';
import { withRef } from './with-ref.ts';

export type { Choice, ChoiceField, ChoiceHint, ChoiceNewName } from './choices.tsx';

/** The focus stays in a field, and its keys move the highlight. */
interface FromField<Value extends string> {
  /** The field, or a part with the field in it. */
  field: ChoiceField;
  /** Escape in a field with a text: make the text empty. The next Escape goes to the page. */
  onClear?: (() => void) | undefined;
  /** Alt and a digit take one of the first nine rows. */
  numbered?: boolean;
  /**
   * The row that is highlighted and in view before the user moves or writes. Without it, this is the first row.
   */
  start?: Value | undefined;
  /** The present choice. It has a check mark. */
  current?: Value | undefined;
  /** The highlight moved, for example for a preview beside the list. */
  onHighlight?: ((value: Value | null) => void) | undefined;
  value?: never;
  defaultValue?: never;
  onValueChange?: never;
  onConfirm?: never;
  arrow?: never;
  autoFocus?: never;
  newName?: never;
  plain?: never;
}

/** The list has the focus. One press selects a row, and Enter or a double press takes it. */
interface FromList {
  field?: never;
  onClear?: never;
  numbered?: never;
  start?: never;
  current?: never;
  onHighlight?: never;
  /** Control or Command with Enter: the user is ready with the selected row, or with none. */
  onConfirm?: ((value: string | null) => void) | undefined;
  /** An arrow at the end of each row. A press on it takes the row. */
  arrow?: boolean;
  /** The list takes the focus when it comes into the page. */
  autoFocus?: boolean;
  /** Shows a field for a new name above the rows. */
  newName?: ChoiceNewName | undefined;
  /** No box, and rows of 36 px as in `Row size="large"`: for a list that is the content of a page, a sheet or a dialog. */
  plain?: boolean;
}

export type ChoiceListProps<
  Value extends string = string,
  Label extends string = string,
  Own extends string = string,
> = ChoicesBase<Value, Label, Own> & (FromField<NoInfer<Value>> | (FromList & Valued<NoInfer<Value> | null>));

/**
 * Rows of which the user takes one. With `field`, the focus stays in the field, for example in a search. Without it,
 * the list has the focus itself, for example in a browser of folders.
 */
export const ChoiceList = withRef(function ChoiceList<
  Value extends string,
  Label extends string,
  Own extends string,
>(
  { field, plain = false, ...rest }: ChoiceListProps<Value, Label, Own>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const element = useElementOf(field);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- inside, a value is only a text
  const all = rest as unknown as Omit<Parameters<typeof Choices>[0], 'kind' | 'root'>;
  return (
    <Choices
      {...all}
      root={ref}
      element={element}
      kind={field ? 'field' : 'own'}
      data-plain={plain ? '' : undefined}
    />
  );
});
