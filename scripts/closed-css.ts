// Makes the design of the components closed: CSS of an application can change only the layout. In a layer, a rule with
// `!important` wins against each rule outside of it, also against one with `!important`. So the build adds it to the
// properties of the design. The sources stay without it.
import postcss, { type Container, type Plugin } from 'postcss';

/**
 * The design. An application can still set all other properties with `className`: the place, the size, the margin and
 * the order in a row or a grid.
 */
export const design =
  /^(?:-webkit-|-moz-)?(?:color|color-scheme|background(?:-.+)?|border(?!-spacing).*|box-shadow|outline(?:-.+)?|font(?:-.+)?|line-height|letter-spacing|word-spacing|text-(?!align|overflow|wrap|size-adjust).+|fill(?:-.+)?|stroke(?:-(?!dashoffset).+)?|padding(?:-.+)?|appearance|accent-color|caret-color|list-style(?:-.+)?|backdrop-filter|cursor|user-select)$/;

/** With `!important`, an earlier layer is stronger. `prose` is the closed part of `text`. */
const order = ['base', 'look', 'text', 'parts', 'prose', 'guard'].map((name) => `nodaic.${name}`).join(', ');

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

export const closed: Plugin = {
  postcssPlugin: 'nodaic-closed',
  Once(root) {
    root.walkAtRules('layer', (layer) => {
      if (!layer.nodes && layer.params.startsWith('nodaic.guard,')) layer.params = order;
      if (layer.params === 'nodaic.parts' || layer.params === 'nodaic.guard') important(layer, design);
      if (layer.params === 'nodaic.look') important(layer, token);
      if (layer.params !== 'nodaic.text') return;
      // A component in a text must stay stronger than the text. So the closed part goes to a layer after `parts`.
      const prose = layer.clone({ params: 'nodaic.prose' });
      prose.walkDecls((declaration) => {
        if (design.test(declaration.prop)) declaration.important = true;
        else declaration.remove();
      });
      layer.walkDecls((declaration) => {
        if (design.test(declaration.prop)) declaration.remove();
      });
      layer.after(prose);
    });
  },
};

/** For the build. Its first step removes the line with the order of the layers, so a file with `guard` gets a new one. */
export function closeCss(css: string, from: string): string {
  const result = postcss([closed]).process(css, { from, map: false }).css;
  return css.includes('@layer nodaic.guard') ? `@layer ${order};\n${result}` : result;
}
