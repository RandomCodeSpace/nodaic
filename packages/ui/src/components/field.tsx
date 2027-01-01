'use client';

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { AnswerLine, useSaidAnswer, type Answer } from './answer.tsx';
import type { Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { given } from './given.ts';
import { CircleCrossIcon } from './icons.tsx';
import { InfoAfter } from './info-tip.tsx';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface FieldValue {
  controlId: string;
  labelId: string;
  describedBy: string;
  invalid: boolean;
  setControlId: (id: string) => void;
}

/** `field.tsx` and `setting.tsx` give a control its name with it. */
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

export interface FieldProps<Label extends ReactNode = ReactNode> extends Omit<NativeProps<'div'>, 'id'> {
  label: Title<Label>;
  /** One short sentence that helps before the user types. */
  hint?: ReactNode;
  /** What the label means, in the tip of a small "i" after it. A screen reader says it with the control. */
  info?: ReactNode;
  /** What is wrong and how to correct it. It also marks the control as not valid. */
  error?: ReactNode;
  /**
   * The name beside the control, for a page with many values. It goes above the control when the place is narrow. With a `hint`
   * or an `action`, a line of 24 px below the control is always free, so nothing moves. Without both, "Saved" stands below the
   * name, and only an `error` or a refused answer makes the row higher.
   */
  row?: boolean;
  /** A small button below the control, for example `size="tiny"`. An `error` takes its place. */
  action?: ReactNode;
  /** What happened to the last change. Without `row`, `null` keeps its line free. */
  answer?: Answer | null | undefined;
}

/** Gives a control its label, its hint and its error, and connects them for a screen reader. */
export const Field = withRef(function Field<Label extends ReactNode>(
  { label, hint, info, error, row = false, action, answer, className, children, ...rest }: FieldProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const hintId = `${id}hint`;
  const errorId = `${id}error`;
  const answerId = `${id}answer`;
  const infoId = given(info) ? `${id}info` : '';
  const lasts = answer?.kind === 'refused' || answer?.kind === 'locked';
  const describedBy = [error ? errorId : '', lasts ? answerId : '', hint ? hintId : '', infoId]
    .filter(Boolean)
    .join(' ');
  const { controlId, field } = useFieldNames(id, describedBy, Boolean(error));
  const name = useRef<HTMLLabelElement>(null);
  const side = useRef<HTMLDivElement>(null);
  useSaidAnswer(answer, name);
  const words = (
    <label
      ref={name}
      id={field.labelId}
      className={infoId ? 'nd-part nd' : 'nd-field-label nd'}
      htmlFor={controlId || undefined}
    >
      {label}
    </label>
  );
  const heading = infoId ? (
    <div className="nd-field-label nd">
      {words}
      <InfoAfter nameId={field.labelId} textId={infoId}>
        {info}
      </InfoAfter>
    </div>
  ) : (
    words
  );
  const help = hint ? (
    <p id={hintId} className="nd-field-hint nd">
      {hint}
    </p>
  ) : null;
  const isPlain = !row && !given(action) && answer === undefined;
  const fault = error ? (
    <p id={errorId} className="nd-field-error nd" role="alert">
      {/* In the line of the answers, where a refused one has it too */}
      {isPlain ? null : <CircleCrossIcon />}
      {error}
    </p>
  ) : null;
  const control = <FieldContext.Provider value={field}>{children}</FieldContext.Provider>;
  if (isPlain)
    return (
      <div {...rest} ref={ref} className={cx('nd-field', className)}>
        {heading}
        {control}
        {help}
        {fault}
      </div>
    );
  // Below a name without a hint is an empty place.
  const isLow = row && !hint && !given(action) && !fault && !lasts;
  const under = (
    <div className="nd-field-under nd" data-low={isLow ? '' : undefined}>
      {fault ?? action}
      {answer ? <AnswerLine answer={answer} id={answerId} labelId={field.labelId} control={side} /> : null}
    </div>
  );
  const content = (
    <div ref={side} className="nd-field-side nd">
      {control}
      {isLow ? null : under}
    </div>
  );
  return (
    <div {...rest} ref={ref} className={cx('nd-field', className)} data-row={row ? '' : undefined}>
      {row ? (
        // It asks for the width of the field, so it is an element in it.
        <div className="nd-field-row nd">
          {heading}
          {help}
          {content}
          {isLow ? under : null}
        </div>
      ) : (
        <>
          {heading}
          {content}
          {help}
        </>
      )}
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
