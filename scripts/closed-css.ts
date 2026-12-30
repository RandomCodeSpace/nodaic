// Makes the design of the components closed: CSS of an application can change only the layout. In a layer, a rule with
// `!important` wins against each rule outside of it, also against one with `!important`. So the build adds it to the
// properties of the design. The sources stay without it.
import { readFileSync } from 'node:fs';
import { list as parts, parse, Rule, type AtRule, type Container, type Plugin, type Root } from 'postcss';

/**
 * The design. An application can still set all other properties with `className`: the place, the size, the margin and
 * the order in a row or a grid.
 */
export const design =
  /^(?:-webkit-|-moz-)?(?:color|color-scheme|background(?:-.+)?|border(?!-spacing).*|box-shadow|outline(?:-.+)?|font(?:-.+)?|line-height|letter-spacing|word-spacing|text-(?!align|overflow|wrap|size-adjust).+|fill(?:-.+)?|stroke(?:-(?!dashoffset).+)?|padding(?:-.+)?|appearance|accent-color|caret-color|list-style(?:-.+)?|backdrop-filter|cursor|user-select|box-sizing|overflow-wrap|corner-shape)$/;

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

/** The first rule of `packages/ui/src/styles/guard.css` is also for the elements of a component without a class. */
const guard = new URL('../packages/ui/src/styles/guard.css', import.meta.url);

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
 * and its elements are a text again.
 *
 * A browser stops at the first part of a `:where()` that fits. The first parts find nearly each text with a look at one,
 * two or three parents. Without them, the styles of 1,000 texts take 61 ms and not 50 ms (measured in Chromium).
 */
const plain = ':not([class], svg)';
const text =
  ':where(:not(.nd, pre[class])):where(' +
  `.nd-prose > *, .nd-prose > ${plain} > *, .nd-prose > ${plain} > ${plain} > *, ` +
  ':not(svg *, pre[class] *, .nd-prose .nd:not(.nd-prose, .nd-prose-table, .nd-prose-card, .nd-answer) :not(.nd-prose[data-inner] *)))';

/**
 * An element without a class has `all: revert` in the layer of the guard. It means the design only, as for an element
 * with a class, and the selector gets no specificity.
 */
