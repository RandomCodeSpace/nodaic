import { ArrowDownIcon, ArrowUpIcon, CheckIcon, Checkbox, CopyIcon, Popover, TextInput } from '@nodaic/ui';
import type { ReactElement, ReactNode } from 'react';
import type { SortedColumn } from '../types.ts';
import { isNumeric } from '../values.ts';
import { choicesOf, filterFor, type Filter, type Lane, type ViewState } from './core.ts';
import { GroupIcon } from './head.tsx';
import type { AnswerWords } from './words.ts';
import type { TableWords } from '../words.tsx';

interface PanelProps {
  column: string;
  name: string;
  lane: Lane;
  state: ViewState;
  /** The keys of all groups. */
  groups: readonly string[];
  text: AnswerWords & TableWords;
  locale: string;
  open: boolean;
  trigger: ReactElement;
  onOpen: (open: boolean) => void;
  onChange: (change: Partial<ViewState>) => void;
  onCopy: (form: 'markdown' | 'sheet', button: HTMLElement) => void;
}

/** Sort, filter and group for one column, and the copy of the table. Only an open one is in the page. */
export function Panel(props: PanelProps): ReactElement {
  const { name, trigger, open, onOpen } = props;
  return (
    <Popover title={name} trigger={trigger} open={open} onOpenChange={onOpen} className="nd-answer-panel">
      <Content {...props} />
    </Popover>
  );
}

function Content({
  column,
  lane,
  state,
  groups,
  text,
  locale,
  onOpen,
  onChange,
  onCopy,
}: PanelProps): ReactElement {
  const choices = choicesOf(lane, locale);
  const sort = state.sort?.key === column ? state.sort.direction : undefined;
  const { kind } = lane.reader;
  const [ascending, descending] = isNumeric(kind)
    ? [text.numberAscending, text.numberDescending]
    : kind === 'date'
      ? [text.dateAscending, text.dateDescending]
      : [text.textAscending, text.textDescending];
  /** A choice with one press closes the panel, so that the table is visible. */
  const choose = (change: Partial<ViewState>): void => {
    onChange(change);
    onOpen(false);
  };
  const sortBy = (direction: SortedColumn['direction']): void => {
    choose({ sort: { key: column, direction } });
  };
  const grouped = state.group === column;
  return (
    <>
      <div className="nd-answer-items nd">
        <Item icon={<ArrowUpIcon />} on={sort === 'ascending'} onPress={() => sortBy('ascending')}>
          {ascending}
        </Item>
        <Item icon={<ArrowDownIcon />} on={sort === 'descending'} onPress={() => sortBy('descending')}>
          {descending}
        </Item>
        {sort ? <Item onPress={() => choose({ sort: undefined })}>{text.originalOrder}</Item> : null}
      </div>
      <FilterField
        lane={lane}
        choices={choices}
        filter={state.filters.get(column)}
        text={text}
        locale={locale}
        onChange={(filter) => {
          const filters = new Map(state.filters);
          if (filter) filters.set(column, filter);
          else filters.delete(column);
          onChange({ filters });
        }}
      />
      <div className="nd-answer-items nd">
        {grouped ? (
          <>
            {state.folded.size < groups.length ? (
              <Item icon={<GroupIcon />} onPress={() => choose({ folded: new Set(groups) })}>
                {text.foldAll}
              </Item>
            ) : null}
            {state.folded.size > 0 ? (
              <Item icon={<GroupIcon />} onPress={() => choose({ folded: new Set() })}>
                {text.unfoldAll}
              </Item>
            ) : null}
            <Item onPress={() => choose({ group: undefined, folded: new Set() })}>{text.ungroup}</Item>
          </>
        ) : null}
        {!grouped && choices.some((choice) => choice.count > 1 && choice.text !== '') ? (
          <Item icon={<GroupIcon />} onPress={() => choose({ group: column, folded: new Set() })}>
            {text.groupRows}
          </Item>
        ) : null}
        <Item icon={<CopyIcon />} onPress={(button) => onCopy('markdown', button)}>
          {text.copyMarkdown}
        </Item>
        <Item icon={<CopyIcon />} onPress={(button) => onCopy('sheet', button)}>
          {text.copySheet}
        </Item>
      </div>
    </>
  );
}

interface ItemProps {
  icon?: ReactElement;
  /** For an item that is one of a few choices. */
  on?: boolean;
  onPress: (button: HTMLElement) => void;
  children: ReactNode;
}

function Item({ icon, on, onPress, children }: ItemProps): ReactElement {
  return (
    <button
      type="button"
      className="nd-answer-item nd"
      aria-pressed={on}
      onClick={(event) => {
        onPress(event.currentTarget);
      }}
    >
      <span className="nd-answer-item-icon nd">{icon}</span>
      {children}
      {on ? <CheckIcon /> : null}
    </button>
  );
}

interface FilterFieldProps {
  lane: Lane;
  choices: ReturnType<typeof choicesOf>;
  filter: Filter | undefined;
  text: AnswerWords & TableWords;
  locale: string;
  onChange: (filter: Filter | undefined) => void;
}

function FilterField(props: FilterFieldProps): ReactElement {
  const { lane, choices, filter, text, locale, onChange } = props;
  const form = filterFor(lane, choices);
  if (form === 'choice') {
    const chosen = filter && 'values' in filter ? filter.values : [];
    const number = new Intl.NumberFormat(locale);
    return (
      <div role="group" aria-label={text.filter} className="nd-answer-choices nd">
        {choices.map(({ text: value, count }) => (
          <Checkbox
            key={value}
            checked={chosen.includes(value)}
            detail={number.format(count)}
            onCheckedChange={(on) => {
              const next = on ? [...chosen, value] : chosen.filter((other) => other !== value);
              onChange(next.length > 0 ? { values: next } : undefined);
            }}
          >
            {value || text.noValue}
          </Checkbox>
        ))}
      </div>
    );
  }
  if (form === 'text')
    return (
      <TextInput
        aria-label={text.contains}
        placeholder={text.contains}
        autoComplete="off"
        value={filter && 'text' in filter ? filter.text : ''}
        onChange={(event) => {
          const { value } = event.currentTarget;
          onChange(value === '' ? undefined : { text: value });
        }}
      />
    );
  const { kind, unit } = lane.reader;
  const range = filter && 'from' in filter ? filter : { from: '', to: '' };
  return (
    <div role="group" aria-label={text.filter} className="nd-answer-range nd">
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
            onChange={(event) => {
              const next = { ...range, [end]: event.currentTarget.value };
              onChange(next.from === '' && next.to === '' ? undefined : next);
            }}
          />
        );
      })}
    </div>
  );
}
