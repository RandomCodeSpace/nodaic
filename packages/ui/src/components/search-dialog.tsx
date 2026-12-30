'use client';

import { Dialog } from '@base-ui/react/dialog';
import { useRef, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { ChoiceList, type Choice, type ChoiceHint } from './choice-list.tsx';
import { CloseWord } from './close-button.tsx';
import type { Name, OpenableWindow } from './closed-types.ts';
import { cx } from './cx.ts';
import { SearchIcon } from './icons.tsx';
import { KeyHints } from './key-hints.tsx';
import type { NativeProps } from './native-props.ts';
import type { Closing, FinalFocus, Part } from './popup.ts';
import { ScrollBody } from './scroll-body.tsx';
import { useWindow, Window } from './window.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

interface SearchDialogBase<Value extends string, Label extends string, Own extends string> extends Omit<
  NativeProps<'div'>,
  'title' | 'children' | 'aria-label'
> {
  /** The name of the window, for a screen reader. Without `fieldLabel`, the field has it too. */
  label: Name<Own>;
  /** The name of the field, if it is not the one of the window, for example "Search in projects". */
  fieldLabel?: string;
  placeholder?: string;
  /** The text in the field. The application looks for it and gives new `options`. */
  query: string;
  onQueryChange: (query: string) => void;
  /** The rows. `group` puts them below a title. */
  options: readonly Choice<Value, Label>[];
  /** The row that is highlighted and in view before the user moves or writes. Without it, this is the first row. */
  start?: NoInfer<Value> | undefined;
  /** The present choice. It has a check mark. */
  current?: NoInfer<Value> | undefined;
  /** The user takes a row. The window closes first. */
  onTake: (value: Value) => void;
  /** The highlighted row changed. It is `null` without rows. */
  onHighlight?: ((value: Value | null) => void) | undefined;
  /** Something between the field and the rows, for example a filter. */
  tools?: ReactNode;
  /** A line above the rows, for example "3 results". A screen reader says a change of it. */
  title?: ReactNode;
  detailPlace?: 'beside' | 'below';
  /** The application looks for rows. The rows that are there stay. */
  loading?: boolean;
  /** What the list says without rows. */
  empty?: ReactNode;
  /** What is wrong, below the rows. */
  error?: ReactNode;
  /** Details of the highlighted row, at the side. A narrow window does not show them. */
  preview?: ReactNode;
  /** The keys, at the bottom. A touch screen does not show them. */
  hints?: readonly ChoiceHint[];
  /** A line at the bottom, for example a link to a page with all results. */
  foot?: ReactNode;
}

export type SearchDialogProps<
  Value extends string = string,
  Label extends string = string,
  Own extends string = string,
> = SearchDialogBase<Value, Label, Own> & OpenableWindow<ReactElement> & Closing & FinalFocus;

/** A search in a window near the top of the page. The focus stays in the field, and its keys move in the rows. */
export const SearchDialog = withRef(function SearchDialog<
  Value extends string,
  Label extends string,
  Own extends string,
>(
  { label, fieldLabel, onTake, ...rest }: SearchDialogProps<Value, Label, Own>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- inside, a value is only a text
  const all = rest as unknown as Omit<SearchWindowProps, 'label' | 'field' | 'onTake'>;
  return (
    <SearchWindow
      {...all}
      ref={ref}
      label={label}
      field={fieldLabel || label}
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it is one of the options
      onTake={(value) => onTake(value as Value)}
    />
  );
});

interface SearchWindowProps
  extends Omit<SearchDialogBase<string, string, string>, 'label' | 'fieldLabel'>, Part, FinalFocus {
  label: string;
  /** The name of the field. */
  field: string;
  trigger?: ReactElement | undefined;
}

/** What `SearchDialog` and `CommandPalette` share. */
export const SearchWindow = withRef(function SearchWindow(
  {
    label,
    field,
    placeholder,
    query,
    onQueryChange,
    options,
    start,
    current,
    onTake,
    onHighlight,
    tools,
    title,
    detailPlace,
    loading,
    empty,
    error,
    preview,
    hints,
    foot,
    open,
    defaultOpen,
    onOpenChange,
    onClosed,
    className,
    ...rest
  }: SearchWindowProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useWords();
  const input = useRef<HTMLInputElement>(null);
  const state = useWindow({ open, defaultOpen, onOpenChange, onClosed });
  const wide = preview !== undefined && preview !== null;
  return (
    <Window
      {...rest}
      ref={ref}
      kind="search"
      state={state}
      aria-label={label}
      initialFocus={input}
      className={cx('nd-search-window nd-finder', className)}
      data-wide={wide ? '' : undefined}
    >
      <div className="nd-dialog-search nd">
        <span className="nd-search nd">
          <SearchIcon />
          <input
            ref={input}
            type="text"
            aria-label={field}
            placeholder={placeholder ?? words.search}
            autoComplete="off"
            spellCheck={false}
            className="nd-input nd"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </span>
        <Dialog.Close render={<CloseWord />} />
      </div>
      {tools ? <div className="nd-finder-tools nd">{tools}</div> : null}
      <div className="nd-finder-main nd">
        <ChoiceList
          field={input}
          label={label}
          className="nd-finder-list nd"
          options={options}
          start={start}
          current={current}
          title={title}
          detailPlace={detailPlace ?? 'beside'}
          loading={loading ?? false}
          empty={empty}
          error={error}
          // With a foot, the keys are the last line of the window.
          hints={foot ? [] : (hints ?? [])}
          onHighlight={onHighlight}
          onTake={(value) => {
            state.change(false, 'item');
            onTake(value);
          }}
        />
        {wide ? (
          <section className="nd-finder-preview nd" aria-label={words.preview}>
            <ScrollBody>{preview}</ScrollBody>
          </section>
        ) : null}
      </div>
      {foot ? <div className="nd-finder-foot nd">{foot}</div> : null}
      {foot && hints?.length ? (
        <div className="nd-finder-keys nd">
          <KeyHints hints={hints} />
        </div>
      ) : null}
    </Window>
  );
});
