import {
  FilterIcon,
  GroupIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  type MenuButton,
} from '@nodaic/ui';
import type { ReactElement } from 'react';
import { headButton, moveInHeads } from '../head-keys.ts';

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

interface HeadButtonProps {
  label: string;
  active: Active;
  /** What joins it with the menu. */
  button: MenuButton;
  /** It is the one stop of all heads for the Tab key. */
  stop: boolean;
  onFocus: () => void;
}

/** The button in the head of a column. It is beside the text, in the space between two columns. */
export function HeadButton({ label, active, button, stop, onFocus }: HeadButtonProps): ReactElement {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...button}
      {...headButton}
      tabIndex={stop ? 0 : -1}
      onFocus={onFocus}
      onKeyDown={moveInHeads}
      className="nd-answer-mark nd"
      data-active={active.sort || active.filter || active.group ? '' : undefined}
    >
      {iconOf(active)}
    </button>
  );
}
