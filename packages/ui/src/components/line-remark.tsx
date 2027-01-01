'use client';

import { useRef, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { Button } from './button.tsx';
import type { Name } from './closed-types.ts';
import { useCodeFilesWords } from './code-files-words.ts';
import { cx } from './cx.ts';
import { TextArea } from './input.tsx';
import type { NativeProps } from './native-props.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { withRef } from './with-ref.ts';

interface RemarkBase extends Omit<NativeProps<'div'>, 'children'> {
  /** What is special with it, above the text, for example "Line 12: this line went away". */
  reason?: ReactNode;
}

export interface LineRemarkProps extends RemarkBase {
  text: string;
  /** Quiet words beside the buttons, for example "Not sent yet". An empty text shows nothing. */
  detail?: string | undefined;
  /** Shows a button that edits the remark. */
  onEdit?: (() => void) | undefined;
  /** Shows a button that takes the remark away. */
  onRemove?: (() => void) | undefined;
}

const Detail = ({ children }: { children: string }): ReactElement => (
  <p className="nd-remark-detail nd" dir="auto">
    {children}
  </p>
);

/** A remark on a line of `CodeFiles`. It has the ground of what the person says. */
export const LineRemark = withRef(function LineRemark(
  { text, detail, reason, onEdit, onRemove, className, ...rest }: LineRemarkProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useCodeFilesWords();
  return (
    <div {...rest} ref={ref} className={cx('nd-remark', className)} data-said="">
      {reason ? (
        <p className="nd-remark-reason nd" dir="auto">
          {reason}
        </p>
      ) : null}
      <p className="nd-remark-text nd" dir="auto">
        {text}
      </p>
      {detail || onEdit || onRemove ? (
        <div className="nd-remark-foot nd">
          {detail ? <Detail>{detail}</Detail> : null}
          {onEdit ? (
            <Button size="tiny" variant="quiet" aria-label={words.editComment} onClick={onEdit}>
              {words.edit}
            </Button>
          ) : null}
          {onRemove ? (
            <Button size="tiny" variant="quiet" aria-label={words.removeComment} onClick={onRemove}>
              {words.removeShort}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});

export interface LineRemarkFieldProps<Label extends string = string> extends RemarkBase {
  /** The name of the field, for example "Remark on line 12". */
  label: Name<Label>;
  value: string;
  onValueChange: (value: string) => void;
  /** The person pressed the button or Ctrl+Enter. It is not called for an empty text. */
  onAdd: () => void;
  /** The person pressed "Cancel", or Escape in an empty field. */
  onCancel: () => void;
  placeholder?: string | undefined;
  /** The words of the button that adds the remark. Normally "Add". */
  addLabel?: string | undefined;
  /** The words of the button that closes the field. Normally "Cancel". */
  cancelLabel?: string | undefined;
  /** More buttons before the one that adds the remark, for example "Send now". Use `size="small"`. */
  actions?: ReactNode;
  /** Quiet words beside the buttons, for example "Escape keeps the text". */
  detail?: string | undefined;
  /** The application saves the remark. */
  busy?: boolean | undefined;
}

/** A field for a remark on a line of `CodeFiles`. The application keeps the text. */
export const LineRemarkField = withRef(function LineRemarkField<Label extends string>(
  {
    label,
    value,
    onValueChange,
    onAdd,
    onCancel,
    placeholder,
    addLabel,
    cancelLabel,
    actions,
    detail,
    busy = false,
    reason,
    className,
    onKeyDown,
    ...rest
  }: LineRemarkFieldProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useCodeFilesWords();
  const isReady = value.trim() !== '' && !busy;
  const field = useRef<HTMLTextAreaElement>(null);
  // CSS does this alone in a browser with `field-sizing`.
  useLayoutEffect(() => {
    const element = field.current;
    if (!element || CSS.supports('field-sizing', 'content')) return;
    element.style.blockSize = 'auto';
    element.style.blockSize = `${String(element.scrollHeight + element.offsetHeight - element.clientHeight)}px`;
  }, [value]);
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the keys come from the field and its buttons
    <div
      {...rest}
      ref={ref}
      className={cx('nd-remark', className)}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.defaultPrevented || event.nativeEvent.isComposing) return;
        // This key never deletes a text. The view takes the focus back to the line, and the field stays.
        if (event.key === 'Escape' && value.trim() === '') onCancel();
        else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          if (isReady) onAdd();
        } else return;
        // A window around it must stay open.
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {reason ? (
        <p className="nd-remark-reason nd" dir="auto">
          {reason}
        </p>
      ) : null}
      <TextArea
        ref={field}
        rows={1}
        className="nd-remark-field nd"
        dir="auto"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
      />
      <div className="nd-remark-foot nd">
        {detail ? <Detail>{detail}</Detail> : null}
        <Button size="small" variant="quiet" onClick={onCancel}>
          {cancelLabel || words.cancel}
        </Button>
        {actions}
        <Button size="small" disabled={!isReady && !busy} busy={busy} onClick={onAdd}>
          {addLabel || words.addComment}
        </Button>
      </div>
    </div>
  );
});
