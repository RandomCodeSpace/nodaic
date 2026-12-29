'use client';

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { IconButton } from './button.tsx';
import type { Name, Openable } from './closed-types.ts';
import { cx } from './cx.ts';
import { ChevronRightIcon } from './icons.tsx';
import type { MenuButton } from './menu.tsx';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import { followRows, moveInRows } from './row-keys.ts';
import { TooltipTriggerContext } from './tooltip-context.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';

/** True in a `RowList`: it is one tab stop, so the actions of a row are not in the tab order. */
const ListContext = createContext(false);

interface RowActionBase<Label extends string> {
  /** The name of the action. A screen reader says it, and it is the title of the button. */
  label: Name<Label>;
  icon: ReactElement;
  disabled?: boolean;
}

/** A small button. It does something, or it opens a `SharedMenu` with the properties from `menu.button()`. */
export type RowAction<Label extends string = string> = RowActionBase<Label> &
  ({ onClick: () => void } | (MenuButton & { onClick?: never }));

/** A name that the user can change in the row. */
export interface RowRename {
  /** The name of the field, for a screen reader, for example "Name of the file". */
  label: string;
  value: string;
  /** Shows the field. */
  open: boolean;
  /** The user pressed F2, or pressed the row two times. */
  onOpen: () => void;
  /** The new name, or `null` if the user pressed Escape or changed nothing. */
  onDone: (value: string | null) => void;
}

interface RowBase<Action extends string> {
  /** The first line. */
  children: ReactNode;
  /** The second line, or a text after the first line with `detailPlace="beside"`. */
  detail?: ReactNode;
  /** `beside` puts the detail on the first line if there is room. */
  detailPlace?: 'below' | 'beside';
  /** A mark before the text, for example a `Dot`, an icon or an `Avatar`. */
  mark?: ReactNode;
  /** A fact at the end, for example a time or a `Count`. The actions take its place when they show. */
  end?: ReactNode;
  /** Something small below the text, for example a `Progress`. */
  below?: ReactNode;
  size?: 'tiny' | 'small' | 'medium' | 'large';
  /** How deep the row is in a tree. */
  level?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  /** Long text goes to a second line. Without it, the text ends with points. */
  wrap?: boolean;
  /** This row is the chosen one. */
  chosen?: boolean;
  /** What a screen reader says for a chosen row: this one, this page, this place, or pressed. */
  chosenAs?: 'current' | 'page' | 'location' | 'pressed';
  /** The keys of a different field are on this row. */
  highlighted?: boolean;
  /** Shows an arrow at the end: the press opens something. */
  arrow?: boolean;
  /** Small buttons that show when the pointer or the focus is on the row. A finger sees them always. */
  actions?: readonly RowAction<Action>[];
  /** Takes the actions away on a touch screen, if they are in a menu there. */
  actionsOnTouch?: 'shown' | 'hidden';
  rename?: RowRename;
}

type Taken = 'children' | 'type' | 'aria-current' | 'aria-pressed' | 'aria-expanded';

/** Something is below the row. The arrow before the text shows it, and the arrow keys open and close it. */
type RowFold =
  | { expanded?: never; onExpandedChange?: never }
  | { expanded: boolean; onExpandedChange: (expanded: boolean) => void };

/** The row is a button. Without `onClick`, a press opens and closes what is below the row. */
type RowButton = Omit<NativeProps<'button'>, Taken> & { href?: never };
/** The row is a link. */
type RowLink = Omit<NativeProps<'a'>, Taken> & { href: string; disabled?: never };

export type RowProps<Action extends string = string> = RowBase<Action> & RowFold & (RowLink | RowButton);

const sizes = ['tiny', 'small', 'medium', 'large'] as const;
const currentAs = { current: 'true', page: 'page', location: 'location', pressed: undefined } as const;

/**
 * One line in a list that a press opens or chooses. With `href` it is a link. Without `href`, `onClick` and `expanded`
 * it is a plain line with the same measures.
 */
