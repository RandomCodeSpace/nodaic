import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { NativeProps } from './native-props.ts';

interface FieldValue {
  controlId: string;
  labelId: string;
  describedBy: string;
  invalid: boolean;
  setControlId: (id: string) => void;
}

/** `field.tsx` and `setting.tsx` give a control its name with it. It has its own file, so that a control does not bring a `Field`. */
export const FieldContext = createContext<FieldValue | null>(null);

/** What a control needs from the part around it. `controlId` is empty for a group of options. */
export function useFieldNames(
  id: string,
  describedBy: string,
  invalid: boolean,
): { controlId: string; field: FieldValue } {
  const [controlId, setControlId] = useState(id);
  const labelId = `${id}label`;
  const field = useMemo(
    () => ({ controlId: id, labelId, describedBy, invalid, setControlId }),
    [id, labelId, describedBy, invalid],
  );
  return { controlId, field };
}

interface ControlAttributes {
  id?: string | undefined;
  'aria-label'?: string | undefined;
  'aria-labelledby'?: string | undefined;
  'aria-describedby'?: string | undefined;
  'aria-invalid'?: NativeProps<'input'>['aria-invalid'];
}

/**
 * The attributes that connect a control to the `Field` around it. The label of a `group` names the group only: a press
 * on it must not choose the first option, and a screen reader must not say it with that option.
 */
export function useFieldControl(own: ControlAttributes, group = false): ControlAttributes {
  const field = useContext(FieldContext);
  const { id } = own;
  const setControlId = field?.setControlId;
  // A press on the label must find a control that has an id of its own.
  useEffect(() => {
    if (group) setControlId?.('');
    else if (id) setControlId?.(id);
  }, [id, group, setControlId]);
  if (!field) return own;
  const named = own['aria-label'] ?? own['aria-labelledby'];
  return {
    id: id ?? field.controlId,
    'aria-labelledby': own['aria-labelledby'] ?? (id && !named ? field.labelId : undefined),
    'aria-describedby': [own['aria-describedby'], field.describedBy].filter(Boolean).join(' ') || undefined,
    'aria-invalid': own['aria-invalid'] ?? (field.invalid || undefined),
  };
}
