import { cx } from '@nodaic/ui/internal';
import { createElement, type ReactNode } from 'react';
import { rgbOf, toneOfStyles } from '../color.ts';
import { foreignHref } from '../foreign-href.ts';

// Makes React elements from the SVG text of the library. Only what is in these two lists goes into the page,
// so a text from a user or from an assistant can never add a script, an event, a style or a foreign address.
const tags = new Set(
  'svg g path rect circle ellipse line polygon polyline text tspan title desc a defs linearGradient radialGradient stop clipPath pattern marker'.split(
    ' ',
  ),
);
const attributes = new Set(
  (
    'class viewBox width height fill stroke d transform x y x1 y1 x2 y2 cx cy r rx ry dx dy points offset id href ' +
    'text-anchor dominant-baseline font-size font-weight font-style text-decoration letter-spacing xml:space ' +
    'fill-opacity stroke-opacity opacity stroke-width stroke-linecap stroke-linejoin stroke-dasharray ' +
    'stroke-dashoffset stop-color stop-opacity gradientUnits gradientTransform clip-path fill-rule ' +
    'patternUnits patternTransform preserveAspectRatio markerWidth markerHeight refX refY orient markerUnits ' +
    'marker-start marker-mid marker-end textLength lengthAdjust'
  ).split(' '),
);

const names = new Map([['class', 'className']]);

/** React writes `text-anchor` as `textAnchor`, and `xml:space` as `xmlSpace`. */
function nameOf(attribute: string): string {
  let name = names.get(attribute);
  if (name === undefined) {
    name = attribute.replaceAll(/[-:]([a-z])/g, (_, letter: string) => letter.toUpperCase());
    names.set(attribute, name);
  }
  return name;
}

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decode(text: string): string {
  return text.replaceAll(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, decimal, hex, name) => {
    if (name) return entities[String(name)] ?? all;
    const code = decimal ? Number(decimal) : parseInt(String(hex), 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
}

/** An address in a value is only good if it is a part of the same diagram. */
function isLocal(value: string): boolean {
  // A color after the address is for the case that the part is not there.
  return !/url\(|image|expression|@/i.test(value.replace(/^url\(#[\w-]+\)/, ''));
}

type Props = Record<string, string | undefined>;

function propsOf(tag: string, source: string): Props {
  const props: Props = {};
  let style = '';
  for (const [, name = '', raw = ''] of source.matchAll(/([\w:-]+)="([^"]*)"/g)) {
    const value = decode(raw);
    if (name === 'style') style = value;
    else if (name === 'href') {
      const href = tag === 'a' ? foreignHref(value) : undefined;
      // The application stays open.
      if (href !== undefined) Object.assign(props, { href, target: '_blank', rel: 'noopener noreferrer' });
    } else if (attributes.has(name) && isLocal(value)) props[nameOf(name)] = value;
  }
  // The library writes only the radius of a corner and what the author wants as a `style`.
  const own: string[] = [];
  for (const part of style.split(';')) {
    const name = part.slice(0, part.indexOf(':')).trim();
    // The radius belongs to the look, and not all browsers read `var()` in this attribute.
    if (name === 'rx') props['className'] = cx('nd-mermaid-round', props['className']);
    else if (name === 'fill' || name === 'stroke') own.push(part);
  }
  for (const name of ['fill', 'stroke']) {
    const value = props[name];
    if (value === undefined || rgbOf(value) === null) continue;
    own.push(`${name}:${value}`);
    Reflect.deleteProperty(props, name);
  }
  tint(tag, props, own);
  return props;
}

/** A color of the author becomes a tone of the look. The CSS gives the tone its colors. */
function tint(tag: string, props: Props, styles: readonly string[]): void {
  const tone = toneOfStyles(styles);
  if (tone === undefined) return;
  // White on red is correct only on the red of the author. So a grey text keeps the color of the look.
  if ((tag === 'text' || tag === 'tspan') && tone === 'neutral') return;
  const isPoint =
    tag === 'circle' && (/\bpele-point\b/.test(props['className'] ?? '') || Number(props['r'] ?? 99) <= 8);
  const isLine = props['fill'] === 'none' || !styles.some((style) => style.trim().startsWith('fill'));
  props['data-tone'] = tone;
  props['data-tint'] =
    tag === 'text' || tag === 'tspan' ? 'text' : isPoint ? 'point' : isLine ? 'line' : 'shape';
}

/** What is in the first element, the `svg`. */
export function svgToReact(source: string): ReactNode[] {
  interface Level {
    tag: string;
    props: Props;
    children: ReactNode[];
    /** This part is not in the list, so its content is not either. */
    off: boolean;
  }
  const top: Level = { tag: '', props: {}, children: [], off: false };
  const stack = [top];
  for (const [, end, tag = '', rest = '', closed, text] of source.matchAll(
    /<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>|([^<]+)/g,
  )) {
    const level = stack.at(-1) ?? top;
    if (text !== undefined) {
      if (!level.off && ['text', 'tspan', 'title', 'desc'].includes(level.tag))
        level.children.push(decode(text));
      continue;
    }
    if (!end) {
      const off = level.off || !tags.has(tag);
      stack.push({ tag, props: off ? {} : propsOf(tag, rest), children: [], off });
      if (!closed) continue;
    }
    const done = stack.length > 1 ? stack.pop() : undefined;
    const parent = stack.at(-1) ?? top;
    if (!done || done.off) continue;
    // The first `svg` is the frame. The caller makes its own one.
    if (parent === top) return done.children;
    // A link without a good address is only its content.
    const type = done.tag === 'a' && !done.props['href'] ? 'g' : done.tag;
    parent.children.push(
      createElement(type, { ...done.props, key: parent.children.length }, ...done.children),
    );
  }
  throw new Error('The diagram has no picture.');
}
