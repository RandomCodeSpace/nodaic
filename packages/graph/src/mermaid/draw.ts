import type { parse as Parse, render as Render } from 'pele/core';
import type { ReactNode } from 'react';
import { most, type MermaidLimits } from './fault.ts';
import { measureText } from './measure.ts';
import { withRepairs } from './repair.ts';
import { svgToReact } from './svg.tsx';

export interface Library {
  parse: typeof Parse;
  render: typeof Render;
}

/** A diagram that is not a flowchart. */
export interface Drawing extends Omit<Rendered, 'svg'> {
  content: ReactNode[];
}

/** The same text gets the same names, and two texts on a page get different ones. */
function prefixOf(text: string): string {
  let hash = 0;
  for (const letter of text) hash = (Math.imul(hash, 31) + (letter.codePointAt(0) ?? 0)) | 0;
  return `nd${(hash >>> 0).toString(36)}`;
}

const withTitle =
  /^[ \t]*(?:gantt|pie|timeline|journey|quadrantChart|xychart|radar|packet|C4\w+|sequenceDiagram|treemap|sankey)/m;

/** The text without its title, for a part that shows the title above the drawing. The number of lines stays. */
function untitled(text: string): string {
  if (!withTitle.test(text)) return text;
  return text
    .replace(/^(\s*---[ \t]*\n(?:(?![ \t]*---).*\n)*?)[ \t]*title[ \t]*:.*$/, '$1')
    .replace(/^([ \t]*pie(?:[ \t]+showData)?)[ \t]+title\b.*$/m, '$1')
    .replace(/^[ \t]*title\b(?![ \t]*(?:--|->|\[|:::)).*$/m, '');
}

export interface DrawOptions {
  limits?: Required<MermaidLimits> | undefined;
  /** The title is above the drawing, so it is not in it. */
  bare?: boolean;
}

interface Rendered {
  kind: string;
  /** The title of the diagram, if the text has one. */
  label: string | undefined;
  description: string | undefined;
  width: number;
  height: number;
  hasLinks: boolean;
  svg: string;
}

/** Draws with the SVG library. It throws an error with the line if the text is wrong. */
export function renderText(
  source: string,
  { parse, render }: Library,
  { limits = most, bare = false }: DrawOptions = {},
): Rendered {
  const allowed = { limit: limits.text, maxEdges: limits.edges };
  return withRepairs(source, (text) => {
    const model: {
      accTitle?: string | undefined;
      accDescr?: string | undefined;
      title?: string | undefined;
    } = parse(text, allowed);
    const options = {
      fontSize: 14,
      measurer: {
        width: (letters: string, size: number, style: number): number =>
          measureText(letters, size, (style & 1) === 1),
      },
      idPrefix: prefixOf(source),
      images: false,
      linkSchemes: ['http', 'https', 'mailto'],
      // A picture with more parts than this makes the page slow.
      outputLimit: 2_000_000,
      ...allowed,
    };
    const { svg, width, height, links, type } = bare
      ? withRepairs(untitled(text), (one) => render(one, options))
      : render(text, options);
    return {
      kind: type,
      label: model.accTitle || model.title,
      description: model.accDescr,
      width: Math.ceil(width),
      height: Math.ceil(height),
      hasLinks: links.length > 0,
      svg,
    };
  });
}

/** The same as React elements. */
export function draw(source: string, library: Library, options?: DrawOptions): Drawing {
  const { svg, ...drawing } = renderText(source, library, options);
  return { ...drawing, content: svgToReact(svg) };
}