function guardOthers(root: Root): void {
  const others: string[] = [];
  root.walkAtRules('layer', (layer) => {
    if (layer.params !== 'nodaic.guard') return;
    layer.walkDecls('all', ({ parent: rule }) => {
      if (!(rule instanceof Rule)) return;
      others.push(...rule.selectors.map((selector) => `:where(${selector})`));
      rule.remove();
    });
  });
  if (others.length === 0) return;
  // It is after the start of a component, because an element without a class continues the component.
  parse(readFileSync(guard, 'utf8')).walkRules(':where(.nd)', (rule) => {
    const layer = parse('@layer nodaic.guard {}').first;
    if (layer?.type !== 'atrule') return;
    layer.append(rule.clone({ selectors: others }));
    root.append(layer);
  });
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
 * Each corner with a radius of the look also has the form of the look. A browser that does not know the form draws a normal
 * corner. What is round in each look, for example a dot or a tag, stays round.
 */
function addCorners(layer: AtRule): void {
  layer.walkDecls('border-radius', (radius) => {
    if (/^(?:0|revert)$/.test(radius.value)) return;
    const own = /var\(--nd-radius-(?!tag)/.test(radius.value) ? 'var(--nd-corner)' : 'round';
    // A later rule can make a button round, so it also says the form.
    radius.cloneAfter({ prop: 'corner-shape', value: radius.value === 'inherit' ? 'inherit' : own });
  });
}

/**
 * Each size of a look has a height of its line on whole pixels. As a factor, a line is 18.85 px high, and all below it stands
 * between two pixels. A rule that sets a height itself keeps it.
 */
function addLines(layer: AtRule): void {
  layer.walkDecls('font-size', (size) => {
    const inherited = size.value === 'inherit';
    const name = /^var\((--nd-(?:text|title)-[\w-]+|--nd-head-size)\)$/.exec(size.value)?.[1];
    if (!(name || inherited) || !(size.parent instanceof Rule)) return;
    const own = size.parent.nodes.some(
      (node) => node.type === 'decl' && /^(?:line-height|font)$/.test(node.prop),
    );
    if (own) return;
    const line = name ? `var(${name.replace(/-size$/, '')}-line)` : 'inherit';
    size.cloneAfter({ prop: 'line-height', value: line });
  });
}

/** Puts a condition at the element of a selector, and before its `::before`. */
function onElement(selector: string, condition: string): string {
  const pseudo = /::?(?:before|after)$|::[\w-]+(?:\([^()]*\))?$/.exec(selector)?.[0] ?? '';
  return selector.slice(0, selector.length - pseudo.length) + condition + pseudo;
}

/**
 * The attribute `data-nd-motion` does the same as the setting of the system: `less`. With `steps`, a component can then give
 * a mark of running work its movement back. With `none`, this mark stands still too. With `full`, the setting of the
 * system has no effect.
 *
 * Each rule names the class of its mark, so a change of the attribute on a large page calculates only the marks again.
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
          (selector) =>
            `:where([data-nd-motion='less'], [data-nd-motion='steps'], [data-nd-motion='none']) ${selector}`,
        );
    media.after(rules);
    for (const rule of media.nodes ?? [])
      if (rule.type === 'rule')
        rule.selectors = rule.selectors.map((selector) =>
          onElement(selector, ":where(:not([data-nd-motion='full'], [data-nd-motion='full'] *))"),
        );
  });
  // A region can say that its marks are still. Then they have no animation at all, and not one that waits.
  layer.walkDecls(/^animation(?:-name)?$/, (decl) => {
    // Of the rules that change only the name, the ones for a motion are of a mark. The others are of a soft edge.
    const { parent } = decl;
    if (
      decl.prop === 'animation-name' &&
      !(parent instanceof Rule && parent.selector.includes('data-nd-motion'))
    )
      return;
    decl.value = parts
      .comma(decl.value)
      .map((part) =>
        decl.prop === 'animation-name' || /\binfinite\b/.test(part)
          ? part.replace(/^nd-[\w-]+/, (name) => `var(--nd-marks-name, ${name})`)
          : part,
      )
      .join(', ');
  });
  const marks = new Map<Rule, string>();
  layer.walkDecls('animation', ({ value, parent }) => {
    if (
      !/\binfinite\b/.test(value) ||
      !(parent instanceof Rule) ||
      parent.selector.includes('data-nd-motion')
    )
      return;
    // A mark that comes late still comes late.
    const others = parts.comma(value).filter((part) => !/\binfinite\b/.test(part));
    marks.set(parent, others.join(', ') || 'none');
  });
  for (const [rule, value] of marks) {
    const still = rule.clone({ nodes: [] });
    still.append({ prop: 'animation', value });
    // A rule in a rule names its parent with `&`.
    const inside = rule.parent instanceof Rule;
    still.selectors = rule.selectors.map(
      (selector) => `[data-nd-motion='none'] ${inside && !selector.includes('&') ? '& ' : ''}${selector}`,
    );
    rule.after(still);
  }
}

function close(root: Root): void {
  root.walkRules(/:--/, (rule) => {
    for (const [name, list] of Object.entries(elements))
      rule.selector = rule.selector.replaceAll(name, `:is(${list})`);
    rule.selector = rule.selector.replaceAll(':--text', text);
  });
  guardOthers(root);
  root.walkAtRules('layer', (layer) => {
    if (layer.params === 'nodaic.parts') {
      addSizing(layer);
      addCorners(layer);
      addLines(layer);
      addMotion(layer);
    }
    if (layer.params === 'nodaic.parts' || layer.params === 'nodaic.guard') important(layer, design);
    if (layer.params === 'nodaic.look') important(layer, token);
    if (layer.params !== 'nodaic.text') return;
    // Code and pictures in a text have the corners of the parts beside them.
    addCorners(layer);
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

/** For the tests and the documentation, which use the sources. */
export const closed: Plugin = {
  postcssPlugin: 'nodaic-closed',
  Once(root) {
    root.walkAtRules('layer', (layer) => {
      if (!layer.nodes && layer.params.startsWith('nodaic.guard,')) layer.params = order;
    });
    close(root);
  },
};

/** For the build. */
export function closeCss(css: string, from: string): string {
  const root = parse(css, { from });
  close(root);
  return root.toString();
}
