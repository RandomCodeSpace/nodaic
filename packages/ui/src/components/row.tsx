'use client';

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { isRtl } from './direction.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { Button, IconButton, IconLink } from './button.tsx';
import type { Name, Off, Openable } from './closed-types.ts';
import { cx } from './cx.ts';
import { given } from './given.ts';
import { ChevronRightIcon } from './icons.tsx';
import { areaAttribute, buttonAttribute, type MenuButton } from './menu-attributes.ts';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import { followRows, moveInRows } from './row-keys.ts';
import { TooltipTriggerContext } from './tooltip-context.ts';
import { Tooltip } from './tooltip.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';

/** True in a `RowList`: a row is an item of it. */
const ListContext = createContext(false);
/** True in a part that is one tab stop, so the actions of a row are not in the tab order. */
const KeysContext = createContext(false);

interface RowActionBase<Label extends string> {
  /** The name of the action. A screen reader says it, and it is the title of the button. */
  label: Name<Label>;
  icon: ReactElement;
}

/** The action goes to a page, so it is a link. */
interface RowActionLink {
  href: string;
  target?: '_blank' | undefined;
  onClick?: never;
  busy?: never;
  disabled?: never;
  reason?: never;
}

interface RowActionBusy {
  href?: never;
  target?: never;
  /** Shows that the action runs. */
  busy?: boolean;
}

/** The action does something, or it opens a `SharedMenu` with the properties from `menu.button()`. */
type RowActionPress = RowActionBusy & ({ onClick: () => void } | (MenuButton & { onClick?: never }));

export type RowAction<Label extends string = string> = RowActionBase<Label> &
  (
    | RowActionLink
    | (RowActionPress & { disabled?: boolean; reason?: never })
    /** Says why the action is off. The button stays reachable, and shows the reason as a tooltip. */
    | (RowActionPress & { disabled: boolean; reason: string })
  );

/** A small button that is always there, for example "+3" for more people. It stands at the end of the last line. */
export interface RowMore {
  /** What it shows. */
  text: string;
  /** Its name for a screen reader, which starts with the text, for example "+3 people". */
  label: string;
  onClick?: () => void;
  /** Shows as a tooltip, also after a press. */
  hint?: ReactNode;
}

/** A name that the user can change in the row. */
export interface RowRename {
  /** The name of the field, for a screen reader, for example "Name of the file". */
  label: string;
  value: string;
  /** Shows the field. */
  open: boolean;
  /** The user pressed F2, or pressed the row two times. */
  onOpen: () => void;
  /**
   * The new name. It is `''` if the user took the name away, and `null` if they pressed Escape or changed nothing. So an
   * application that needs a name must keep the old one for `''`.
   */
  onDone: (value: string | null) => void;
  /** A button in the field that finds a name. With `null`, the text stays. It can be off for now, and say why. */
  suggest?: { label: string; icon: ReactElement; run: () => Promise<string | null> } & Off;
}

interface RowBase<Action extends string> {
  /** The first line. */
  children: ReactNode;
  /** The second line, or a text after the first line with `detailPlace="beside"`. */
  detail?: ReactNode;
  /** `beside` puts the detail on the first line if there is room. */
  detailPlace?: 'below' | 'beside';
  /** A mark at the first line, for example a `Dot` or an icon. An `Avatar` is in the middle of both lines. */
  mark?: ReactNode;
  /** A fact at the end of the first line, for example a time. The actions take its place when they show. */
  end?: ReactNode;
  /** The mark and the end stand in the middle of both lines, for example in a list with an arrow at the end. */
  center?: boolean;
  /** A fact at the end of the second line, for example a state. */
  detailEnd?: ReactNode;
  /** A small button at the end of the second line, or of the first one if there is no second line. */
  more?: RowMore;
  /** Something small below the text, for example a `Progress`. */
  below?: ReactNode;
  size?: 'tiny' | 'small' | 'medium' | 'large';
  /** How deep the row is in a tree. */
  level?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  /** `strong` is for a row that is new or needs a person, and `quiet` for one with nothing left to do. */
  look?: 'plain' | 'strong' | 'quiet';
  /** A long text goes to a second line, and is cut there. With `all`, it is never cut. */
  wrap?: boolean | 'all';
  /** This row is the chosen one. `quiet` is for a second list on a page, where one strong choice is enough. */
  chosen?: boolean | 'quiet';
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
  /** `always` keeps the buttons visible. Without it, they show at the pointer or the focus, and on a touch screen. */
  actionsShow?: 'hover' | 'always';
  rename?: RowRename;
}

