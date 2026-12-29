import '@nodaic/ui/styles.css';
import '@nodaic/ui/paper.css';
import '@nodaic/ui/paper-fonts.css';
import '@nodaic/ui/transit.css';
import '@nodaic/ui/transit-fonts.css';
import './app.css';
import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './app.tsx';

const root = document.getElementById('app');
if (!root) throw new Error('The page has no #app element.');

const app = (
  <StrictMode>
    <App />
  </StrictMode>
);

// The address selects the look, for example `?look=transit&scheme=dark`.
const query = new URLSearchParams(location.search);
for (const name of ['look', 'scheme'] as const) {
  const value = query.get(name);
  if (value) document.documentElement.setAttribute(`data-nd-${name}`, value);
}

if (root.firstElementChild) hydrateRoot(root, app);
else createRoot(root).render(app);
