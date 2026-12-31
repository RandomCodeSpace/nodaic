// The page of one component in the test of the budgets. Each component has a page of its own, so the listeners that all
// components share are new for each one.
import { count, countListeners, countObserved, learnClock, ran } from './watch.ts';
import '../packages/ui/src/styles/index.css';
import '../packages/ui/src/looks/paper.css';
import '../packages/chat/src/styles.css';
import '../packages/table/src/styles.css';
import '../packages/dates/src/styles.css';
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

const page: BudgetPage = {
  names: Object.keys(forms),
  missing,
  draw: (name, number) => {
    const form = forms[name];
    if (form) flushSync(() => root.render(draw(form, number)));
  },
  count: () => ({
    elements: document.querySelectorAll('*').length,
    listeners: countListeners(),
    observers: count.observers,
    observed: countObserved(),
  }),
  rest: () => {
    count.commits = 0;
    ran.clear();
  },
  work: () => [...ran, ...(count.commits > 0 ? ['React draws again'] : [])],
};
Object.assign(window, { budget: page });