type Taken = 'children' | 'type' | 'aria-current' | 'aria-pressed' | 'aria-expanded';

/** Something is below the row. The arrow shows it, and the arrow keys open and close it. */
type RowFold = { expanded: boolean; onExpandedChange: (expanded: boolean) => void; opens?: never };
type NoFold = {
  expanded?: never;
  onExpandedChange?: never;
  foldLabel?: never;
  foldPlace?: never;
  opens?: never;
};
/** The press opens a window or a panel in a different place. */
type RowOpens = {
  opens: 'dialog' | 'menu' | 'panel';
  /** It is open now. */
  expanded: boolean;
  onExpandedChange?: never;
  foldLabel?: never;
  foldPlace?: never;
};
/** The press opens something else, so the arrow is a button of its own. */
type RowOwnFold = RowFold & {
  /** The name of the arrow, for example "The 3 parts of the report". */
  foldLabel: string;
  foldPlace?: 'start' | 'end';
};

type RowButton = Omit<NativeProps<'button'>, Taken>;
type RowLink = Omit<NativeProps<'a'>, Taken> & { href: string; disabled?: never };

/** What a press does. */
type RowPress =
  | (RowLink & (NoFold | RowOwnFold))
  | (RowButton & { href?: never } & NoFold)
  | (RowButton & { href?: never; onClick: NonNullable<RowButton['onClick']> } & RowOpens)
  /** The complete row opens and closes what is below it. */
  | (RowButton & { href?: never; onClick?: never } & RowFold & {
        foldLabel?: never;
        foldPlace?: 'start' | 'end' | 'none';
      })
  | (RowButton & { href?: never; onClick: NonNullable<RowButton['onClick']> } & RowOwnFold);

export type RowProps<Action extends string = string> = RowBase<Action> & RowPress;

