import { useId } from 'react';
import { useFieldControl } from './field-context.ts';

type Attributes = Parameters<typeof useFieldControl>[0];

interface FieldGroup {
  /** For the control that a press on the label of the `Field` finds. A group of options has none. */
  controlId: string;
  invalid: Attributes['aria-invalid'];
  /** For the element with the role. */
  names: Pick<Attributes, 'aria-label' | 'aria-labelledby' | 'aria-describedby'>;
}

/** Connects a control that has more than one input to the `Field` around it. */
export function useFieldGroup(own: Attributes, options = false): FieldGroup {
  const id = useId();
  const controlId = own.id ?? id;
  const field = useFieldControl({ ...own, id: controlId }, options);
  return {
    controlId,
    invalid: field['aria-invalid'],
    names: {
      'aria-label': own['aria-label'],
      'aria-labelledby': field['aria-labelledby'],
      'aria-describedby': field['aria-describedby'],
    },
  };
}
