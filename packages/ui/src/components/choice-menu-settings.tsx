import { memo, type ReactElement, type ReactNode } from 'react';
import type { Off } from './closed-types.ts';
import { tell, type Loose } from './choice-menu-values.tsx';
import { given } from './given.ts';
import { AlertIcon } from './icons.tsx';
import { Segmented } from './segmented.tsx';
import { Switch } from './switch.tsx';

interface Several<Value extends string> {
  /** The name of the setting. */
  label: string;
  /** Two to four short choices. */
  options: readonly {
    value: Loose<Value>;
    label: string;
    /** It shows only while the choice is chosen. */
    icon?: ReactNode;
    /** The chosen words get the color of `attention`, for a choice that permits more. */
    tone?: 'attention' | undefined;
    disabled?: boolean | undefined;
  }[];
  value: Loose<Value> | undefined;
  /** Gets the value of the choice that the user took. */
  onValueChange: (value: Value) => void;
  /** One line that says what the chosen one does, or why one of them is off. */
  note?: ReactNode;
  /** What a person must know before the choice. */
  warning?: ReactNode;
}

type OnOff = {
  label: string;
  /** Quiet words after the name. The reason of a setting that is off takes their place. */
  detail?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
} & Off;

interface Fact {
  /** A quiet text. */
  text: ReactNode;
  /** One or two buttons with `variant="link"`, or links, at the end of the line. */
  actions?: ReactNode;
}

/** A setting for all options: a few choices with a line of words, a switch, or a text with links. */
export type ChoiceMenuSetting<Value extends string = never> = Several<Value> | OnOff | Fact;

/** The foot of the menu. A choice in the list does not draw it again, if the application gives the same array. */
export const ChoiceMenuSettings = memo(function ChoiceMenuSettings({
  id,
  settings,
  wide,
}: {
  id: string;
  settings: readonly ChoiceMenuSetting[];
  wide: boolean;
}): ReactElement {
  return (
    <div className="nd-cm-settings nd">
      {settings.map((setting, index) => {
        const name = `${id}setting${String(index)}`;
        return (
          <div key={name} className="nd-cm-setting nd">
            {'options' in setting ? (
              <Choice id={name} wide={wide} {...setting} />
            ) : 'checked' in setting ? (
              <Switch
                className={setting.disabled ? 'nd-cm-off nd' : undefined}
                checked={setting.checked}
                disabled={setting.disabled}
                onCheckedChange={setting.onCheckedChange}
              >
                <span className="nd-cm-label nd">{setting.label}</span>{' '}
                {setting.disabled && setting.reason ? setting.reason : setting.detail}
              </Switch>
            ) : (
              <div className="nd-cm-line nd">
                <span className="nd-part nd">{setting.text}</span>
                {given(setting.actions) ? <span className="nd-cm-actions nd">{setting.actions}</span> : null}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
});

function Choice({
  id,
  wide,
  label,
  options,
  value,
  onValueChange,
  note,
  warning,
}: Several<never> & { id: string; wide: boolean }): ReactElement {
  return (
    <>
      <div className="nd-cm-line nd">
        <span id={id} className="nd-cm-label nd">
          {label}
        </span>
        <Segmented
          wide={wide}
          aria-labelledby={id}
          options={options.map(({ value: key, label: text, icon, tone, disabled = false }) => ({
            value: key,
            disabled,
            label:
              key === value && (given(icon) || tone) ? (
                <span className="nd-cm-word nd" data-tone={tone}>
                  {icon}
                  {text}
                </span>
              ) : (
                text
              ),
          }))}
          // Without a value, it would keep the last one itself.
          value={value ?? ''}
          onValueChange={(next) => tell(onValueChange, next)}
        />
      </div>
      {given(note) ? <output className="nd-cm-note nd">{note}</output> : null}
      {given(warning) ? (
        <p className="nd-cm-warning nd">
          <AlertIcon />
          <span className="nd-part nd">{warning}</span>
        </p>
      ) : null}
    </>
  );
}
