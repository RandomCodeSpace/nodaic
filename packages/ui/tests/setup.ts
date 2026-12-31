import '../src/styles/index.css';
import '../src/looks/paper-fonts.css';
import '../src/looks/paper.css';
import '../src/looks/transit-fonts.css';
import '../src/looks/transit.css';
import axe from 'axe-core';
import { beforeEach, expect } from 'vitest';
import type { OpenReason } from '../src/index.ts';

// The width of a text must be the same on each computer. A font that a test uses for the first time, for example the one for
// `em`, would come late and move the text. So all of them are here before the first test.
await Promise.all([...document.fonts].map((font) => font.load()));

// Each test is a new visit. The guard against a second click would take the first click of a test, because its button comes
// under the pointer of the last one.
beforeEach(() => {
  document.dispatchEvent(new Event('wheel'));
});

/** Fails with a short list if axe finds a fault in the page. */
export async function expectNoFaults(
  root: Element = document.body,
  rules: axe.RuleObject = {},
): Promise<void> {
  // A part that comes into view is not complete before its movement ends. A spinner never ends, and an edge follows the scroll.
  for (const animation of document.getAnimations())
    if (
      animation.timeline === document.timeline &&
      animation.effect?.getComputedTiming().endTime !== Infinity
    )
      animation.finish();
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

/** The second argument of `onOpenChange`. It has nothing else, for example nothing of Base UI. */
export function because(reason: OpenReason): unknown {
  return { reason, cancel: expect.any(Function) };
}
