import { cx, safeHref, withRef } from '@nodaic/ui/internal';
import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { useChatWords } from './words.tsx';
import type { NativeProps } from '@nodaic/ui';

export interface Source {
  title: string;
  /** The address. A source with an address that can run code, for example `javascript:`, gets no link. */
  href?: string;
  /** A short text after the title, for example the name of the site. */
  detail?: string;
}

export interface SourcesProps extends Omit<NativeProps<'div'>, 'title'> {
  /** The title above the list. It is also the name of the list. */
  title?: string;
  /** The first source has the number 1. */
  sources: readonly Source[];
  /** With it, source 2 has the id `{id}-2`, and a `SourceMark` can go to it. */
  id?: string;
}

/** The numbered sources of an answer. */
export const Sources = withRef(function Sources(
  { title, sources, id, className, ...rest }: SourcesProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useChatWords();
  return (
    <div {...rest} ref={ref} id={id} className={cx('nd-chat', className)}>
      <ol className="nd-sources-list nd" aria-label={title ?? words.sources}>
        {sources.map((source, index) => {
          const number = index + 1;
          const href = safeHref(source.href);
          const content: ReactNode = (
            <>
              <span className="nd-source-number nd">{number}</span>
              <span className="nd-source-title nd">{source.title}</span>
              {source.detail ? <span className="nd-source-detail nd">{source.detail}</span> : null}
            </>
          );
          return (
            // The place in the list is the number of a source, so it is also its key.
            <li key={number} id={id ? `${id}-${String(number)}` : undefined} className="nd-sources-item nd">
              {href === undefined ? (
                <span className="nd-source nd">{content}</span>
              ) : (
                <a className="nd-source nd" href={href} rel="noreferrer">
                  {content}
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
});

export interface SourceMarkProps extends Omit<NativeProps<'a'>, 'children'> {
  /** The number of the source in the list. */
  number: number;
  /** What a screen reader says, for example "Source 2: Release notes". */
  label?: string;
}

/** The number of a source, in a line of text. Its address can be the source, or its place in `Sources`. */
export const SourceMark = withRef(function SourceMark(
  { number, label, href, className, ...rest }: SourceMarkProps,
  ref: ForwardedRef<HTMLAnchorElement>,
): ReactElement {
  const words = useChatWords();
  const safe = safeHref(href);
  return (
    <a
      rel={safe?.startsWith('#') === false ? 'noreferrer' : undefined}
      {...rest}
      ref={ref}
      href={safe}
      aria-label={label ?? words.source(number)}
      // Without an address, it is not a link. Then it is a picture with a name.
      role={safe === undefined ? 'img' : undefined}
      className={cx('nd-source-mark', className)}
    >
      {number}
    </a>
  );
});