export const Row = withRef(function Row<Action extends string>(
  {
    children,
    detail,
    detailPlace = 'below',
    mark,
    end,
    below,
    size = 'medium',
    level = 0,
    wrap = false,
    chosen = false,
    chosenAs = 'current',
    highlighted = false,
    arrow = false,
    actions,
    actionsOnTouch = 'shown',
    rename,
    expanded,
    onExpandedChange,
    className,
    ...rest
  }: RowProps<Action>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const inList = useContext(ListContext);
  const tooltip = useContext(TooltipTriggerContext);
  const own = useRef<HTMLElement>(null);
  const joined = useJoinedRef(own, ref);
  const renaming = rename?.open ?? false;

  // The field gives the focus back to the row.
  const wasRenaming = useRef(false);
  useLayoutEffect(() => {
    if (wasRenaming.current && !renaming && !document.activeElement?.closest('button, a, input, textarea'))
      own.current?.focus();
    wasRenaming.current = renaming;
  }, [renaming]);

  const content = (
    <>
      {expanded === undefined ? null : (
        <span className="nd-row-fold">
          <ChevronRightIcon />
        </span>
      )}
      {mark === undefined ? null : <span className="nd-row-mark">{mark}</span>}
      <span className="nd-row-text">
        {renaming && rename ? <RowInput {...rename} /> : <span className="nd-row-title">{children}</span>}
        {detail === undefined ? null : <span className="nd-row-detail">{detail}</span>}
        {below === undefined ? null : <span className="nd-row-below">{below}</span>}
      </span>
      {end === undefined && !actions?.length ? null : <span className="nd-row-end">{end}</span>}
      {arrow ? (
        <span className="nd-row-arrow">
          <ChevronRightIcon />
        </span>
      ) : null}
    </>
  );

  const as = oneOf(chosenAs, ['current', 'page', 'location', 'pressed'] as const, 'current');
  const main = {
    className: 'nd-row-main',
    'aria-current': chosen ? currentAs[as] : undefined,
    'aria-pressed': as === 'pressed' ? chosen : undefined,
    'aria-expanded': expanded,
  };
  const keys = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'F2' && rename) rename.onOpen();
    else if (expanded !== undefined && event.key === (expanded ? backward(event) : forward(event)))
      onExpandedChange?.(!expanded);
    else return;
    event.preventDefault();
  };

  // Safari gives the focus to a button only with a number. In a `RowList`, `followRows` sets it.
  const stop = inList ? undefined : 0;
  let element: ReactElement;
  if (renaming) element = <div className="nd-row-main">{content}</div>;
  else if (rest.href !== undefined) {
    const { onKeyDown, onDoubleClick, ...link } = rest;
    element = (
      // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- it has an address, in `link`
      <a
        tabIndex={stop}
        {...link}
        {...main}
        ref={joined}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          keys(event);
        }}
        onDoubleClick={onDoubleClick}
      >
        {content}
      </a>
    );
  } else if (rest.onClick !== undefined || onExpandedChange !== undefined || rename) {
    const { onKeyDown, onDoubleClick, onClick, disabled = false, href: _, ...button } = rest;
    // A row that is off must get the pointer and the focus, so that its tooltip can say why.
    const reachable = disabled && tooltip;
    element = (
      <button
        type="button"
        tabIndex={stop}
        {...button}
        {...main}
        ref={joined}
        disabled={disabled && !reachable}
        aria-disabled={reachable || undefined}
        onClick={(event) => {
          if (disabled) event.preventDefault();
          else if (onClick) onClick(event);
          else if (expanded !== undefined) onExpandedChange?.(!expanded);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (!disabled) keys(event);
        }}
        onDoubleClick={(event) => {
          onDoubleClick?.(event);
          if (!disabled) rename?.onOpen();
        }}
      >
        {content}
      </button>
    );
  } else {
    const { href: _, disabled: __, onClick: ___, ...others } = rest;
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a plain line has only what each element can have
    const plain = others as NativeProps<'div'>;
    element = (
      <div {...plain} className="nd-row-main" ref={joined}>
        {content}
      </div>
    );
  }

  const line = {
    className: cx('nd-row', className),
    'data-size': oneOf(size, sizes, 'medium'),
    'data-level': level || undefined,
    'data-two': detail !== undefined && detailPlace !== 'beside' ? '' : undefined,
    'data-beside': detail !== undefined && detailPlace === 'beside' ? '' : undefined,
    'data-wrap': wrap ? '' : undefined,
    'data-chosen': chosen ? '' : undefined,
    'data-highlighted': highlighted ? '' : undefined,
    'data-actions': actions?.length ? Math.min(actions.length, 4) : undefined,
    'data-touch': actionsOnTouch === 'hidden' ? 'hidden' : undefined,
  };
  const buttons = actions?.length ? (
    <span className="nd-row-actions">
      {actions.map(({ label, icon, ...action }) => (
        <IconButton key={label} {...action} label={label} size="tiny" tabIndex={inList ? -1 : 0}>
          {icon}
        </IconButton>
      ))}
    </span>
  ) : null;
  return inList ? (
    <li {...line}>
      {element}
      {buttons}
    </li>
  ) : (
    <div {...line}>
      {element}
      {buttons}
    </div>
  );
});

