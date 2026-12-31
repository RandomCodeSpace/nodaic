// The page of one component in the test of the budgets. Each component has a page of its own, so the listeners that all
// components share are new for each one.
import {
  count,
  countListeners,
  countPieces,
  countObserved,
  forced,
  learnClock,
  listListeners,
  ran,
} from './watch.ts';
import '../packages/ui/src/styles/index.css';
import '../packages/ui/src/looks/paper.css';
import '../packages/chat/src/styles.css';
import '../packages/table/src/styles.css';
import '../packages/dates/src/styles.css';
import * as React from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { watchClock } from '../packages/ui/src/components/clock.ts';
import type { BudgetPage } from './budget.ts';
import { draw, forms, missing } from './forms.tsx';

learnClock(() =>
  watchClock(
    (now) => now + 1e6,
    () => undefined,
  ),
);
const box = document.createElement('div');
document.body.append(box);
const root = createRoot(box);

/** What opens a part above the page. */
const controls = '[aria-haspopup], [role=combobox], [data-nd-tip], [data-nd-hover]';

// A bundler refuses the name in an import, if this React does not have it.
const { Activity }: Partial<typeof React> = { ...React };
const nameOf = (node: Node): string =>
  node instanceof Element
    ? `${node.localName}.${(node.getAttribute('class') ?? '').replace(/ nd$/, '')}`
    : 'text';
const written: MutationRecord[] = [];
const writes = new MutationObserver((all) => written.push(...all));
writes.observe(document, { subtree: true, childList: true, characterData: true, attributes: true });

const page: BudgetPage = {
  names: Object.keys(forms),
  missing,
  draw: (name, number) => {
    const form = forms[name];
    if (form) flushSync(() => root.render(draw(form, number)));
  },
  show: (name, isVisible) => {
    const form = forms[name];
    if (!form || !Activity) return false;
    flushSync(() =>
      root.render(<Activity mode={isVisible ? 'visible' : 'hidden'}>{draw(form, 1)}</Activity>),
    );
    return true;
  },
  writes: () =>
    [...written.splice(0), ...writes.takeRecords()]
      .filter(({ target, attributeName }) => attributeName !== 'style' || target.parentElement !== box)
      // A spinner blinks with the clock of the page, also if nothing comes back.
      .filter(({ attributeName }) => attributeName !== 'data-dim')
      .map(({ type, target, attributeName, addedNodes, removedNodes }) =>
        type === 'childList'
          ? `${nameOf(target)} +${[...addedNodes].map(nameOf).join()} -${[...removedNodes].map(nameOf).join()}`
          : `${nameOf(target)} ${attributeName ?? 'text'}=${target instanceof Element ? (target.getAttribute(attributeName ?? '') ?? 'none') : ''}`,
      ),
  count: () => ({
    elements: document.querySelectorAll('*').length,
    listeners: countListeners(),
    observers: count.observers,
    observed: countObserved(),
    forced: count.forced,
  }),
  forced: () => Object.fromEntries(forced),
  pieces: () => countPieces(box),
  listeners: listListeners,
  press: () => {
    const control = box.querySelector<HTMLElement>(controls);
    if (!control) return false;
    const { left, top } = control.getBoundingClientRect();
    const at = { bubbles: true, cancelable: true, detail: 1, clientX: left + 4, clientY: top + 4 };
    const mouse = { ...at, pointerType: 'mouse' };
    if (control.matches('[data-nd-tip], [data-nd-hover]'))
      control.dispatchEvent(new PointerEvent('pointerover', mouse));
    else {
      control.dispatchEvent(new PointerEvent('pointerdown', mouse));
      control.dispatchEvent(new MouseEvent('mousedown', at));
      control.focus();
      control.dispatchEvent(new PointerEvent('pointerup', mouse));
      control.dispatchEvent(new MouseEvent('mouseup', at));
      control.dispatchEvent(new PointerEvent('click', mouse));
    }
    return true;
  },
  isOpen: () => document.querySelector('[data-nd-popup], .nd-tooltip') !== null,
  leave: () => {
    const press = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    (document.activeElement ?? document.body).dispatchEvent(press);
    // The pointer goes away too, or the next one would not come to the control.
    const away = { bubbles: true, clientX: 1, clientY: 1, pointerType: 'mouse' };
    document.body.dispatchEvent(new PointerEvent('pointerover', away));
  },
  rest: () => {
    count.commits = 0;
    ran.clear();
  },
  work: () => [...ran, ...(count.commits > 0 ? ['React draws again'] : [])],
};
Object.assign(window, { budget: page });
