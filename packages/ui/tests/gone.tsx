import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { cdp } from 'vitest/browser';

// Something that lives as long as the page, for example an observer for all tables, must not hold a part that is gone. Such
// a part holds the complete view around it. JavaScript gives all functions of one scope the same memory: an observer that
// is made in an effect also holds the element of this effect, although it does not name it.

/** Only a weak hold on the part, and in a function of its own: a value of the test itself would hold it too. */
async function comeAndGo(element: ReactElement, time: number): Promise<WeakRef<Element>[]> {
  const view = document.createElement('div');
  document.body.append(view);
  const root = createRoot(view);
  root.render(element);
  await new Promise((done) => setTimeout(done, time));
  // React takes these out of the view, so the view itself says nothing.
  const all = [...view.children].map((part) => new WeakRef(part));
  root.unmount();
  view.remove();
  return all;
}

async function collect(): Promise<void> {
  await cdp().send('HeapProfiler.collectGarbage');
  await new Promise((done) => setTimeout(done, 100));
}

/** Draws each part, takes it away, and gives the names of the ones that stay in memory. Only for Chromium. */
export async function stay(parts: Partial<Record<string, ReactElement>>, time = 60): Promise<string[]> {
  const gone: [string, WeakRef<Element>[]][] = [];
  for (const [name, part] of Object.entries(parts)) if (part) gone.push([name, await comeAndGo(part, time)]);
  // Some parts draw only at the end of the page, for example a toast.
  if (gone.filter(([, all]) => all.length > 0).length < gone.length / 2)
    throw new Error('Nothing to look at');
  // React holds the last tree until it draws again, and the browser holds the last field that had the focus.
  // oxlint-disable-next-line jsx-a11y/no-autofocus -- it takes this place from a field of a part
  await comeAndGo(<input aria-label="Other" autoFocus />, time);
  await comeAndGo(<p>Other</p>, time);
  await collect();
  await collect();
  return gone.filter(([, all]) => all.some((part) => part.deref())).map(([name]) => name);
}
