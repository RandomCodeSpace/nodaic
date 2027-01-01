import type { ReactElement, ReactNode } from 'react';
import type { ChoiceMenuOption } from './choice-menu.tsx';
import type { Off } from './closed-types.ts';
import { given } from './given.ts';
import { CheckIcon, LockIcon } from './icons.tsx';
import { InfoMark } from './info-tip.tsx';
import { Segmented } from './segmented.tsx';

/**
 * One list has values of different types. So without its own type, a value takes each function that gets one of its options,
 * for example the one of `useState`.
 */
export type Loose<Value extends string> = [Value] extends [never] ? string : Value;

/** One value that belongs to an option, for example the paper of a printer. `ChoiceMenuValues<Paper>` checks its type. */
export interface ChoiceMenuValues<Value extends string = never> {
  /** The name of the value, above its choices. */
  label: string;
  /** What the value is for, in the tip of a small "i" after its name. */
  info?: ReactNode;
  options: readonly ({
    value: Loose<Value>;
    label: string;
    /** Quiet words at the end, for example "Default". The reason of a choice that is off takes their place. */
    hint?: ReactNode;
  } & Off)[];
  value: Loose<Value> | undefined;
  /** Gets the value of the choice that the user took. */
  onValueChange: (value: Value) => void;
}

/** The value comes from the options, so the function of the application knows it. */
export function tell(change: (value: never) => void, value: string): void {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see `Loose`
  change(value as never);
}

/** So many letters of a name and its reason stand in one line beside the list, and so many of a reason below its name. */
const inLine = 23;
const inRow = 28;

/** The lines of a reason that is too long for the end of the line of its name. The name never gets shorter for it. */
export function reasonLines({ label, disabled, reason }: ChoiceMenuValues['options'][number]): number {
  return disabled && reason && label.length + reason.length > inLine ? Math.ceil(reason.length / inRow) : 0;
}

/**
 * True if the name of a value stands above its choices in a sheet, because a word of a choice would be cut beside it. All values
 * of an option do the same. At 360 px, the choices have 234 px beside a name, and 210 px beside a name with a mark. All of
 * them are as wide as the longest one: 26 px and at most 7.5 px for each letter.
 */
export function standsAbove(sets: readonly ChoiceMenuValues[]): boolean {
  return sets.some(({ info, options }) => {
    const longest = Math.max(...options.map(({ label }) => label.length));
    return options.length * (26 + longest * 7.5) > (given(info) ? 210 : 234);
  });
}

export const hasMarks = (sets: readonly ChoiceMenuValues[]): boolean => sets.some(({ info }) => given(info));

interface ValuesProps {
  id: string;
  /** The chosen option of the list. */
  option: ChoiceMenuOption | undefined;
  sets: readonly ChoiceMenuValues[];
}

/** The values of the chosen option, beside the list. Each one is a `listbox`, because a move must not choose. */
export function ChoiceMenuSide({ id, option, sets }: ValuesProps): ReactElement {
  const name = option?.label;
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` is for form controls
    <div role="group" aria-label={name} tabIndex={-1} className="nd-cm-side nd">
      {sets.map(({ label, info, options, value }, set) => {
        const titleId = `${id}set${String(set)}`;
        const chosen = options.findIndex((one) => one.value === value);
        const stop = chosen < 0 ? options.findIndex((one) => !one.disabled) : chosen;
        return (
          <div key={label} className="nd-cm-set nd">
            <div className="nd-cm-title nd" data-info={given(info) ? '' : undefined}>
              <span id={titleId} className="nd-cm-label nd">
                {label}
              </span>
              {given(info) ? (
                <InfoMark nameId={titleId} textId={`${titleId}info`}>
                  {info}
                </InfoMark>
              ) : null}
              {set === 0 ? (
                <span className="nd-cm-of nd" aria-hidden="true">
                  {name}
                </span>
              ) : null}
            </div>
            {/* A list box can have no button, so the title is before it. */}
            <div
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `select` cannot have this content
              role="listbox"
              aria-labelledby={titleId}
              aria-describedby={given(info) ? `${titleId}info` : undefined}
              className="nd-part nd"
            >
              {options.map((one, at) => {
                const { value: key, label: text, hint, disabled = false, reason } = one;
                const words = disabled && reason ? reason : hint;
                return (
                  <div
                    key={key}
                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an `option` cannot have this content
                    role="option"
                    aria-selected={at === chosen}
                    aria-disabled={disabled || undefined}
                    tabIndex={at === stop ? 0 : -1}
                    className="nd-cm-row nd"
                    data-set={set}
                    data-at={at}
                    data-on={at === chosen ? '' : undefined}
                    data-long={reasonLines(one) > 0 ? '' : undefined}
                  >
                    {disabled ? <LockIcon className="nd-cm-lock nd" /> : null}
                    <span className="nd-cm-name nd">{text}</span>
                    {given(words) ? <span className="nd-cm-hint nd">{words}</span> : null}
                    {at === chosen ? <CheckIcon className="nd-cm-check nd" /> : null}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      {sets.length === 0 && name ? (
        <div className="nd-cm-title nd">
          <span className="nd-cm-label nd">{name}</span>
        </div>
      ) : null}
      {given(option?.note) ? <p className="nd-cm-note nd">{option?.note}</p> : null}
    </div>
  );
}

/** The same values on a phone, as cells below the option. */
export function ChoiceMenuCells({ id, sets, option }: ValuesProps): ReactElement {
  return (
    <div
      className="nd-cm-cells nd"
      data-above={standsAbove(sets) ? '' : undefined}
      data-info={hasMarks(sets) ? '' : undefined}
    >
      {sets.map(({ label, info, options, value, onValueChange }, set) => {
        const titleId = `${id}set${String(set)}`;
        const off = options.filter(({ disabled, reason }) => disabled && reason);
        return (
          <div key={label} className="nd-cm-cell nd">
            <span id={titleId} className="nd-cm-cell-name nd">
              {label}
            </span>
            {given(info) ? <InfoMark nameId={titleId}>{info}</InfoMark> : null}
            <Segmented
              wide
              aria-labelledby={titleId}
              options={options}
              // Without a value, it would keep the last one itself.
              value={value ?? ''}
              onValueChange={(next) => tell(onValueChange, next)}
            />
            {off.map(({ value: key, label: text, reason }) => (
              <p key={key} className="nd-cm-note nd">
                {text}: {reason}
              </p>
            ))}
          </div>
        );
      })}
      {given(option?.note) ? <p className="nd-cm-note nd">{option?.note}</p> : null}
    </div>
  );
}
