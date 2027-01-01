'use client';

import {
  memo,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { AnswerLine, useSaidAnswer, type Answer } from './answer.tsx';
import type { Checked, Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { FieldContext, useFieldNames } from './field-context.ts';
import { given } from './given.ts';
import { Explained, InfoAfter } from './info-tip.tsx';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import { cancelOnEscape, KeepButton, QuestionText, type RowQuestion } from './question.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

interface SettingBase<Heading extends ReactNode> extends Omit<
  NativeProps<'div'>,
  'id' | 'title' | 'children'
> {
  /** The name of the setting, and of its control. */
  title: Title<Heading>;
  icon?: ReactElement | undefined;
  /** What it does, or a fact that changes, in one line. */
  help?: ReactNode;
  /** What the title means, in the tip of a small "i" after it. A screen reader says it with the control. */
  info?: ReactNode;
  /** The complete rule. A press on "More" opens it below the help. */
  more?: ReactNode;
  /** What happened to the last change. `null` keeps the room for it, so that no answer moves another row. A reason has a line of its own, and in a narrow place each answer. */
  answer?: Answer | null | undefined;
  /** It asks in its own place, before it does something that a person cannot take back. */
  question?: RowQuestion | null | undefined;
  /** It is on and can do harm, so the row has the ground of a warning. */
  risk?: boolean;
}

const settingRow = '.nd-setting';
const groupHead = '.nd-settings-head';

/** Most settings are on or off. For another one, give the control as the child: it gets the title as its name. */
type SettingControl =
  | {
      children: ReactNode;
      checked?: never;
      defaultChecked?: never;
      onCheckedChange?: never;
      disabled?: never;
    }
  | (Checked & { children?: never; disabled?: boolean | undefined });

export type SettingProps<Heading extends ReactNode = ReactNode> = SettingBase<Heading> & SettingControl;

interface SettingSwitchProps {
  id: string;
  labelId: string;
  describedBy: string;
  busy: boolean;
  disabled: boolean;
  checked: boolean | undefined;
  defaultChecked: boolean | undefined;
  onChange: (on: boolean) => void;
}

/**
 * React writes the name and the type of an input again each time that it draws the input. In a page with many settings, a
 * change of one must not do that to all others.
 */
const SettingSwitch = memo(function SettingSwitch({
  id,
  labelId,
  describedBy,
  busy,
  disabled,
  checked,
  defaultChecked,
  onChange,
}: SettingSwitchProps): ReactElement {
  return (
    <input
      id={id}
      type="checkbox"
      // oxlint-disable-next-line jsx-a11y/role-has-required-aria-props -- the browser gives the state of a checkbox
      role="switch"
      className="nd-switch nd"
      aria-labelledby={labelId}
      aria-describedby={describedBy || undefined}
      aria-busy={busy || undefined}
      disabled={disabled}
      {...(checked === undefined ? { defaultChecked } : { checked })}
      onChange={(event) => onChange(event.currentTarget.checked)}
    />
  );
});

/** One setting: its name, one line about it, and the control at the end. Put it in a `SettingGroup`. */
export const Setting = withRef(function Setting<Heading extends ReactNode>(
  {
    title,
    icon,
    help,
    info,
    more,
    answer,
    question,
    risk = false,
    children,
    checked,
    defaultChecked,
    onCheckedChange,
    disabled,
    onKeyDown,
    className,
    ...rest
  }: SettingProps<Heading>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useWords();
  const [open, setOpen] = useState(false);
  const control = useRef<HTMLElement | null>(null);
  const cell = useCallback((element: HTMLElement | null): void => {
    control.current = element;
  }, []);
  const label = useRef<HTMLLabelElement>(null);
  useSaidAnswer(answer, label);
  const id = useId();
  const helpId = `${id}help`;
  const answerId = `${id}answer`;
  const infoId = given(info) ? `${id}info` : '';
  // The reason must also be there for a person who comes back to the control later.
  const lasts = answer?.kind === 'refused' || answer?.kind === 'locked';
  const ends = answer && !question && !lasts;
  const { controlId, field } = useFieldNames(
    id,
    [help ? helpId : '', lasts ? answerId : '', infoId].filter(Boolean).join(' '),
    false,
  );
  const latest = useRef(onCheckedChange);
  useEffect(() => {
    latest.current = onCheckedChange;
  });
  const change = useCallback((on: boolean): void => latest.current?.(on), []);
  const hasMore = given(more);
  const text = (
    <label
      ref={label}
      id={field.labelId}
      className={infoId ? 'nd-part nd' : 'nd-setting-title nd'}
      htmlFor={controlId || undefined}
    >
      {title}
    </label>
  );
  const name = infoId ? (
    <div className="nd-setting-title nd">
      {text}
      <InfoAfter nameId={field.labelId} textId={infoId}>
        {info}
      </InfoAfter>
    </div>
  ) : (
    text
  );
  const reply =
    answer && !question ? (
      <AnswerLine answer={answer} id={answerId} labelId={field.labelId} control={control} />
    ) : null;
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- Escape is the safe answer of its buttons
    <div
      {...rest}
      ref={ref}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (question) cancelOnEscape(event, question.onCancel);
      }}
      className={cx('nd-setting', className)}
      data-asks={question ? '' : undefined}
      data-icon={icon ? '' : undefined}
      data-help={help ? (hasMore ? 'more' : '') : undefined}
      data-risk={risk ? '' : undefined}
      data-wide={children === undefined ? undefined : ''}
    >
      {icon}
      {answer === undefined ? (
        name
      ) : (
        // The room for "Saved" is there before the first answer, so that no row changes its height.
        <div className="nd-setting-line nd" data-room={ends ? undefined : words.saved + words.undo}>
          {name}
          {ends ? reply : null}
        </div>
      )}
      {help ? (
        <div id={hasMore ? undefined : helpId} className="nd-setting-help nd">
          {hasMore ? (
            <>
              <span id={helpId} className="nd-part nd">
                {help}
              </span>
              {/* A wide space, and no margin: "More" can also start a new line. */ '\u2002'}
              <button
                id={`${id}more`}
                type="button"
                // Safari gives the focus to a button after a click only with this.
                tabIndex={0}
                className="nd-setting-more nd"
                aria-expanded={open}
                aria-labelledby={`${id}more ${field.labelId}`}
                onClick={() => setOpen(!open)}
              >
                {open ? words.showLess : words.showRest}
              </button>
            </>
          ) : (
            help
          )}
        </div>
      ) : null}
      {ends ? null : reply}
      {children === undefined && !question ? (
        // The parts of a `Switch`. The cell is its label, so a page with many settings has fewer elements.
        <label ref={cell} className="nd-setting-control nd" htmlFor={id} data-switch="">
          <SettingSwitch
            id={id}
            labelId={field.labelId}
            describedBy={field.describedBy}
            busy={answer?.kind === 'saving'}
            disabled={disabled === true || answer?.kind === 'locked'}
            checked={checked}
            defaultChecked={defaultChecked}
            onChange={change}
          />
        </label>
      ) : (
        <div ref={cell} className="nd-setting-control nd">
          {question ? (
            <KeepButton question={question} row={settingRow} />
          ) : (
            <FieldContext.Provider value={field}>{children}</FieldContext.Provider>
          )}
        </div>
      )}
      {open && hasMore ? <div className="nd-setting-rest nd-flow nd">{more}</div> : null}
      {question ? <QuestionText question={question} /> : null}
    </div>
  );
});

