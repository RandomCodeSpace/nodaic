/** The application or the control keeps the value. */
export type ValueProps<Value> =
  | { value: Value | null; defaultValue?: never }
  | { value?: never; defaultValue?: Value | null };