/** `cond && <X />` gives `false`, and React draws nothing for it. */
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
    detailEnd,
    more,
    center = false,
    below,
    size = 'medium',
    level = 0,
    look = 'plain',
    wrap = false,
    chosen = false,
    chosenAs = 'current',
    highlighted = false,
    arrow = false,
    actions,
    actionsOnTouch = 'shown',
    actionsShow = 'hover',
    rename,
    expanded,
    onExpandedChange,
    foldLabel,
    foldPlace = 'start',
    opens,
    className,
    ...all
  }: RowProps<Action>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  // The context menu is for the complete row, with its actions.
  const { [areaAttribute]: area, ...rest } = all as typeof all & { [areaAttribute]?: string };
  const inList = useContext(ListContext);
  const inKeys = useContext(KeysContext);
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

  // The press opens something else, so the arrow is not a part of the button.
  const folds = expanded !== undefined && opens === undefined;
  const ownFold = folds && (rest.onClick !== undefined || rest.href !== undefined);
  const second = given(detail) || given(detailEnd);
  const beside = given(detail) && detailPlace === 'beside';

  // The spaces are for a screen reader: without them, it reads two parts as one word.
  const title =
    renaming && rename ? <RowInput {...rename} /> : <span className="nd-row-title nd">{children}</span>;
  const two = second && !beside;
  const middle = center && two;
  const both = more !== undefined && Boolean(actions?.length);
  // In the middle of both lines, `more` stands beside the end, as it does on one line.
  const moreInMiddle = middle && given(end) && more !== undefined && !both;
  const first =
    given(end) || actions?.length || (more && !two) ? (
      <span className="nd-row-end nd" data-short={!more && isShort(end) ? '' : undefined}>
        {end}
        {more && (!two || moreInMiddle) ? <MorePlace text={more.text} /> : null}
      </span>
    ) : null;
  const wholeFold = folds && !ownFold && foldPlace !== 'none';
  const foldMark = wholeFold ? (
    <span className="nd-row-fold nd" data-place={foldPlace === 'end' ? 'end' : undefined}>
      <ChevronRightIcon />
    </span>
  ) : null;
  const arrowMark = arrow ? (
    <span className="nd-row-arrow nd">
      <ChevronRightIcon />
    </span>
  ) : null;
  // With small buttons at the end, the arrows stand after them, and so not in the button of the row.
  const foldAtEnd = wholeFold && foldPlace === 'end';
  const tail =
    (arrow || foldAtEnd) && (more || actions?.length)
      ? arrow && foldAtEnd
        ? 'both'
        : arrow
          ? 'arrow'
          : 'fold'
      : undefined;
  const content = (
    <>
      {tail && foldAtEnd ? null : foldMark}
      {given(mark) ? <span className="nd-row-mark nd">{mark}</span> : null}
      {/* A screen reader says the detail before the facts. The CSS puts the first fact in the line of the title. */}
      <span className="nd-row-line nd">
        {beside ? (
          <span className="nd-row-beside nd">
            {title} <span className="nd-row-detail nd">{detail}</span>
          </span>
        ) : (
          title
        )}{' '}
        {two ? <span className="nd-row-detail nd">{detail}</span> : null} {middle ? null : first}{' '}
        {two && (given(detailEnd) || (more && !moreInMiddle)) ? (
          <span className="nd-row-end nd-row-last nd">
            {detailEnd}
            {more && !moreInMiddle ? <MorePlace text={more.text} /> : null}
          </span>
        ) : null}
      </span>{' '}
      {middle && (first || !foldAtEnd) ? <span className="nd-row-aside nd">{first}</span> : null}
      {given(below) ? <span className="nd-row-below nd">{below}</span> : null}
      {tail ? null : arrowMark}
    </>
  );

  const as = oneOf(chosenAs, ['current', 'page', 'location', 'pressed'] as const, 'current');
  // A popup gives its state to the row that opens it.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the types take these two away from an application
  const outside = rest as { 'aria-expanded'?: boolean | 'true' | 'false'; 'aria-current'?: 'true' };
  const main = {
    className: 'nd-row-main nd',
    'aria-current': chosen ? currentAs[as] : outside['aria-current'],
    'aria-pressed': as === 'pressed' ? Boolean(chosen) : undefined,
    'aria-expanded': expanded !== undefined && !ownFold ? expanded : outside['aria-expanded'],
    ...(opens === 'dialog' || opens === 'menu' ? { 'aria-haspopup': opens } : undefined),
  };
  const keys = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'F2' && rename) rename.onOpen();
    else if (folds && event.key === (expanded ? backward(event) : forward(event)))
      onExpandedChange?.(!expanded);
    else return;
    event.preventDefault();
  };

  // Safari gives the focus to a button only with a number. In a `RowList`, `followRows` sets it.
  const stop = inKeys ? undefined : 0;
  let element: ReactElement;
  if (renaming) element = <div className="nd-row-main nd">{content}</div>;
  else if (rest.href !== undefined) {
    const { onKeyDown, onDoubleClick, ...link } = rest;
    element = (
      // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- it has an address, in `link`
      <a
        tabIndex={stop}
        rel={link.target === '_blank' ? 'noopener noreferrer' : undefined}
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
  } else if (
    rest.onClick !== undefined ||
    onExpandedChange !== undefined ||
    rename ||
    buttonAttribute in rest
  ) {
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
          else if (folds) onExpandedChange?.(!expanded);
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
      <div {...plain} className="nd-row-main nd" ref={joined}>
        {content}
      </div>
    );
  }

  const stopIn = inKeys ? -1 : 0;
  const line = {
    className: cx('nd-row', className),
    [areaAttribute]: area,
    'data-size': oneOf(size, sizes, 'medium'),
    'data-level': level || undefined,
    // The second line has something at its end, or only a text.
    'data-two': two ? (given(detailEnd) || (more && !moreInMiddle) ? 'end' : 'text') : undefined,
    'data-center': middle ? '' : undefined,
    // The tooltip of the row stands beside all of it.
    'data-nd-bounds': tooltip ? '' : undefined,
    'data-below': given(below) ? '' : undefined,
    'data-beside': beside ? '' : undefined,
    'data-wrap': wrap === 'all' ? 'all' : wrap ? '' : undefined,
    'data-look': look === 'strong' || look === 'quiet' ? look : undefined,
    'data-chosen': chosen === 'quiet' ? 'quiet' : chosen ? '' : undefined,
    'data-highlighted': highlighted ? '' : undefined,
    // Buttons that are always there need no hidden place.
    'data-actions': actions?.length && actionsShow !== 'always' ? Math.min(actions.length, 4) : undefined,
    // Each has a place of its own. While the name changes, this place stays.
    'data-both': both ? (renaming ? 'name' : '') : undefined,
    'data-more': moreInMiddle ? 'middle' : undefined,
    'data-tail': tail,
    'data-touch': actionsOnTouch === 'hidden' ? 'hidden' : undefined,
    'data-show': actionsShow === 'always' ? 'always' : undefined,
    'data-fold': ownFold ? oneOf(foldPlace, ['start', 'end'], 'start') : undefined,
  };
  const toggle = ownFold ? (
    <button
      type="button"
      className="nd-row-toggle nd"
      aria-label={foldLabel}
      aria-expanded={expanded}
      tabIndex={stopIn}
      onClick={() => onExpandedChange?.(!expanded)}
    >
      <ChevronRightIcon />
    </button>
  ) : null;
  const tools = (
    <>
      {actions?.length ? (
        <span className="nd-row-actions nd">
          {actions.map((action) => (
            <Action key={action.label} {...action} tabIndex={stopIn} />
          ))}
        </span>
      ) : null}
      {more && (!renaming || both) ? <More {...more} tabIndex={stopIn} /> : null}
    </>
  );
  // The tooltip around the row says something about the row, so each button in it still shows its own name.
  const parts = (
    <>
      {foldPlace === 'end' ? null : toggle}
      {element}
      {tooltip ? (
        <TooltipTriggerContext.Provider value={false}>{tools}</TooltipTriggerContext.Provider>
      ) : (
        tools
      )}
      {tail ? (
        <span className="nd-row-tail nd" aria-hidden="true">
          {foldAtEnd ? foldMark : null}
          {arrowMark}
        </span>
      ) : null}
      {foldPlace === 'end' ? toggle : null}
    </>
  );
  return inList ? <li {...line}>{parts}</li> : <div {...line}>{parts}</div>;
});

