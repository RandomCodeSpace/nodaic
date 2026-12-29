import { Button, Checkbox, Field, TextInput } from '@nodaic/ui';
import { useMemo, type ReactElement } from 'react';
import { isList, present } from './model.ts';
import { Popup } from './popup.tsx';
import type { TableWords } from './words.tsx';
import {
  nameOf,
  type CellValue,
  type ColumnFilter,
  type DataColumn,
  type FilterOption,
  type FilterValue,
} from './types.ts';

interface FiltersProps<Row> {
  columns: readonly DataColumn<Row>[];
  rows: readonly Row[];
  /** The rows are all rows, so the table can count them. */
  countable: boolean;
  filters: readonly ColumnFilter[];
  onChange: (filters: readonly ColumnFilter[]) => void;
  text: TableWords;
  locale: string;
}

/** The button with the controls for all filters. */
export function Filters<Row>({ filters, onChange, ...rest }: FiltersProps<Row>): ReactElement {
  const { columns, text, locale } = rest;
  const set = (key: string, value: FilterValue | undefined): void => {
    const others = filters.filter((filter) => filter.key !== key);
    onChange(value === undefined ? others : [...others, { key, value }]);
  };
  const count = filters.length > 0 ? new Intl.NumberFormat(locale).format(filters.length) : undefined;
  return (
    <Popup label={text.filters} count={count}>
      {columns.map((column) => (
        <FilterControl
          {...rest}
          key={column.key}
          column={column}
          value={filters.find((filter) => filter.key === column.key)?.value}
          onChange={(value) => {
            set(column.key, value);
          }}
        />
      ))}
      <Button
        disabled={filters.length === 0}
        onClick={() => {
          onChange([]);
        }}
      >
        {text.clearFilters}
      </Button>
    </Popup>
  );
}

interface ControlProps<Row> extends Omit<FiltersProps<Row>, 'filters' | 'onChange' | 'columns'> {
  column: DataColumn<Row>;
  value: FilterValue | undefined;
  onChange: (value: FilterValue | undefined) => void;
}

function FilterControl<Row>(props: ControlProps<Row>): ReactElement {
  const { column, value, onChange } = props;
  if (column.filter === 'choice') return <ChoiceFilter {...props} />;
  if (column.filter !== 'text') return <RangeFilter {...props} />;
  return (
    <Field label={nameOf(column)}>
      <TextInput
        autoComplete="off"
        value={typeof value === 'string' ? value : ''}
        onChange={(event) => {
          onChange(event.currentTarget.value || undefined);
        }}
      />
    </Field>
  );
}

function RangeFilter<Row>({ column, value, onChange, text }: ControlProps<Row>): ReactElement {
  const range = typeof value === 'object' && !isList(value) ? value : {};
  const numeric = column.filter === 'number';
  const set = (end: 'from' | 'to', typed: string): void => {
    const next = { ...range, [end]: typed === '' ? undefined : numeric ? Number(typed) : typed };
    onChange(next.from === undefined && next.to === undefined ? undefined : next);
  };
  return (
    <fieldset className="nd-data-filter nd">
      <legend className="nd-field-label nd">{nameOf(column)}</legend>
      <div className="nd-data-range nd">
        {(['from', 'to'] as const).map((end) => (
          <TextInput
            key={end}
            type={numeric ? 'number' : 'date'}
            step={numeric ? 'any' : undefined}
            aria-label={text[end]}
            placeholder={text[end]}
            value={range[end] ?? ''}
            onChange={(event) => {
              set(end, event.currentTarget.value);
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}

function ChoiceFilter<Row>(props: ControlProps<Row>): ReactElement {
  const { column, rows, countable, value, onChange, text, locale } = props;
  const choices = useMemo((): (FilterOption & { count?: number })[] => {
    // With a server, the rows are only one page, so a count of them is wrong.
    const options = column.options?.filter(
      (option, index, all) =>
        all.findIndex((other) => present(other.value) === present(option.value)) === index,
    );
    if (options && !countable) return options;
    const counts = new Map<CellValue, number>();
    for (const row of rows) {
      const item = present(column.value?.(row));
      counts.set(item, (counts.get(item) ?? 0) + 1);
    }
    if (options) {
      return options.map((option) =>
        Object.assign({}, option, { count: counts.get(present(option.value)) ?? 0 }),
      );
    }
    const { compare } = new Intl.Collator(locale, { numeric: true });
    return [...counts]
      .map(([item, count]) => ({ value: item, label: wordsFor(item, text), count }))
      .toSorted((a, b) => compare(String(a.value), String(b.value)));
  }, [rows, column, countable, locale, text]);
  const number = new Intl.NumberFormat(locale);
  const chosen = value !== undefined && isList(value) ? value : [];
  const has = (item: CellValue): boolean => chosen.some((other) => present(other) === present(item));
  return (
    <fieldset className="nd-data-filter nd">
      <legend className="nd-field-label nd">{nameOf(column)}</legend>
      <div className="nd-part nd">
        {choices.map(({ value: item, label, count }) => (
          <Checkbox
            key={`${typeof item} ${String(item)}`}
            checked={has(item)}
            detail={count === undefined ? undefined : number.format(count)}
            onCheckedChange={(on) => {
              const next = on
                ? [...chosen, item ?? null]
                : chosen.filter((other) => present(other) !== present(item));
              onChange(next.length > 0 ? next : undefined);
            }}
          >
            {label}
          </Checkbox>
        ))}
      </div>
    </fieldset>
  );
}

function wordsFor(value: CellValue, text: TableWords): string {
  if (typeof value === 'boolean') return value ? text.yes : text.no;
  return value === undefined || value === null ? text.noValue : String(value);
}
