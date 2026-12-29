import '@nodaic/ui/styles.css';
import '@nodaic/ui/paper.css';
import '@nodaic/ui/paper-fonts.css';
import '@nodaic/ui/transit.css';
import '@nodaic/ui/transit-fonts.css';
import '@nodaic/graph/styles.css';
import './app.css';
import { StrictMode, type ReactElement } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';

/** Starts a page in the look and the scheme of the address, for example `?look=transit&scheme=dark`. */
export function start(page: ReactElement): void {
  const root = document.getElementById('app');
  if (!root) throw new Error('The page has no #app element.');

  const query = new URLSearchParams(location.search);
  for (const name of ['look', 'scheme'] as const) {
    const value = query.get(name);
    if (value) document.documentElement.setAttribute(`data-nd-${name}`, value);
  }

  const app = <StrictMode>{page}</StrictMode>;
  if (root.firstElementChild) hydrateRoot(root, app);
  else createRoot(root).render(app);
}
