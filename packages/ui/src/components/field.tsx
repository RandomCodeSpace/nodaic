'use client';

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface FieldValue {
  controlId: string;
  labelId: string;
  describedBy: string;
  invalid: boolean;
  setControlId: (id: string) => void;
}

const FieldContext = createContext<FieldValue | null>(null);

export interface FieldProps<Label extends ReactNode = ReactNode> extends Omit<NativeProps<'div'>, 'id'> {
  label: Title<Label>;
  /** One short sentence that helps before the user types. */
  hint?: ReactNode;
  /** What is wrong and how to correct it. It also marks the control as not valid. */
  error?: ReactNode;
}

/** Gives a control its label, its hint and its error, and connects them for a screen reader. */
export const Field = withRef(function Field<Label extends ReactNode>(
  { label, hint, error, className, children, ...rest }: FieldProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const [controlId, setControlId] = useState(id);
  const labelId = `${id}label`;
  const hintId = `${id}hint`;
  const errorId = `${id}error`;
  const describedBy = [error ? errorId : '', hint ? hintId : ''].filter(Boolean).join(' ');
  const invalid = Boolean(error);
  const field = useMemo(
    () => ({ controlId: id, labelId, describedBy, invalid, setControlId }),
    [id, labelId, describedBy, invalid],
  );
  return (
    <div {...rest} ref={ref} className={cx('nd-field', className)}>
      <label id={labelId} className="nd-field-label nd" htmlFor={controlId || undefined}>
        {label}
      </label>
      <FieldContext.Provider value={field}>{children}</FieldContext.Provider>
      {hint ? (
        <p id={hintId} className="nd-field-hint nd">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="nd-field-error nd" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
});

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