/** The button is over this copy, which keeps its place. */
function MorePlace({ text }: { text: string }): ReactElement {
  return (
    <span className="nd-row-more-place nd" aria-hidden="true">
      {text}
    </span>
  );
}

/** A button can go away while it has the focus, for example because its work is done. Then the row gets the focus. */
function useFocusToRow<Target extends HTMLElement>(): RefObject<Target | null> {
  const button = useRef<Target>(null);
  useLayoutEffect(() => {
    const element = button.current;
    const row = element?.closest('.nd-row');
    return () => {
      if (!element || document.activeElement !== element) return;
      queueMicrotask(() => {
        if (!element.isConnected) row?.querySelector<HTMLElement>('.nd-row-main')?.focus();
      });
    };
  }, []);
  return button;
}

/** It always has room at the end of a row, so nothing must cut it. */
const isShort = (part: ReactNode): boolean =>
  !given(part) || ((typeof part === 'string' || typeof part === 'number') && String(part).length <= 12);

function Action({ label, icon, tabIndex, ...action }: RowAction & { tabIndex: number }): ReactElement {
  const link = useFocusToRow<HTMLAnchorElement>();
  const button = useFocusToRow<HTMLButtonElement>();
  if (action.href !== undefined)
    return (
      <IconLink
        ref={link}
        href={action.href}
        target={action.target}
        label={label}
        size="tiny"
        tabIndex={tabIndex}
      >
        {icon}
      </IconLink>
    );
  const { reason, ...rest } = action;
  const control = (
    <IconButton {...rest} ref={button} label={label} size="tiny" tabIndex={tabIndex}>
      {icon}
    </IconButton>
  );
  return reason === undefined ? (
    control
  ) : (
    <Tooltip text={reason} disabled={!action.disabled}>
      {control}
    </Tooltip>
  );
}

function More({ text, label, hint, onClick, tabIndex }: RowMore & { tabIndex: number }): ReactElement {
  const ref = useFocusToRow<HTMLButtonElement>();
  const button = (
    <Button
      ref={ref}
      variant="quiet"
      tone="neutral"
      size="tiny"
      aria-label={label}
      tabIndex={tabIndex}
      onClick={onClick}
    >
      {text}
    </Button>
  );
  return (
    <span className="nd-row-more nd">
      {given(hint) ? (
        <Tooltip text={hint} openOnPress>
          {button}
        </Tooltip>
      ) : (
        button
      )}
    </span>
  );
}

