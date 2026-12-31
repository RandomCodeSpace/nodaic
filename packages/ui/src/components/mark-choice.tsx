import type { ForwardedRef, KeyboardEvent, ReactElement, ReactNode } from 'react';
import type { Valued } from './closed-types.ts';
import { ChoiceGroup, type ChoiceGroupBase } from './radio-group.tsx';
import { withRef } from './with-ref.ts';

interface MarkOption<Value extends string> {
  value: Value;
  /** A screen reader reads it, and it shows at the pointer. */
  label: string;
  disabled?: boolean | undefined;
  /** What stands in the cell. */
  face: ReactNode;
}

type MarkChoiceProps<Value extends string> = Omit<ChoiceGroupBase<Value>, 'options'> &
  Valued<NoInfer<Value>> & { options: readonly MarkOption<Value>[]; listClass?: string };

/** The next one in the direction of the key. The browser itself knows only one direction, and not the lines of a grid. */
function nextOf(
  radios: readonly HTMLInputElement[],
  from: HTMLInputElement,
  key: string,
): HTMLInputElement | undefined {
  const at = radios.indexOf(from);
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const forward = (key === 'ArrowRight') === (getComputedStyle(from).direction === 'ltr');
    return radios[(at + (forward ? 1 : -1) + radios.length) % radios.length];
  }
  const own = from.getBoundingClientRect();
  const down = key === 'ArrowDown';
  const places = radios
    .map((radio) => ({ radio, box: radio.getBoundingClientRect() }))
    .filter(({ box }) => (down ? box.top >= own.bottom - 1 : box.bottom <= own.top + 1));
  // Lines first, and in the nearest line the place above or below.
  const away = ({ box }: { box: DOMRect }): number =>
    Math.abs(box.top - own.top) * 1000 + Math.abs(box.left - own.left);
  return places.toSorted((first, second) => away(first) - away(second))[0]?.radio;
}

function choose(event: KeyboardEvent<HTMLElement>): void {
  if (!event.key.startsWith('Arrow') || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
    return;
  if (event.defaultPrevented || !(event.target instanceof HTMLInputElement)) return;
  event.preventDefault();
  const radios = [...event.currentTarget.querySelectorAll<HTMLInputElement>('input:enabled')];
  const next = nextOf(radios, event.target, event.key);
  next?.focus();
  next?.click();
}

/** What `ColorChoice` and `IconChoice` share: radio buttons that are cells, with a line around the chosen one. */
export const MarkChoice = withRef(function MarkChoice<Value extends string>(
  { options, onKeyDown, ...rest }: MarkChoiceProps<Value>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <ChoiceGroup
      {...rest}
      ref={ref}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        choose(event);
      }}
      optionClass="nd-mark-option nd"
      inputClass="nd-mark-radio nd"
      options={options.map(({ value, label, disabled, face }) => ({
        value,
        disabled,
        label: (
          <span className="nd-mark nd" title={label}>
            {face}
            <span className="nd-hidden nd">{label}</span>
          </span>
        ),
      }))}
    />
  );
});
