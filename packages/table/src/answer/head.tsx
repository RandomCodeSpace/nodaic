import { ArrowDownIcon, ArrowUpIcon, ChevronDownIcon } from '@nodaic/ui';
import { icon } from '@nodaic/ui/internal';
import type { ComponentProps, ReactElement } from 'react';

export const FilterIcon = icon('FilterIcon', 'M2.5 4h11M4.5 8h7M6.5 12h3');
export const GroupIcon = icon('GroupIcon', 'M2.5 3.5h11M5.5 8h8M5.5 12.5h8');

/** What is active in a column. The icon of its head shows the first one. */
export interface Active {
  sort: 'ascending' | 'descending' | undefined;
  filter: boolean;
  group: boolean;
}

function iconOf({ sort, filter, group }: Active): ReactElement {
  if (sort) return sort === 'ascending' ? <ArrowUpIcon /> : <ArrowDownIcon />;
  if (filter) return <FilterIcon />;
  return group ? <GroupIcon /> : <ChevronDownIcon />;
}

interface HeadButtonProps extends Omit<ComponentProps<'button'>, 'className' | 'children' | 'type'> {
  label: string;
  active: Active;
}

/** The button in the head of a column. It is beside the text, in the space between two columns. */
export function HeadButton({ label, active, ...rest }: HeadButtonProps): ReactElement {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={label}
      title={label}
      {...rest}
      className="nd-answer-mark nd"
      data-active={active.sort || active.filter || active.group ? '' : undefined}
    >
      {iconOf(active)}
    </button>
  );
}