function forward(event: KeyboardEvent<HTMLElement>): string {
  return isRtl(event.currentTarget) ? 'ArrowLeft' : 'ArrowRight';
}

function backward(event: KeyboardEvent<HTMLElement>): string {
  return forward(event) === 'ArrowRight' ? 'ArrowLeft' : 'ArrowRight';
}

/**
 * On a phone, a tap takes the focus out of the field before its click, and Safari does not say where it goes. So a press in
 * the row waits for its click: on the button in the field, the edit goes on. All others call `leave`.
 */
function followPress(input: HTMLElement, leave: () => void): { waits: () => boolean; stop: () => void } {
  const field = input.parentElement;
  const row = input.closest('.nd-row');
  let press: AbortController | undefined;
  let late: ReturnType<typeof setTimeout> | undefined;
  const stop = (): void => {
    clearTimeout(late);
    press?.abort();
    press = undefined;
  };
  const settle = (event?: Event): void => {
    stop();
    if (field?.contains(document.activeElement)) return;
    if (event?.target instanceof Node && field?.contains(event.target)) input.focus();
    else leave();
  };
  const start = (): void => {
    stop();
    press = new AbortController();
    const options = { capture: true, signal: press.signal };
    // In the capture phase, the name is there before an action of the row runs.
    window.addEventListener('click', settle, options);
    window.addEventListener('pointercancel', () => settle(), options);
    window.addEventListener(
      'pointerup',
      () => {
        // Not each press becomes a click.
        late = setTimeout(settle, 500);
      },
      options,
    );
  };
  row?.addEventListener('pointerdown', start, true);
  return {
    waits: () => press !== undefined,
    stop: () => {
      stop();
      row?.removeEventListener('pointerdown', start, true);
    },
  };
}

function RowInput({ label, value, onDone, suggest }: RowRename): ReactElement {
  const [text, setText] = useState(value);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const ended = useRef(false);
  const end = (name: string | null): void => {
    if (ended.current) return;
    ended.current = true;
    onDone(name);
  };
  const save = (): void => {
    const name = text.trim();
    end(name === value.trim() ? null : name);
  };
  const latest = useRef(save);
  const waits = useRef<() => boolean>(null);
  useLayoutEffect(() => {
    latest.current = save;
  });
  useLayoutEffect(() => {
    ended.current = false;
    const field = input.current;
    field?.focus();
    field?.select();
    if (!field) return undefined;
    const press = followPress(field, () => latest.current());
    waits.current = press.waits;
    return press.stop;
  }, []);
  const find = async (): Promise<void> => {
    setBusy(true);
    const name = await suggest?.run().catch(() => null);
    if (ended.current) return;
    setBusy(false);
    if (name) setText(name);
    input.current?.focus();
  };
  return (
    <span
      className="nd-row-rename nd"
      onBlur={(event) => {
        // The button in the field is a part of it.
        if (event.currentTarget.contains(event.relatedTarget)) return;
        if (event.relatedTarget !== null || !waits.current?.()) save();
      }}
    >
      <input
        ref={input}
        className="nd-row-input nd"
        aria-label={label}
        value={text}
        spellCheck={false}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          // The keys of the list are not for a text.
          event.stopPropagation();
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Enter') save();
          else if (event.key === 'Escape') end(null);
          else return;
          event.preventDefault();
        }}
      />
      {suggest ? (
        <Tooltip text={suggest.reason} disabled={!suggest.disabled}>
          <IconButton
            label={suggest.label}
            size="tiny"
            tone="neutral"
            busy={busy}
            disabled={suggest.disabled}
            onClick={() => void find()}
          >
            {suggest.icon}
          </IconButton>
        </Tooltip>
      ) : null}
    </span>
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
  const inKeys = useContext(KeysContext);
  const own = useRef<HTMLUListElement>(null);
  const joined = useJoinedRef(own, ref);
  useEffect(() => (own.current && !inKeys ? followRows(own.current) : undefined), [inKeys]);
  return (
    <KeysContext.Provider value={true}>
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
            if (!inKeys && !event.defaultPrevented) moveInRows(event);
          }}
        >
          {children}
        </ul>
      </ListContext.Provider>
    </KeysContext.Provider>
  );
});

