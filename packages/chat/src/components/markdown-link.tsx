import { FileLink, Link } from '@nodaic/ui';
import { safeHref, sameValue, useStarted } from '@nodaic/ui/internal';
import { useEffect, useReducer, useRef, type MouseEvent, type ReactElement, type ReactNode } from 'react';
import type { LinkSource, MarkdownLink } from './markdown-rules.tsx';

/** `src/app.ts:25`, also with a second number for the column. */
const withLine = /^(.*[^:]):(\d+(?:-\d+)?)(?::\d+)?$/;

/** A link to a different site opens in a new tab, so that the reader keeps the answer. */
export const outside = (href: string): { target?: '_blank'; rel?: string } =>
  /^\s*(?:https?:|\/\/)/i.test(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {};

const opens = (onOpen: () => void) => (event: MouseEvent) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  onOpen();
};

export interface RuleLinkProps extends MarkdownLink {
  /** The words of the text, for a comparison and as elements */
  words: string;
  children: ReactNode;
}

/** What a rule of the application gives for a link, for code or for a word. */
export function RuleLink({
  kind,
  href,
  onOpen,
  label,
  icon,
  detail,
  words,
  children,
}: RuleLinkProps): ReactElement {
  const address = safeHref(href);
  const onClick = onOpen && opens(onOpen);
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
      return <FileLink {...name} {...outside(address)} href={address} onClick={onClick} />;
    if (onClick) return <FileLink {...name} onClick={onClick} />;
    return <FileLink {...name} waiting />;
  }
  const content = (
    <>
      {icon ? (
        <span className="nd-markdown-icon nd" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      {label ?? children}
      {detail ? <span className="nd-markdown-detail nd"> {detail}</span> : null}
    </>
  );
  if (address !== undefined)
    return (
      <Link {...outside(address)} href={address} onClick={onClick}>
        {content}
      </Link>
    );
  return onClick ? <Link onClick={onClick}>{content}</Link> : <span className="nd-part nd">{content}</span>;
}

interface LateLinkProps {
  source: LinkSource;
  words: string;
  /** The words as they are without a target */
  plain: ReactNode;
  /** The words in the link */
  children: ReactNode;
}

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
      <RuleLink {...link} words={words}>
        {children}
      </RuleLink>
    );
  if (link === undefined && source.kind === 'file')
    return (
      <RuleLink kind="file" words={words}>
        {children}
      </RuleLink>
    );
  return <>{plain}</>;
}
