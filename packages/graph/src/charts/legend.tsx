import type { ReactElement } from 'react';

export interface ChartLegendProps {
  names: readonly string[];
  hidden: ReadonlySet<string>;
  colors: ReadonlyMap<string, string>;
  label: string;
  onChange: (name: string, shown: boolean) => void;
}

/** The names of the series. A press hides one of them. */
export function ChartLegend({ names, hidden, colors, label, onChange }: ChartLegendProps): ReactElement {
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` has a `legend` for its name
    <div className="nd-chart-legend nd" role="group" aria-label={label}>
      {names.map((name) => {
        const shown = !hidden.has(name);
        return (
          <button
            key={name}
            type="button"
            className="nd-chart-key nd"
            aria-pressed={shown}
            title={name}
            onClick={() => {
              onChange(name, !shown);
            }}
          >
            <span
              className="nd-chart-swatch nd"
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