/** One tab stop for some lists and single rows, for example in a navigation. The arrow keys go through all of them. */
export const RowArea = withRef(function RowArea(
  { className, onKeyDown, children, ...rest }: NativeProps<'div'>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const own = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(own, ref);
  useEffect(() => (own.current ? followRows(own.current) : undefined), []);
  return (
    <KeysContext.Provider value={true}>
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the keys come from its rows */}
      <div
        {...rest}
        ref={joined}
        className={cx('nd-part', className)}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (!event.defaultPrevented) moveInRows(event);
        }}
      >
        {children}
      </div>
    </KeysContext.Provider>
  );
});

interface RowGroupBase extends Omit<NativeProps<'li'>, 'title' | 'children'> {
  /** The rows. */
  children: ReactNode;
  /** The group has a surface of its own. `quiet` is a low fill, for example for a tray. */
  card?: boolean | 'quiet';
}

interface RowGroupTitle<Heading extends string> {
  /** The title of the group. It is also its name. */
  title: Name<Heading>;
  mark?: ReactNode;
  /** A fact at the end of the title, for example a `Count`. */
  end?: ReactNode;
  /** Something small below the title, for example a `Meter`. */
  below?: ReactNode;
  head?: never;
  label?: never;
}

/** The head is a row with its own press. */
interface RowGroupHead<Heading extends string> {
  /** A `Row`. Its arrow folds the group, with `expanded` and `onExpandedChange`. */
  head: ReactElement;
  /** The name of the group, for a screen reader. */
  label: Name<Heading>;
  open: boolean;
  title?: never;
  mark?: never;
  end?: never;
  below?: never;
  defaultOpen?: never;
  onOpenChange?: never;
  fixed?: never;
}

export type RowGroupProps<Heading extends string = string> = RowGroupBase &
  (
    | RowGroupHead<Heading>
    /** `fixed` groups have a text as their title, and do not fold. */
    | (RowGroupTitle<Heading> & { fixed: true; open?: never; defaultOpen?: never; onOpenChange?: never })
    | (RowGroupTitle<Heading> & { fixed?: false } & Openable)
  );

/** Rows with a title in a `RowList`. A press on the title folds them. */
export const RowGroup = withRef(function RowGroup<Heading extends string>(
  {
    title,
    mark,
    end,
    below,
    head,
    label,
    fixed = false,
    card = false,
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
  const shown = fixed || (open ?? state);
  const content = (
    <>
      {fixed ? null : (
        <span className="nd-row-fold nd">
          <ChevronRightIcon />
        </span>
      )}
      {given(mark) ? <span className="nd-row-mark nd">{mark}</span> : null}
      <span className="nd-row-line nd">
        <span className="nd-row-title nd">{title}</span>{' '}
        {given(end) ? (
          <span className="nd-row-end nd" data-short={isShort(end) ? '' : undefined}>
            {end}
          </span>
        ) : null}
      </span>
      {given(below) ? <span className="nd-row-below nd">{below}</span> : null}
    </>
  );
  return (
    <li
      {...rest}
      ref={ref}
      className={cx('nd-row-group', className)}
      data-card={card === 'quiet' ? 'quiet' : card ? '' : undefined}
    >
      {head ? (
        // The group is the item of the list, and not its head.
        <ListContext.Provider value={false}>{head}</ListContext.Provider>
      ) : (
        <div
          className="nd-row nd"
          data-size={card === true ? 'medium' : 'small'}
          data-title={fixed ? 'label' : 'name'}
        >
          {fixed ? (
            <div className="nd-row-main nd">{content}</div>
          ) : (
            <button
              type="button"
              className="nd-row-main nd"
              aria-expanded={shown}
              aria-controls={id}
              onClick={() => {
                setState(!shown);
                onOpenChange?.(!shown);
              }}
            >
              {content}
            </button>
          )}
        </div>
      )}
      <ListContext.Provider value={true}>
        {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari says it only with a role */}
        <ul id={id} role="list" aria-label={title ?? label} className="nd-rows nd" hidden={!shown}>
          {children}
        </ul>
      </ListContext.Provider>
    </li>
  );
});
