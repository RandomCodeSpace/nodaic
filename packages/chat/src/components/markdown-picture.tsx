'use client';

import { ImageIcon, ImageMissingIcon, Link, ProseImage, Tag } from '@nodaic/ui';
import { safeHref } from '@nodaic/ui/internal';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { outside } from './markdown-link.tsx';
import type { MarkdownPicture as Picture } from './markdown-rules.tsx';
import { useMarkdownWords } from './markdown-words.tsx';

/** The pictures that a person asked for. A text that comes back shows them. */
const asked = new Set<string>();
const mostAsked = 500;

function remember(src: string): void {
  asked.add(src);
  const [first] = asked;
  if (asked.size > mostAsked && first !== undefined) asked.delete(first);
}

function hostOf(address: string): string {
  try {
    return new URL(address).host || address;
  } catch {
    return address;
  }
}

interface PictureProps {
  picture: Picture;
  /** The address as the text has it */
  address: string;
  alt: string;
  title: string | undefined;
}

/** A picture of the text: on request, there, or one short line if it does not load. */
export function MarkdownPicture({ picture, address, alt, title }: PictureProps): ReactElement {
  const words = useMarkdownWords();
  const { src, path = address, asks = false, original, width, height, onOpen, onSize } = picture;
  const place = useRef<HTMLButtonElement>(null);
  const [failed, setFailed] = useState<string>();
  const [loads, setLoads] = useState<string>();
  const measured = useRef<string>(undefined);
  const measure = ({ naturalWidth, naturalHeight }: HTMLImageElement): void => {
    if (measured.current === src || naturalWidth === 0) return;
    measured.current = src;
    onSize?.({ width: naturalWidth, height: naturalHeight });
  };
  const measureNow = useRef(measure);
  useEffect(() => {
    measureNow.current = measure;
  });
  // In the HTML of a server, a picture can be there or fail before the page starts.
  useEffect(() => {
    const image = place.current?.querySelector('img');
    if (!image?.complete) return;
    if (image.naturalWidth === 0) setFailed(src);
    else measureNow.current(image);
  }, [src]);
  const name = alt || words.picture;
  if (src === undefined || failed === src)
    return (
      <span className="nd-markdown-picture nd" title={title}>
        <Tag>
          <ImageMissingIcon />
          {name}
        </Tag>{' '}
        <span className="nd-markdown-detail nd">{path}</span>
        <span className="nd-hidden nd"> {words.pictureMissing}</span>
      </span>
    );
  if (asks && loads !== src && !asked.has(src)) {
    const href = safeHref(src);
    const host = hostOf(src);
    return (
      <span className="nd-markdown-picture nd" title={title}>
        <Tag>
          <ImageIcon />
          {name}
        </Tag>{' '}
        {href === undefined ? (
          <span className="nd-markdown-detail nd">{host}</span>
        ) : (
          <Link quiet {...outside(href)} href={href} title={src} className="nd-markdown-detail nd">
            {host}
          </Link>
        )}{' '}
        <Link
          onClick={() => {
            remember(src);
            setLoads(src);
          }}
          aria-label={words.loadPictureFrom(host)}
          title={words.loadPictureWhy}
        >
          {words.loadPicture}
        </Link>
      </span>
    );
  }
  return (
    <ProseImage
      ref={place}
      src={src}
      alt={name}
      title={title}
      {...(width !== undefined && height !== undefined && { width, height })}
      {...(asks && { referrerPolicy: 'no-referrer' })}
      original={safeHref(original)}
      onLoad={({ currentTarget }) => measure(currentTarget)}
      onError={() => setFailed(src)}
      onClick={(event) => {
        if (!onOpen) return;
        event.preventDefault();
        onOpen(event.currentTarget);
      }}
    />
  );
}
