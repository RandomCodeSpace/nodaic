import { memo, useLayoutEffect, useRef, type ReactElement, type ReactNode, type RefObject } from 'react';
import type { ChoiceMenuGroup, ChoiceMenuOption } from './choice-menu.tsx';
import { ChoiceMenuCells, type ChoiceMenuValues } from './choice-menu-values.tsx';
import { given } from './given.ts';
import { CheckIcon } from './icons.tsx';
import { InfoMark } from './info-tip.tsx';
import { SearchInput } from './input.tsx';
import { useWords } from './words.tsx';

interface ListProps {
  id: string;
  label: string;
  searchLabel: string;
  field: RefObject<HTMLInputElement | null>;
  query: string;
  /** The words of the search, in small letters. */
  words: readonly string[];
  onQueryChange: (query: string) => void;
  groups: readonly ChoiceMenuGroup[];
  /** The places of the options that fit the search. */
  found: readonly number[];
  chosen: number;
  active: number | null;
  foot: ReactNode;
  /** In a sheet, the values stand below the chosen option. */
  sets: readonly ChoiceMenuValues[] | undefined;
}

/**
 * The search and the options. The search is a `combobox`: it keeps the focus, and says the option that the keys went to. In a
 * sheet there are controls between the options, which a `listbox` cannot have, so each option is a button there.
 */
export function ChoiceMenuList({
  id,
  label,
  searchLabel,
  field,
  query,
  words,
  onQueryChange,
  groups,
  found,
  chosen,
  active,
  foot,
  sets,
}: ListProps): ReactElement {
  const texts = useWords();
  const list = useRef<HTMLDivElement>(null);
  const listId = `${id}list`;
  const rowId = `${id}row`;
  const [first] = found;
  useLayoutEffect(() => {
    const box = list.current;
    if (!box || active === null) return;
    // The title above the first option must show too.
    if (active === first) box.scrollTop = 0;
    else box.querySelector(`[data-at="${String(active)}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, first]);
  const shown = new Set(found);
  // It stays the same text while the search has the same words, so a move draws two rows.
  const marked = words.join(' ');
  return (
    <div className="nd-cm-main nd">
      <SearchInput
        ref={field}
        label={searchLabel}
        placeholder={searchLabel}
        value={query}
        onChange={(event) => onQueryChange(event.currentTarget.value)}
        autoComplete="off"
        spellCheck={false}
        // An empty field has the direction of the page.
        dir={query === '' ? undefined : 'auto'}
        className="nd-cm-search nd"
        {...(sets
          ? undefined
          : {
              role: 'combobox',
              'aria-expanded': true,
              'aria-controls': listId,
              'aria-autocomplete': 'list',
              'aria-activedescendant': active === null ? undefined : `${rowId}${String(active)}`,
            })}
      />
      {/* It is always in the page, so a screen reader says a change of it. */}
      <output className="nd-cm-none nd">{found.length === 0 ? texts.noMatch : null}</output>
      <div
        ref={list}
        id={listId}
        role={sets ? 'group' : 'listbox'}
        aria-label={label}
        // Without it, Firefox stops at each box that scrolls.
        tabIndex={-1}
        className="nd-cm-list nd"
        data-sheet={sets ? '' : undefined}
      >
        {groups.map(({ label: title, hint, info, options }, group) => {
          const start = groups.slice(0, group).reduce((sum, before) => sum + before.options.length, 0);
          const rows = options.flatMap((option, index) => {
            const at = start + index;
            if (!shown.has(at)) return [];
            const row = (
              <Row
                key={option.value}
                id={rowId}
                at={at}
                option={option}
                chosen={at === chosen}
                // In a sheet, the keys go to the rows themselves.
                active={at === active && !sets}
                marked={marked}
                alone={sets !== undefined}
              />
            );
            return at === chosen && sets && (sets.length > 0 || given(option.note))
              ? [row, <ChoiceMenuCells key="values" id={id} option={option} sets={sets} />]
              : [row];
          });
          if (rows.length === 0 || !given(title)) return rows;
          const titleId = `${id}group${String(group)}`;
          const infoId = given(info) ? `${titleId}info` : undefined;
          return (
            <div
              key={titleId}
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a list box permits only this
              role="group"
              aria-labelledby={titleId}
              aria-describedby={infoId}
              className="nd-part nd"
            >
              <div
                id={infoId ? undefined : titleId}
                role="presentation"
                className="nd-cm-group nd"
                data-info={infoId === undefined ? undefined : ''}
              >
                <span id={infoId ? titleId : undefined} className="nd-cm-group-name nd">
                  {title}
                </span>
                {infoId ? (
                  // A list box can have no button. A screen reader gets the text with the group.
                  <InfoMark
                    nameId={titleId}
                    textId={infoId}
                    {...(sets ? undefined : { 'aria-hidden': true, tabIndex: -1 })}
                  >
                    {info}
                  </InfoMark>
                ) : null}
                {given(hint) ? <span className="nd-part nd">{hint}</span> : null}
              </div>
              {rows}
            </div>
          );
        })}
      </div>
      {given(foot) ? <div className="nd-cm-foot nd">{foot}</div> : null}
    </div>
  );
}

interface RowProps {
  id: string;
  at: number;
  option: ChoiceMenuOption;
  chosen: boolean;
  active: boolean;
  /** The words that get a line below them. */
  marked: string;
  /** It is a button of its own. */
  alone: boolean;
}

/** A choice draws two rows, also in a long list. */
const Row = memo(function Row({
  id,
  at,
  option: { label, icon, mark, hint, disabled = false, reason },
  chosen,
  active,
  marked,
  alone,
}: RowProps): ReactElement {
  const words = disabled && reason ? reason : hint;
  return (
    <div
      id={`${id}${String(at)}`}
      {...(alone
        ? { role: 'button', 'aria-pressed': chosen, tabIndex: 0 }
        : { role: 'option', 'aria-selected': chosen })}
      aria-disabled={disabled || undefined}
      className="nd-cm-row nd"
      data-at={at}
      data-on={chosen ? '' : undefined}
      data-active={active ? '' : undefined}
    >
      {given(icon) ? <span className="nd-cm-icon nd">{icon}</span> : null}
      <span className="nd-cm-name nd">{marked === '' ? label : <Marked words={marked}>{label}</Marked>}</span>
      {given(mark) ? <span className="nd-cm-mark nd">{mark}</span> : null}
      {given(words) ? <span className="nd-cm-hint nd">{words}</span> : null}
      {chosen ? <CheckIcon className="nd-cm-check nd" /> : null}
    </div>
  );
});

/** The name, with a line below what the search found. */
function Marked({ words, children }: { words: string; children: string }): ReactElement {
  const all = words
    .split(' ')
    // A long word goes first, so that a short one does not cut it.
    .toSorted((a, b) => b.length - a.length)
    .map((word) => word.replaceAll(/[$()*+.?[\\\]^{|}]/g, String.raw`\$&`));
  return (
    <>
      {/* With one group in the expression, each second part is a word of the search. */}
      {children.split(new RegExp(`(${all.join('|')})`, 'giu')).map((part, index) =>
        index % 2 === 0 ? (
          part
        ) : (
          // The parts of one name never change their order.
          // oxlint-disable-next-line react/no-array-index-key
          <u key={index} className="nd-cm-hit nd">
            {part}
          </u>
        ),
      )}
    </>
  );
}
