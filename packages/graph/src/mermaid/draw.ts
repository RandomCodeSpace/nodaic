import type { parse as Parse, render as Render } from 'pele/core';
import type { ReactNode } from 'react';
import { measureText } from './measure.ts';
import { svgToReact } from './svg.tsx';

export interface Library {
  parse: typeof Parse;
  render: typeof Render;
}

/** A diagram that is not a flowchart. */
export interface Drawing {
  kind: string;
  /** The title of the diagram, if the text has one. */
  label: string | undefined;
  description: string | undefined;
  width: number;
  height: number;
  hasLinks: boolean;
  content: ReactNode[];
}

/**
 * The colors of an author are for one background only, and Nodaic has four. So the look decides.
 * An empty line stays, because an error says the number of the line.
 */
function withoutColors(text: string): string {
  return text.replaceAll(/^[ \t]*(?:style[ \t]+\S+[ \t]+[\w-]+[ \t]*:|(?:classDef|linkStyle)[ \t]).*$/gm, '');
}

/** The same text gets the same names, and two texts on a page get different ones. */
function prefixOf(text: string): string {
  let hash = 0;
  for (const letter of text) hash = (Math.imul(hash, 31) + (letter.codePointAt(0) ?? 0)) | 0;
  return `nd${(hash >>> 0).toString(36)}`;
}

/** Draws with the SVG library, and gives React elements. It throws an error with the line if the text is wrong. */
export function draw(source: string, { parse, render }: Library): Drawing {
  const text = withoutColors(source);
  const model: { accTitle?: string | undefined; accDescr?: string | undefined; title?: string | undefined } =
    parse(text, { maxEdges: 2000 });
  const { svg, width, height, links, type } = render(text, {
    fontSize: 14,
    measurer: { width: (letters, size, style) => measureText(letters, size, (style & 1) === 1) },
    idPrefix: prefixOf(source),
    images: false,
    linkSchemes: ['http', 'https', 'mailto'],
    maxEdges: 2000,
  });
  return {
    kind: type,
    label: model.accTitle || model.title,
    description: model.accDescr,
    width: Math.ceil(width),
    height: Math.ceil(height),
    hasLinks: links.length > 0,
    content: svgToReact(svg),
  };
}
