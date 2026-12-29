import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './app.tsx';
import { Runs } from './runs.tsx';

/** The HTML of each page, by the name of its file. */
export function render(): Record<string, string> {
  return Object.fromEntries(
    Object.entries({ 'index.html': <App />, 'runs.html': <Runs /> }).map(([file, page]) => [
      file,
      renderToString(<StrictMode>{page}</StrictMode>),
    ]),
  );
}
