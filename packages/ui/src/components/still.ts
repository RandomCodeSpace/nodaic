// A part that stays as it is, for example a complete paragraph of an answer. A long text has hundreds of elements. React needs
// time for each one of them in each new list, so it knows only the first element. The content comes from the same elements as
// for React, but as nodes of the page, and each next drawing only copies them. There is no markup from a string, so a strict
// content policy permits it and no text can become code.
import { Fragment, isValidElement, type MouseEvent, type ReactElement, type ReactNode } from 'react';
import { safeHref } from './safe-href.ts';

type Press = (event: MouseEvent) => void;

export interface Still {
  /** Puts a copy of the content into its element. Give it to React as the `ref`. */
  fill: (element: Element | null) => void;
  /** The listener for the element, if a part of the content has a press. */
  onClick: Press | undefined;
}

/** What React calls an attribute, and what HTML calls it. */
const names: Readonly<Record<string, string>> = { className: 'class', dateTime: 'datetime' };
/** What a drawing can have. All others have another name in React, or do more than to draw. */
const ofDrawings: ReadonlySet<string> = new Set([
  'aria-hidden',
  'className',
  'children',
  'd',
  'data-side',
  'focusable',
  'height',
  'viewBox',
  'width',
]);
const drawings = 'http://www.w3.org/2000/svg';
/** They have no value: they are there or not. */
const switches: ReadonlySet<string> = new Set(['checked', 'disabled', 'hidden']);
const pressName = 'data-nd-press';

/** React must draw this part. */
const alive = Symbol('alive');

interface Pen {
  presses: Press[];
  pure: ReadonlySet<unknown>;
}

function addAttribute(element: Element, name: string, value: unknown, { presses }: Pen): void {
  if (value === undefined || value === null || name === 'children') return;
  if (name === 'onClick' && typeof value === 'function') {
    element.setAttribute(pressName, String(presses.length));
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the attribute has this type
    presses.push(value as Press);
    return;
  }
  const isWord = /^(?:aria|data)-/.test(name);
  if (typeof value === 'boolean' && !isWord) {
    if (!switches.has(name)) throw alive;
    element.toggleAttribute(name, value);
    return;
  }
  // A style would need a weaker content policy, and all other functions need React.
  if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') throw alive;
  if (/^on/i.test(name)) throw alive;
  const text = name === 'href' ? safeHref(String(value)) : String(value);
  if (text !== undefined) element.setAttribute(names[name] ?? name, text);
}

/** What a component without hooks draws. All icons of Nodaic are such components. */
function drawn({ type, props }: ReactElement<Record<string, unknown>>, { pure }: Pen): ReactNode {
  if (!pure.has(type) && !(typeof type === 'object' && 'glyph' in type)) throw alive;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `forwardRef` gives an object with this function
  const { render } = type as unknown as { render?: (props: object, ref: null) => ReactNode };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a component without hooks is a plain function
  return render ? render(props, null) : (type as unknown as (props: object) => ReactNode)(props);
}

function add(to: Node, node: ReactNode, pen: Pen): void {
  if (node === null || node === undefined || typeof node === 'boolean' || node === '') return;
  if (typeof node === 'string' || typeof node === 'number')
    to.appendChild(document.createTextNode(String(node)));
  else if (Array.isArray(node)) for (const part of node as readonly ReactNode[]) add(to, part, pen);
  else if (isValidElement<Record<string, unknown>>(node)) addElement(to, node, pen);
  else throw alive;
}

function addElement(to: Node, node: ReactElement<Record<string, unknown>>, pen: Pen): void {
  const { type, props } = node;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the type of `children` in React
  const children = props['children'] as ReactNode;
  if (type === Fragment) add(to, children, pen);
  else if (typeof type === 'string') {
    const isDrawing = type === 'svg' || type === 'path';
    if (isDrawing && !Object.keys(props).every((name) => ofDrawings.has(name))) throw alive;
    const element = isDrawing ? document.createElementNS(drawings, type) : document.createElement(type);
    for (const name of Object.keys(props)) addAttribute(element, name, props[name], pen);
    add(element, children, pen);
    to.appendChild(element);
  } else add(to, drawn(node, pen), pen);
}

/**
 * Makes the content of an element. `pure` are the components in it that have no hooks, so a function can call them without
 * React. With a different component, it gives nothing: then React must draw the part.
 */
export function still(content: ReactNode, pure: ReadonlySet<unknown>): Still | undefined {
  const pen: Pen = { presses: [], pure };
  const nodes = document.createDocumentFragment();
  try {
    add(nodes, content, pen);
  } catch (error) {
    if (error === alive) return undefined;
    throw error;
  }
  const { presses } = pen;
  return {
    fill: (element) => element?.replaceChildren(nodes.cloneNode(true)),
    onClick:
      presses.length === 0
        ? undefined
        : (event) => {
            const { target, currentTarget } = event;
            const part = target instanceof Element ? target.closest(`[${pressName}]`) : null;
            if (part && currentTarget.contains(part)) presses[Number(part.getAttribute(pressName))]?.(event);
          },
  };
}