export interface SettingGroupProps extends Omit<NativeProps<'div'>, 'title'> {
  title?: string | undefined;
  icon?: ReactElement | undefined;
  /** What the title means, in the tip of a small "i" after it. */
  info?: ReactNode;
  /** A quiet text after the title. */
  detail?: ReactNode;
  /** Things at the end of the title line, for example a button or a count. Without room there, they stand below the title. */
  aside?: ReactNode;
  /** It asks about all settings of the group in the place of the title line. The safe button takes the place of `aside`. */
  question?: RowQuestion | null | undefined;
  /** These settings can do harm. They have a frame, so a person sees them as one thing. */
  risk?: boolean;
  /** The place of the title in the outline of the page. */
  level?: 2 | 3 | 4 | 5 | 6;
}

/**
 * Settings that belong together. It asks for the width of its own place, and not for the one of the window. Without a title, in
 * another group, its settings belong to the one above them.
 */
export const SettingGroup = withRef(function SettingGroup(
  {
    title,
    icon,
    info,
    detail,
    aside,
    question,
    risk = false,
    level = 2,
    className,
    children,
    ...rest
  }: SettingGroupProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const Level = `h${oneOf(level, [2, 3, 4, 5, 6] as const, 2)}` as const;
  // A screen reader says nothing for a group without a name. A fieldset has a legend, which cannot stand in a line.
  const isNamed = Boolean(title || rest['aria-label'] || rest['aria-labelledby']);
  const infoId = title && given(info) ? `${id}info` : undefined;
  const hasHead = Boolean(title) || given(detail) || given(aside) || Boolean(question);
  return (
    <div
      role={isNamed ? 'group' : undefined}
      aria-labelledby={title ? id : undefined}
      aria-describedby={infoId}
      {...rest}
      ref={ref}
      className={cx('nd-settings', className)}
      data-risk={risk ? '' : undefined}
      data-below={hasHead ? undefined : ''}
    >
      {hasHead ? (
        // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- Escape is the safe answer of its buttons
        <div
          className="nd-settings-head nd"
          data-asks={question ? '' : undefined}
          data-info={infoId ? '' : undefined}
          onKeyDown={question ? (event) => cancelOnEscape(event, question.onCancel) : undefined}
        >
          {icon}
          {title ? (
            <Level
              id={infoId ? undefined : id}
              aria-labelledby={infoId ? id : undefined}
              className="nd-settings-title nd"
            >
              {infoId ? (
                <Explained id={id} textId={infoId} info={info}>
                  {title}
                </Explained>
              ) : (
                title
              )}
            </Level>
          ) : null}
          <div className="nd-settings-detail nd">{detail}</div>
          {given(aside) || question ? (
            <div className="nd-settings-aside nd">
              {question ? <KeepButton question={question} row={groupHead} /> : aside}
            </div>
          ) : null}
          {question ? <QuestionText question={question} /> : null}
        </div>
      ) : null}
      {children}
    </div>
  );
});
