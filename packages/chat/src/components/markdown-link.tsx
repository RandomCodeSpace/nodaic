import { FileLink, Link } from '@nodaic/ui';
import { safeHref } from '@nodaic/ui/internal';
import type { MouseEvent, ReactElement, ReactNode } from 'react';
import type { MarkdownLink } from './markdown-rules.tsx';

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
