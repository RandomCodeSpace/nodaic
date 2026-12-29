// Makes the design of the components closed: CSS of an application can change only the layout. In a layer, a rule with
// `!important` wins against each rule outside of it, also against one with `!important`. So the build adds it to the
// properties of the design. The sources stay without it.
import { readFileSync } from 'node:fs';
import { parse, Rule, type AtRule, type Container, type Plugin, type Root } from 'postcss';

/**
 * The design. An application can still set all other properties with `className`: the place, the size, the margin and
 * the order in a row or a grid.
 */
export const design =
  /^(?:-webkit-|-moz-)?(?:color|color-scheme|background(?:-.+)?|border(?!-spacing).*|box-shadow|outline(?:-.+)?|font(?:-.+)?|line-height|letter-spacing|word-spacing|text-(?!align|overflow|wrap|size-adjust).+|fill(?:-.+)?|stroke(?:-(?!dashoffset).+)?|padding(?:-.+)?|appearance|accent-color|caret-color|list-style(?:-.+)?|backdrop-filter|cursor|user-select|box-sizing|overflow-wrap)$/;

/** With `!important`, an earlier layer is stronger. `prose` is the closed part of `text`. */
export const order = ['base', 'look', 'text', 'parts', 'prose', 'guard']
  .map((name) => `nodaic.${name}`)
  .join(',');

/** A token of a look is closed too. A component sets other variables, for example the place of a slider. */
const token = /^--nd-/;

function important(container: Container, name: RegExp): void {
  container.walkDecls((declaration) => {
    // A keyframe cannot have it.
    const rule = declaration.parent?.parent;
    if (rule?.type === 'atrule' && 'name' in rule && rule.name.endsWith('keyframes')) return;
    if (name.test(declaration.prop)) declaration.important = true;
  });
}

/** `packages/ui/src/styles/guard.css` is the pattern for the guard of each file. */
const guard = new URL('../packages/ui/src/styles/guard.css', import.meta.url);

/** These are a part of a sentence. */
const words = new Set(
  ['link', 'code', 'kbd', 'highlight', 'file-link', 'icon', 'text', 'time', 'hidden'].map(
    (name) => `nd-${name}`,
  ),
);

/**
 * Elements without a class, for a rule about all of them. `:--html` and `:--shape` in the CSS are these names, because a
 * browser finds a rule also by the name of an element. A selector for "each element" would cost time everywhere.
 */
const elements = {
  ':--html':
    'a, abbr, article, aside, audio, b, blockquote, button, caption, cite, code, col, colgroup, dd, del, details, dfn, ' +
    'div, dl, dt, em, fieldset, figcaption, figure, footer, form, h1, h2, h3, h4, h5, h6, header, hr, i, iframe, img, ' +
    'input, ins, kbd, label, legend, li, main, mark, menu, meter, nav, ol, optgroup, option, output, p, picture, pre, ' +
    'progress, q, s, samp, section, select, small, span, strong, sub, summary, sup, table, tbody, td, textarea, ' +
    'tfoot, th, thead, time, tr, u, ul, var, video',
  ':--shape':
    'circle, ellipse, foreignObject, g, image, line, marker, path, polygon, polyline, rect, text, textPath, tspan, use',
};

/**
 * `:--text` in the CSS is an element that is the text of a `Prose` itself. It is not in a component in this text, not in
 * a drawing, and not in a block of code that a library colored. A second `Prose` in such a component has `data-inner`,
 * and its elements are a text again. The cells of an `AnswerTable` are a text too, as in the table that it replaces.
 *
 * A browser stops at the first part of a `:where()` that fits. The first parts find nearly each text with a look at one,
 * two or three parents. Without them, the styles of 1,000 texts take 61 ms and not 50 ms (measured in Chromium).
 */
const plain = ':not([class], svg)';
const text =
  ':where(:not([class^="nd-"], pre[class])):where(' +
  `.nd-prose > *, .nd-prose > ${plain} > *, .nd-prose > ${plain} > ${plain} > *, ` +
  ':not(svg *, pre[class] *, .nd-prose [class^="nd-"]:not(.nd-prose, .nd-prose-table, .nd-answer) :not(.nd-prose[data-inner] *)))';

/** The classes of Nodaic that the CSS has a rule for. `nd-part` is for an element without a rule. */
export function classesOf(root: Root): string[] {
  const classes = new Set(['nd-part']);
  root.walkRules((rule) => {
    for (const [, name = ''] of rule.selector.matchAll(/\.(nd-[\w-]+)/g)) classes.add(name);
  });
  return [...classes].toSorted();
}

/**
 * Adds the guard. The elements without a class are the ones with `all: revert` in the layer of the guard. Their
 * selectors get no specificity.
 */
