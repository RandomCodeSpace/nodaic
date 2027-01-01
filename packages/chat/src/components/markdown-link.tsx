import { FileLink, Link } from '@nodaic/ui';
import { safeHref, sameValue, useStarted } from '@nodaic/ui/internal';
import {
  isValidElement,
  useEffect,
  useReducer,
  useRef,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { LayeredWord, type WordLayers } from './markdown-layers.tsx';
import type { LinkSource, MarkdownLink } from './markdown-rules.tsx';

/** `src/app.ts:25`, also with a second number for the column. */
const withLine = /^(.*[^:]):(\d+(?:-\d+)?)(?::\d+)?$/;

/** A link to a different site opens in a new tab, so that the reader keeps the answer. */
export const outside = (href: string): { target?: '_blank'; rel?: string } =>
  /^\s*(?:https?:|\/\/)/i.test(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {};

const opens = (onOpen: (from: HTMLElement) => void) => (event: MouseEvent<HTMLElement>) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const { target, currentTarget } = event;
  // A finished block has one listener for all of its words.
  onOpen((target instanceof Element ? target.closest<HTMLElement>('a, button') : null) ?? currentTarget);
};

/** A mark and a short name stay in one line. */
const shortest = 28;

export interface RuleLinkProps {
  link: MarkdownLink;
  /** The words of the text, for a comparison and as elements */
  words: string;
  /** A list or a tip of the word */
  layers?: WordLayers;
  children: ReactNode;
}

/** The list or the tip opens it, so a press does nothing more. */
const nothing = (): void => undefined;

/** A picture in a link says more than the name of its target, so it stays. */
const hasPicture = (children: ReactNode): boolean =>
  Array.isArray(children) && children.some((child) => isValidElement(child) && child.type === 'img');

/** What a rule of the application gives for a link, for code or for a word. */
export function RuleLink({ link, words, layers, children }: RuleLinkProps): ReactElement {
  if (hasPicture(children) && (link.kind === 'file' || link.label !== undefined || link.icon)) {
    const { label, name = words === '' ? label : undefined, ...others } = link;
    const own: MarkdownLink = { ...others, kind: 'link', name, icon: undefined, detail: undefined };
    return (
      <RuleLink link={own} words={words} {...(layers && { layers })}>
        {children}
      </RuleLink>
    );
  }
  const { kind, href, onOpen, label, icon, iconOnly = false, name: said, detail, choices, tip } = link;
  if (!layers && (choices || typeof tip === 'function'))
    return (
      <LayeredWord link={link}>
        {(own) => (
          <RuleLink link={link} words={words} layers={own}>
            {children}
          </RuleLink>
        )}
      </LayeredWord>
    );
  const more = { ...layers, ...(typeof tip === 'string' && { title: tip }) };
  const address = safeHref(href);
  /** Only for what a person can press: a normal word has no name. */
  const named = { ...more, ...(said !== undefined && { 'aria-label': said }) };
  const onClick = choices ? nothing : onOpen && opens(onOpen);
  if (kind === 'file') {
    const text = label ?? words;
    const [, path = text, lines] = withLine.exec(text) ?? [];
    const name = {
      path,
      // Words with a space are not a path.
      ...(/\s/.test(text) && { label: path }),
      ...(lines && { lines }),
      ...(detail && { note: detail }),
      ...(icon && { icon }),
    };
    if (address !== undefined)
      return <FileLink {...name} {...named} {...outside(address)} href={address} onClick={onClick} />;
    if (onClick) return <FileLink {...name} {...named} onClick={onClick} />;
    return <FileLink {...name} {...more} waiting />;
  }
  const isMark = iconOnly && icon !== undefined;
  const content = (
    <>
      {icon ? (
        <span
          className={isMark ? 'nd-markdown-icon nd-markdown-mark nd' : 'nd-markdown-icon nd'}
          aria-hidden="true"
        >
          {icon}
        </span>
      ) : null}
      {isMark ? <span className="nd-markdown-gone nd">{label ?? children}</span> : (label ?? children)}
      {detail ? <span className="nd-markdown-detail nd"> {detail}</span> : null}
    </>
  );
  const isLine = icon !== undefined && (label ?? words).length <= shortest;
  const line = isLine ? 'nd-markdown-line nd' : undefined;
  if (address !== undefined)
    return (
      <Link {...named} {...outside(address)} href={address} onClick={onClick} className={line}>
        {content}
      </Link>
    );
  return onClick ? (
    <Link {...named} onClick={onClick} className={line}>
      {content}
    </Link>
  ) : (
    <span {...more} className={line ?? 'nd-part nd'}>
      {content}
    </span>
  );
}

interface LateLinkProps {
  source: LinkSource;
  words: string;
  /** The words as they are without a target */
  plain: ReactNode;
  /** The words in the link */
  children: ReactNode;
}

const waiting: MarkdownLink = { kind: 'file' };

/** Words whose target comes later. A new answer draws only them. */
export function LateLink({ source, words, plain, children }: LateLinkProps): ReactElement {
  const [, draw] = useReducer((count: number) => count + 1, 0);
  // The server knows no answer, and its HTML must be the same as the first drawing.
  const isStarted = useStarted();
  const link = isStarted ? source.read() : undefined;
  const drawn = useRef(link);
  useEffect(() => {
    drawn.current = link;
  });
  useEffect(() => {
    const stop = source.watch(draw);
    // It can come between the drawing and this moment.
    if (!sameValue(drawn.current, source.read())) draw();
    return stop;
  }, [source]);
  if (link)
    return (
      <RuleLink link={link} words={words}>
        {children}
      </RuleLink>
    );
  if (link === undefined && source.kind === 'file')
    return (
      <RuleLink link={waiting} words={words}>
        {children}
      </RuleLink>
    );
  return <>{plain}</>;
}
