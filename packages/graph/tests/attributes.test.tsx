import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { MermaidPicture } from '../src/mermaid/index.ts';
import { samples } from './mermaid-samples.ts';

test('each color, size and weight that the library writes as an attribute has a rule', () => {
  const css = readFileSync(join(import.meta.dirname, '../src/mermaid/mermaid.css'), 'utf8');
  const rules = [...css.matchAll(/:where\(\[([\w-]+)(\^?)='([^']*)'\]\) \{\s*([\w-]+): ([^;]+);/g)].map(
    ([, name = '', start, value = '', property, given = '']) => {
      // The rule gives the value of the attribute, and nothing else.
      expect(property).toBe(name);
      expect(given.replace('px', '').startsWith(value)).toBe(true);
      return { name, value, start: start === '^' };
    },
  );
  expect(rules.length).toBeGreaterThan(50);
  const names = 'fill|stroke|fill-opacity|stroke-width|font-size|font-weight|font-style';
  const missing = new Set<string>();
  for (const [kind, text] of Object.entries(samples)) {
    if (kind === 'flowchart') continue;
    const html = renderToStaticMarkup(<MermaidPicture label="x" text={text} />);
    for (const [, name, value = ''] of html.matchAll(new RegExp(` (${names})="([^"]*)"`, 'g'))) {
      // The address of a gradient is only in the attribute, and the drawing of an icon has the color of its text.
      if (value.startsWith('url(') || value === 'currentColor') continue;
      if (
        !rules.some(
          (rule) => rule.name === name && (rule.start ? value.startsWith(rule.value) : value === rule.value),
        )
      )
        missing.add(`${String(name)}: ${value} (${kind})`);
    }
  }
  expect([...missing]).toEqual([]);
});
