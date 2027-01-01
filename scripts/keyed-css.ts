// Gives each selector a key. A browser finds the rules for an element by the class, the id, the attribute or the element
// name in the last part of a selector. A last part such as `:is(.a, .b)` or `*` has none of them, so the browser tries
// that rule on each element of the page, also on a page without a part of Nodaic.
import { parse, type Rule } from 'postcss';
import parser, { type Node, type Pseudo, type Selector } from 'postcss-selector-parser';

/** Browsers have a list of their own for these. */
const states = new Set([':root', ':focus', ':focus-visible']);

/** What comes after the last combinator. */
function lastPart(selector: Selector): Node[] {
  const at = selector.nodes.findLastIndex((node) => node.type === 'combinator');
  return selector.nodes.slice(at + 1);
}

const isChoice = (node: Node): node is Pseudo =>
  node.type === 'pseudo' && (node.value === ':is' || node.value === ':where');

function hasKey(selector: Selector): boolean {
  return lastPart(selector).some(
    (node) =>
      node.type === 'class' ||
      node.type === 'id' ||
      node.type === 'tag' ||
      // Nearly each element has a class, so this attribute does not help.
      (node.type === 'attribute' && node.attribute !== 'class') ||
      (node.type === 'pseudo' && states.has(node.value)) ||
      (isChoice(node) && node.nodes.length === 1 && node.nodes.every(hasKey)),
  );
}

type Weight = readonly [ids: number, classes: number, names: number];

const compare = (a: Weight, b: Weight): number => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

function strongest(selectors: readonly Selector[]): Weight {
  return selectors.map(weightOf).toSorted(compare).at(-1) ?? [0, 0, 0];
}

function weightOfNode(node: Node): Weight {
  if (node.type === 'id') return [1, 0, 0];
  if (node.type === 'class' || node.type === 'attribute') return [0, 1, 0];
  if (node.type === 'tag') return [0, 0, 1];
  if (node.type !== 'pseudo' || node.value === ':where') return [0, 0, 0];
  if ([':is', ':not', ':has'].includes(node.value)) return strongest(node.nodes);
  return parser.isPseudoElement(node) ? [0, 0, 1] : [0, 1, 0];
}

function weightOf(selector: Selector): Weight {
  return selector.nodes
    .map(weightOfNode)
    .reduce<Weight>((sum, next) => [sum[0] + next[0], sum[1] + next[1], sum[2] + next[2]], [0, 0, 0]);
}

/** The same selector with one part of the choice. Without `:is()` around it, if that means the same. */
function withPart(selector: Selector, choice: Pseudo, part: Selector): Selector {
  const { nodes } = selector;
  const at = nodes.indexOf(choice);
  const start = nodes.length - lastPart(selector).length;
  const simple = part.nodes.every((node) => node.type !== 'combinator');
  const named = part.nodes[0]?.type === 'tag';
  const text = nodes.map(String);
  if (choice.value === ':is' && (simple ? !named || nodes[start]?.type !== 'tag' : start === 0)) {
    text[at] = '';
    // An element name must be the first in its part.
    text.splice(simple && !named ? at : start, 0, String(part).trim());
  } else {
    text[at] = `${choice.value}(${String(part).trim()})`;
  }
  return parser().astSync(text.join('')).first;
}

function split(selector: Selector): Selector[] {
  if (hasKey(selector)) return [selector];
  for (const node of lastPart(selector)) {
    if (!isChoice(node)) continue;
    const parts = node.nodes.flatMap(split);
    if (!parts.every(hasKey)) continue;
    const [first, ...others] = parts.map(weightOf);
    if (node.value === ':is' && first && others.some((weight) => compare(first, weight) !== 0))
      throw new Error(
        `The parts of ":is()" in "${String(selector).trim()}" have a different specificity. ` +
          'Write one selector for each part, or use ":where()".',
      );
    return parts.map((part) => withPart(selector, node, part));
  }
  return [selector];
}

function eachRule(css: string, action: (rule: Rule, selectors: Selector[]) => void): string {
  const root = parse(css);
  root.walkRules((rule) => {
    const { parent } = rule;
    if (parent?.type === 'atrule' && 'name' in parent && parent.name.endsWith('keyframes')) return;
    action(rule, parser().astSync(rule.selector).nodes);
  });
  return root.toString();
}

/**
 * A selector that not each browser of an application knows, for example Firefox before 121. In a list of selectors, the
 * build of the application (Lightning CSS, as in Vite) then writes the complete list as one `:is()`, and that has no key.
 */
const isNew = (selector: Selector | string): boolean => String(selector).includes(':has(');

/**
 * Writes `:is(.a, .b):hover` as `.a:hover, .b:hover`, and each selector with `:has()` as a rule of its own. The CSS must have
 * no nesting.
 */
export function keyCss(css: string): string {
  return eachRule(css, (rule, selectors) => {
    const list = selectors.every(hasKey)
      ? selectors.map((selector) => String(selector).trim())
      : [...new Set(selectors.flatMap(split).map((selector) => String(selector).trim()))];
    const known = list.filter((selector) => !isNew(selector));
    const rules = [...(known.length > 0 ? [known.join(',')] : []), ...list.filter(isNew)];
    rule.selector = rules[0] ?? rule.selector;
    // They have the same declarations, so their order means nothing.
    for (const selector of rules.slice(1).toReversed()) rule.after(rule.clone({ selector }));
  });
}

/** The selectors that a browser tries on each element. */
export function keyless(css: string): string[] {
  const result = new Set<string>();
  eachRule(css, (_, selectors) => {
    for (const selector of selectors) if (!hasKey(selector)) result.add(String(selector).trim());
  });
  return [...result];
}

/** The specificity of each selector in a list, for the tests. */
export function weights(selector: string): string[] {
  return parser()
    .astSync(selector)
    .nodes.map((one) => weightOf(one).join(','));
}

/** A class or an id in the last part. An element without it cannot match, so the browser does not try the rule on it. */
const hasClass = (selector: Selector): boolean =>
  lastPart(selector).some(
    (node) =>
      node.type === 'class' ||
      node.type === 'id' ||
      (isChoice(node) && node.nodes.every((one) => hasClass(one))),
  );

/** What the budget of the CSS counts. `general` selectors end only with an attribute or the name of an element. */
export function countCss(css: string): { rules: number; selectors: number; has: number; general: number } {
  const count = { rules: 0, selectors: 0, has: 0, general: 0 };
  eachRule(css, (rule, selectors) => {
    count.rules += 1;
    count.selectors += selectors.length;
    if (rule.selector.includes(':has(')) count.has += 1;
    count.general += selectors.filter((selector) => !hasClass(selector)).length;
  });
  return count;
}
