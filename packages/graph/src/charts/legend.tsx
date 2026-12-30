import type { LegendMark } from './read.ts';
import { useState, type KeyboardEvent, type ReactElement } from 'react';

export interface ChartLegendProps {
  names: readonly string[];
  hidden: ReadonlySet<string>;
  colors: ReadonlyMap<string, string>;
  marks: ReadonlyMap<string, LegendMark>;
  label: string;
  onChange: (name: string, shown: boolean) => void;
}

/** The arrow keys go from name to name. The names are in rows, so all four keys do the same. */
function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const buttons = [...event.currentTarget.querySelectorAll('button')];
  const now = buttons.findIndex((button) => button === event.target);
  const ahead = getComputedStyle(event.currentTarget).direction === 'rtl' ? -1 : 1;
  const steps: Partial<Record<string, number>> = {
    ArrowRight: now + ahead,
    ArrowLeft: now - ahead,
    ArrowDown: now + 1,
    ArrowUp: now - 1,
    Home: 0,
    End: buttons.length - 1,
  };
  const next = steps[event.key];
  if (next === undefined || now < 0) return;
  event.preventDefault();
  buttons[next]?.focus();
}

/** The names of the series. A press hides one of them. All of them are one stop of the Tab key. */
export function ChartLegend({
  names,
  hidden,
  colors,
  marks,
  label,
  onChange,
}: ChartLegendProps): ReactElement {
  const [last, setLast] = useState('');
  const stop = names.includes(last) ? last : names[0];
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys come from the buttons in it
    <div
      className="nd-chart-legend nd"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` has a `legend` for its name
      role="group"
      aria-label={label}
      onKeyDown={onKeyDown}
    >
      {names.map((name) => {
        const shown = !hidden.has(name);
        return (
          <button
            key={name}
            type="button"
            className="nd-chart-key nd"
            aria-pressed={shown}
            title={name}
            tabIndex={name === stop ? 0 : -1}
            onFocus={() => {
              setLast(name);
            }}
            onClick={() => {
              onChange(name, !shown);
            }}
          >
            <span
              className="nd-chart-swatch nd"
              data-mark={marks.get(name)}
              ref={(element) => {
                element?.style.setProperty('--nd-chart-color', colors.get(name) ?? 'transparent');
              }}
            />
            <span className="nd-chart-name nd">{name}</span>
          </button>
        );
      })}
    </div>
  );
}
