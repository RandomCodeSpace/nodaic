import type { ReactElement } from 'react';
import { numberOf } from './json.ts';
import type { ChartData } from './types.ts';
import type { ChartWords } from './words.ts';

interface RowInputProps {
  chart: ChartData;
  selected: number | null;
  hidden: ReadonlySet<string>;
  words: ChartWords;
  onChange: (row: number) => void;
  /** The focus came, a key chooses a category now, or the focus went away. */
  onKeys: (state: 'here' | 'next' | 'gone') => void;
}

/** The arrow keys go from category to category. The drawing shows the numbers, and a screen reader says them. */
export function RowInput({ chart, selected, hidden, words, onChange, onKeys }: RowInputProps): ReactElement {
  const { categories, series } = chart;
  const row = Math.min(selected ?? 0, categories.length - 1);
  const format = new Intl.NumberFormat(words.numbers, { maximumSignificantDigits: 17 });
  const values = series
    .filter(({ name }) => !hidden.has(name))
    .map(({ name, values: all }) => {
      const value = numberOf(all[row]);
      return `${name} ${value === null ? '–' : format.format(value)}`;
    });
  return (
    <input
      type="range"
      className="nd-hidden nd-chart-row nd"
      aria-label={words.row}
      aria-valuetext={`${categories[row] ?? ''}: ${values.join(', ')}`}
      min={0}
      max={categories.length - 1}
      step={1}
      value={row}
      onKeyDown={(event) => {
        // Without a chosen category, the first key goes to the first one and not to the second one.
        if (selected !== null || !event.key.startsWith('Arrow')) return;
        event.preventDefault();
        onKeys('next');
        onChange(0);
      }}
      onFocus={() => onKeys('here')}
      onBlur={() => onKeys('gone')}
      onChange={(event) => {
        onKeys('next');
        onChange(event.currentTarget.valueAsNumber);
      }}
    />
  );
}
