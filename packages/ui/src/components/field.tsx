'use client';

import {
  createContext,
  use,
  useId,
  useMemo,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cx } from './cx.ts';

interface FieldIds {
  control: string;
  describedBy: string | undefined;
  invalid: boolean;
}

const FieldContext = createContext<FieldIds | null>(null);

export interface FieldProps extends Omit<ComponentProps<'div'>, 'id'> {
  label: ReactNode;
  /** One short sentence that helps before the user types. */
  hint?: ReactNode;
  /** What is wrong and how to correct it. It also marks the control as not valid. */
  error?: ReactNode;
}

/** Gives a control its label, its hint and its error, and connects them for a screen reader. */
export function Field({ label, hint, error, className, children, ...rest }: FieldProps): ReactElement {
  const id = useId();
  const hintId = `${id}hint`;
  const errorId = `${id}error`;
  const describedBy = [error ? errorId : '', hint ? hintId : ''].filter(Boolean).join(' ') || undefined;
  const invalid = Boolean(error);
  const ids = useMemo(() => ({ control: id, describedBy, invalid }), [id, describedBy, invalid]);
  return (
    <div {...rest} className={cx('nd-field', className)}>
      <label className="nd-field-label" htmlFor={id}>
        {label}
      </label>
      <FieldContext value={ids}>{children}</FieldContext>
      {hint ? (
        <p id={hintId} className="nd-field-hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="nd-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface ControlAttributes {
  id?: string | undefined;
  'aria-describedby'?: string | undefined;
  'aria-invalid'?: ComponentProps<'input'>['aria-invalid'];
}

/** The attributes that connect a control to the `Field` around it. The attributes of the caller win. */
export function useFieldControl(own: ControlAttributes): ControlAttributes {
  const field = use(FieldContext);
  return {
    id: own.id ?? field?.control,
    'aria-describedby': own['aria-describedby'] ?? field?.describedBy,
    'aria-invalid': own['aria-invalid'] ?? (field?.invalid || undefined),
  };
}
