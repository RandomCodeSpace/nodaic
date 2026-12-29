import {
  ArrowDownIcon,
  ArrowUpIcon,
  CopyIcon,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuItem,
  MenuRadioGroup,
  MenuSeparator,
  TextInput,
} from '@nodaic/ui';
import type { KeyboardEvent, ReactElement } from 'react';
import { isNumeric } from '../values.ts';
import type { TableWords } from '../words.tsx';
import { choicesOf, filterFor, type Filter, type Lane, type ViewState } from './core.ts';
import { GroupIcon } from './head.tsx';
import type { AnswerWords } from './words.ts';

interface HeadMenuProps {
  /** The key of the column. */
  column: string;
  lane: Lane;
  state: ViewState;
  /** The keys of all groups. */
  groups: readonly string[];
  text: AnswerWords & TableWords;
  locale: string;
  onChange: (change: Partial<ViewState>) => void;
  onClose: () => void;
  onCopy: (form: 'markdown' | 'sheet') => void;
}

const orders = ['ascending', 'descending', 'original'] as const;

/** Sort, filter and group for one column, and the copy of the table. */
export function HeadMenu(props: HeadMenuProps): ReactElement {
  const { column, lane, state, groups, text, locale, onChange, onCopy } = props;
  const choices = choicesOf(lane, locale);
  const { kind } = lane.reader;
  const [ascending, descending] = isNumeric(kind)
    ? [text.numberAscending, text.numberDescending]
    : kind === 'date'
      ? [text.dateAscending, text.dateDescending]
      : [text.textAscending, text.textDescending];
  const labels = { ascending, descending, original: text.originalOrder };
  const icons = { ascending: <ArrowUpIcon />, descending: <ArrowDownIcon />, original: ' ' };
  const grouped = state.group === column;
  return (
    <>
      <MenuRadioGroup
        label={text.sort}
        closeOnChoice
        value={state.sort?.key === column ? state.sort.direction : 'original'}
        onValueChange={(direction) => {
          onChange({ sort: direction === 'original' ? undefined : { key: column, direction } });
        }}
        options={orders.map((value) => ({ value, label: labels[value], icon: icons[value] }))}
      />
      <MenuSeparator />
      <FilterPart {...props} choices={choices} />
      <MenuSeparator />
      {grouped ? (
        <>
          {state.folded.size < groups.length ? (
            <MenuItem icon={<GroupIcon />} onClick={() => onChange({ folded: new Set(groups) })}>
              {text.foldAll}
            </MenuItem>
          ) : null}
          {state.folded.size > 0 ? (
            <MenuItem icon={<GroupIcon />} onClick={() => onChange({ folded: new Set() })}>
              {text.unfoldAll}
            </MenuItem>
          ) : null}
          <MenuItem icon=" " onClick={() => onChange({ group: undefined, folded: new Set() })}>
            {text.ungroup}
          </MenuItem>
        </>
      ) : null}
      {!grouped && choices.some(({ count, text: value }) => count > 1 && value !== '') ? (
        <MenuItem icon={<GroupIcon />} onClick={() => onChange({ group: column, folded: new Set() })}>
          {text.groupRows}
        </MenuItem>
      ) : null}
      <MenuItem icon={<CopyIcon />} onClick={() => onCopy('markdown')}>
        {text.copyMarkdown}
      </MenuItem>
      <MenuItem icon={<CopyIcon />} onClick={() => onCopy('sheet')}>
        {text.copySheet}
      </MenuItem>
    </>
  );
}

function FilterPart({
  column,
  lane,
  state,
  text,
  locale,
  onChange,
  onClose,
  choices,
}: HeadMenuProps & { choices: ReturnType<typeof choicesOf> }): ReactElement {
  const filter = state.filters.get(column);
  const set = (next: Filter | undefined): void => {
    const filters = new Map(state.filters);
    if (next) filters.set(column, next);
    else filters.delete(column);
    onChange({ filters });
  };
  const form = filterFor(lane, choices);
  if (form === 'choice') {
    const chosen = filter && 'values' in filter ? filter.values : [];
    const number = new Intl.NumberFormat(locale);
    return (
      <MenuGroup label={text.filter}>
        {choices.map(({ text: value, count }) => (
          <MenuCheckboxItem
            key={value}
            checked={chosen.includes(value)}
            hint={number.format(count)}
            onCheckedChange={(on) => {
              const next = on ? [...chosen, value] : chosen.filter((other) => other !== value);
              set(next.length > 0 ? { values: next } : undefined);
            }}
          >
            {value || text.noValue}
          </MenuCheckboxItem>
        ))}
      </MenuGroup>
    );
  }
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    // The focus goes back to the button in the head, and the rest of this press would open the menu again.
    event.preventDefault();
    onClose();
  };
  if (form === 'text')
    return (
      <MenuContent label={text.filter}>
        <TextInput
          aria-label={text.contains}
          placeholder={text.contains}
          autoComplete="off"
          value={filter && 'text' in filter ? filter.text : ''}
          onKeyDown={onKeyDown}
          onChange={(event) => {
            const { value } = event.currentTarget;
            set(value === '' ? undefined : { text: value });
          }}
        />
      </MenuContent>
    );
  const { kind, unit } = lane.reader;
  const range = filter && 'from' in filter ? filter : { from: '', to: '' };
  return (
    <MenuContent label={text.filter}>
      <div className="nd-answer-range nd">
        {(['from', 'to'] as const).map((end) => {
          const label = unit === '' ? text[end] : `${text[end]} (${unit})`;
          return (
            <TextInput
              key={end}
              type={kind === 'date' ? 'date' : 'text'}
              inputMode={kind === 'date' ? undefined : 'decimal'}
              aria-label={label}
              placeholder={label}
              autoComplete="off"
              value={range[end]}
              onKeyDown={onKeyDown}
              onChange={(event) => {
                const next = { ...range, [end]: event.currentTarget.value };
                set(next.from === '' && next.to === '' ? undefined : next);
              }}
            />
          );
        })}
      </div>
    </MenuContent>
  );
}