function addGuard(root: Root, classes: readonly string[]): void {
  const pattern = parse(readFileSync(guard, 'utf8'));
  const lists: Record<string, readonly string[]> = {
    '.nd-each': classes,
    '.nd-block': classes.filter((name) => !words.has(name)),
    '.nd-word': classes.filter((name) => words.has(name)),
  };
  const others: string[] = [];
  root.walkAtRules('layer', (layer) => {
    if (layer.params !== 'nodaic.guard') return;
    layer.walkDecls('all', ({ parent: rule }) => {
      if (!(rule instanceof Rule)) return;
      others.push(...rule.selectors.map((selector) => `:where(${selector})`));
      rule.remove();
    });
  });
  const bare: Rule[] = [];
  pattern.walkRules((rule) => {
    const name = /\.nd-(?:each|block|word)\b/.exec(rule.selector)?.[0] ?? '';
    const list = (lists[name] ?? []).map((each) => rule.selector.replace(name, `.${each}`));
    if (name === '.nd-each' && others.length > 0) bare.push(rule.clone({ selectors: others }));
    if (list.length > 0) rule.selectors = list;
    else rule.remove();
  });
  // It is after the start of a component, because an element without a class continues the component.
  pattern.walkAtRules('layer', (layer) => {
    layer.append(bare);
  });
  root.append(pattern.nodes);
}

/** The guard cannot name `::before` and `::after`, so each one with a content gets the same size as an element here. */
function addSizing(layer: AtRule): void {
  // Some tools write one colon.
  layer.walkRules(/::?(?:before|after)\b/, (rule) => {
    const content = rule.nodes.find((node) => node.type === 'decl' && node.prop === 'content');
    if (content?.type === 'decl' && content.value !== 'none')
      content.cloneBefore({ prop: 'box-sizing', value: 'border-box' });
  });
}

/**
 * The attribute `data-nd-motion` does the same as the setting of the system. With `steps`, a component can then give a
 * mark of running work its movement back.
 */
function addMotion(layer: AtRule): void {
  layer.walkAtRules('media', (media) => {
    if (!media.params.includes('prefers-reduced-motion') || media.params.includes('no-preference')) return;
    if (media.params !== '(prefers-reduced-motion: reduce)' || media.parent !== layer)
      throw media.error('Write "@media (prefers-reduced-motion: reduce)" alone, and not in a rule.');
    const rules = media.clone().nodes ?? [];
    for (const rule of rules)
      if (rule.type === 'rule')
        rule.selectors = rule.selectors.map(
          (selector) => `:where([data-nd-motion='less'], [data-nd-motion='steps']) ${selector}`,
        );
    media.after(rules);
  });
}

function close(root: Root, classes: readonly string[] | undefined): void {
  root.walkRules(/:--/, (rule) => {
    for (const [name, list] of Object.entries(elements))
      rule.selector = rule.selector.replaceAll(name, `:is(${list})`);
    rule.selector = rule.selector.replaceAll(':--text', text);
  });
  if (classes) addGuard(root, classes);
  root.walkAtRules('layer', (layer) => {
    if (layer.params === 'nodaic.parts') {
      addSizing(layer);
      addMotion(layer);
    }
    if (layer.params === 'nodaic.parts' || layer.params === 'nodaic.guard') important(layer, design);
    if (layer.params === 'nodaic.look') important(layer, token);
    if (layer.params !== 'nodaic.text') return;
    // A component in a text must stay stronger than the text. So the closed part goes to a layer after `parts`.
    const prose = layer.clone({ params: 'nodaic.prose' });
    // A movement has one definition. An empty copy in a later layer would win.
    prose.walkAtRules(/keyframes$/, (movement) => {
      movement.remove();
    });
    prose.walkDecls((declaration) => {
      if (design.test(declaration.prop)) declaration.important = true;
      else declaration.remove();
    });
    layer.walkDecls((declaration) => {
      if (design.test(declaration.prop)) declaration.remove();
    });
    layer.after(prose);
  });
}

/** For the tests and the documentation, which use the sources. A file with the order of the layers gets the guard. */
export const closed: Plugin = {
  postcssPlugin: 'nodaic-closed',
  Once(root) {
    let complete = false;
    root.walkAtRules('layer', (layer) => {
      if (layer.nodes || !layer.params.startsWith('nodaic.guard,')) return;
      layer.params = order;
      complete = true;
    });
    close(root, complete ? classesOf(root) : undefined);
  },
};

/**
 * For the build. The guard is for these classes, or for all classes of the file.
 */
export function closeCss(css: string, from: string, classes?: readonly string[]): string {
  const root = parse(css, { from });
  close(root, classes ?? (css.includes('@layer nodaic.parts') ? classesOf(root) : undefined));
  return root.toString();
}
