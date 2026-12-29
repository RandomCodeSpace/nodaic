import '../src/styles/index.css';
import '../src/looks/paper.css';
import '../src/looks/transit.css';
import axe from 'axe-core';
import { expect } from 'vitest';

/** Fails with a short list if axe finds a fault in the page. */
export async function expectNoFaults(
  root: Element = document.body,
  rules: axe.RuleObject = {},
): Promise<void> {
  // Base UI puts empty elements with a role around a dialog in Safari. They only send the focus back.
  const context = { include: [root], exclude: ['[data-base-ui-focus-guard]'] };
  const { violations } = await axe.run(context, {
    // One component is not a complete page.
    rules: { region: { enabled: false }, 'page-has-heading-one': { enabled: false }, ...rules },
  });
  expect(
    violations.flatMap(({ id, nodes }) =>
      nodes.map((node) => `${id}: ${node.html} ${node.failureSummary ?? ''}`),
    ),
  ).toEqual([]);
}

/** Selects the look and the scheme of the complete page. */
export function setLook(look: string, scheme: string): void {
  document.documentElement.dataset['ndLook'] = look;
  document.documentElement.dataset['ndScheme'] = scheme;
}
