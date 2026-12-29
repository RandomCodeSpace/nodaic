import { Checkbox } from '@nodaic/ui';
import type { ReactElement } from 'react';
import { Popup } from './popup.tsx';
import type { TableWords } from './words.tsx';
import { nameOf, type DataColumn } from './types.ts';

interface ColumnMenuProps<Row> {
  columns: readonly DataColumn<Row>[];
  hidden: readonly string[];
  onChange: (hidden: readonly string[]) => void;
  text: TableWords;
}

/** The button that shows and hides columns. */
export function ColumnMenu<Row>({ columns, hidden, onChange, text }: ColumnMenuProps<Row>): ReactElement {
  return (
    <Popup label={text.columns}>
      <div className="nd-data-choices">
        {columns.map((column, index) => (
          <Checkbox
            key={column.key}
            disabled={index === 0}
            checked={index === 0 || !hidden.includes(column.key)}
            onCheckedChange={(on) => {
              onChange(on ? hidden.filter((key) => key !== column.key) : [...hidden, column.key]);
            }}
          >
            {nameOf(column)}
          </Checkbox>
        ))}
      </div>
    </Popup>
  );
}