function forward(event: KeyboardEvent<HTMLElement>): string {
  return getComputedStyle(event.currentTarget).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
}

function backward(event: KeyboardEvent<HTMLElement>): string {
  return forward(event) === 'ArrowRight' ? 'ArrowLeft' : 'ArrowRight';
}

function RowInput({ label, value, onDone }: RowRename): ReactElement {
  const [text, setText] = useState(value);
  const input = useRef<HTMLInputElement>(null);
  const ended = useRef(false);
  useLayoutEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  const done = (result: string): void => {
    if (ended.current) return;
    ended.current = true;
    const name = result.trim();
    onDone(name === '' || name === value ? null : name);
  };
  return (
    <input
      ref={input}
      className="nd-row-input"
      aria-label={label}
      value={text}
      spellCheck={false}
      onChange={(event) => setText(event.target.value)}
      onBlur={() => done(text)}
      onKeyDown={(event) => {
        // The keys of the list are not for a text.
        event.stopPropagation();
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Enter') done(text);
        else if (event.key === 'Escape') done(value);
        else return;
        event.preventDefault();
      }}
    />
  );
}

export interface RowListProps<Label extends string = string> extends Omit<
  NativeProps<'ul'>,
  'aria-label' | 'role'
> {
  /** The name of the list, for a screen reader. */
  label: Name<Label>;
}

/**
 * A list of `Row` that is one tab stop. The arrow keys, Home and End move between the rows and to the actions of a row.
 */
export const RowList = withRef(function RowList<Label extends string>(
  { label, className, onKeyDown, children, ...rest }: RowListProps<Label>,
  ref: ForwardedRef<HTMLUListElement>,
): ReactElement {
  const own = useRef<HTMLUListElement>(null);
  const joined = useJoinedRef(own, ref);
  useEffect(() => (own.current ? followRows(own.current) : undefined), []);
  return (
    <ListContext.Provider value={true}>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys come from its rows */}
      <ul
        {...rest}
        ref={joined}
        // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari says it only with a role if there are no points
        role="list"
        aria-label={label}
        className={cx('nd-rows', className)}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (!event.defaultPrevented) moveInRows(event);
        }}
      >
        {children}
      </ul>
    </ListContext.Provider>
  );
});

interface RowGroupBase<Heading extends string> extends Omit<NativeProps<'li'>, 'title' | 'children'> {
  /** The title of the group. It is also its name. */
  title: Name<Heading>;
  /** A fact at the end of the title, for example a `Count`. */
  end?: ReactNode;
  /** The rows. */
  children: ReactNode;
}

export type RowGroupProps<Heading extends string = string> = RowGroupBase<Heading> & Openable;

/** Rows with a title in a `RowList`. A press on the title folds them. */
export const RowGroup = withRef(function RowGroup<Heading extends string>(
  {
    title,
    end,
    children,
    className,
    open,
    defaultOpen = true,
    onOpenChange,
    ...rest
  }: RowGroupProps<Heading>,
  ref: ForwardedRef<HTMLLIElement>,
): ReactElement {
  const [state, setState] = useState(defaultOpen);
  const id = useId();
  const shown = open ?? state;
  return (
    <li {...rest} ref={ref} className={cx('nd-row-group', className)}>
      <div className="nd-row" data-size="small" data-title="">
        <button
          type="button"
          className="nd-row-main"
          aria-expanded={shown}
          aria-controls={id}
          onClick={() => {
            setState(!shown);
            onOpenChange?.(!shown);
          }}
        >
          <span className="nd-row-fold">
            <ChevronRightIcon />
          </span>
          <span className="nd-row-text">
            <span className="nd-row-title">{title}</span>
          </span>
          {end === undefined ? null : <span className="nd-row-end">{end}</span>}
        </button>
      </div>
      {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari says it only with a role */}
      <ul id={id} role="list" aria-label={title} className="nd-rows" hidden={!shown}>
        {children}
      </ul>
    </li>
  );
});
