import '@nodaic/ui/styles.css';
import '@nodaic/ui/paper.css';
import '@nodaic/ui/paper-fonts.css';
import '@nodaic/ui/transit.css';
import '@nodaic/ui/transit-fonts.css';
import '@nodaic/graph/styles.css';
import './page.css';
import './site.css';
import { watchScroll } from '../../ui/src/components/scroll-mark.ts';
import { moveSpinner } from '../../ui/src/components/spinner-steps.ts';
import type { openIndex } from './find.ts';

const root = document.documentElement;
watchScroll();
for (const spinner of document.querySelectorAll('.nd-spinner')) moveSpinner(spinner);
// The way from this page to the start of the site. All addresses of the site are relative.
const start = new URL(root.dataset['root'] ?? './', location.href).href;
for (const name of ['look', 'scheme']) {
  const key = 'nd-' + name;
  for (const input of document.querySelectorAll<HTMLInputElement>(
    '.docs-shell > .nd-bar input[name="' + name + '"]',
  )) {
    input.checked = input.value === root.getAttribute('data-' + key);
    input.addEventListener('change', () => {
      root.setAttribute('data-' + key, input.value);
      try {
        localStorage.setItem(key, input.value);
      } catch {
        /* Keep the choice on this page. */
      }
    });
  }
}

// Each example starts when it comes near the window.
interface Example {
  start: (element: HTMLElement, identifierPrefix: string) => void;
}
const observer = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || !(target instanceof HTMLElement)) continue;
      observer.unobserve(target);
      const { example = '', index = '' } = target.dataset;
      const address = `${start}examples/${example}.js`;
      void import(/* @vite-ignore */ address).then((module: Example) => {
        module.start(target, `example${index}`);
        return;
      });
    }
  },
  { rootMargin: '240px' },
);
for (const example of document.querySelectorAll('[data-example]')) observer.observe(example);

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
  button.addEventListener('click', async () => {
    const code = button.parentElement?.querySelector('code')?.textContent;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Select the code to copy it';
    }
    setTimeout(() => {
      button.textContent = 'Copy';
    }, 2000);
  });
}

/** Where a key writes a letter, or selects an option. A radio button for the look does not need the `/`. */
const typing =
  'textarea, select, input:not([type="radio"], [type="checkbox"], [type="range"], [type="color"], [type="file"], [type="button"], [type="submit"], [type="reset"])';

function search() {
  const dialog = document.querySelector<HTMLDialogElement>('body > dialog.docs-dialog');
  const input = dialog?.querySelector('input');
  const status = dialog?.querySelector('output');
  const results = dialog?.querySelector('nav');
  if (!dialog || !input || !results || !status) return;
  let index: Promise<ReturnType<typeof openIndex>> | undefined;
  const update = async () => {
    if (!index) return;
    try {
      const find = await index;
      const query = input.value;
      const pages = await find(query);
      // A slow answer for an older text must not replace the new one.
      if (query !== input.value) return;
      const matches = pages.map(({ href, title, group }) => {
        const link = document.createElement('a');
        link.href = href;
        link.textContent = title;
        if (group) {
          const small = document.createElement('small');
          small.textContent = group;
          link.append(' ', small);
        }
        return link;
      });
      results.replaceChildren(...matches);
      status.textContent = matches.length
        ? String(matches.length) + ' results'
        : input.value
          ? 'No results.'
          : 'Type a word to search.';
    } catch {
      status.textContent = 'Cannot load search. Close it and try again.';
      index = undefined;
    }
  };
  const open = () => {
    if (dialog.open) return;
    dialog.showModal();
    input.select();
    index ??= import('./find.ts').then((module) => module.openIndex(start));
    void update();
  };
  document.getElementById('docs:search')?.addEventListener('click', open);
  document.getElementById('docs:close')?.addEventListener('click', () => dialog.close());
  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.isComposing) return;
    const shortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';
    if (
      !shortcut &&
      (event.key !== '/' ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        (event.target instanceof HTMLElement &&
          (event.target.isContentEditable || event.target.matches(typing))))
    )
      return;
    event.preventDefault();
    open();
  });
  input.addEventListener('input', () => {
    void update();
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.isComposing || event.defaultPrevented) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
      return;
    }
    const matches = [...results.querySelectorAll('a')];
    if (event.key === 'Enter' && event.target === input) matches[0]?.click();
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = [input, ...matches];
    const i = items.findIndex((item) => item === document.activeElement);
    items[(i + items.length + (event.key === 'ArrowDown' ? 1 : -1)) % items.length]?.focus();
  });
}
search();

// The line of this page can be far down in the navigation of a large site.
const rail = document.querySelector('.docs-shell > .nd-shell-rail');
const here = rail?.querySelector('[aria-current="page"]');
if (rail && here) {
  const [line, box] = [here.getBoundingClientRect(), rail.getBoundingClientRect()];
  if (line.bottom > box.bottom) rail.scrollTop += line.top - box.top - box.height / 2;
}

const headings = [...document.querySelectorAll<HTMLAnchorElement>('.docs-toc a')].map((link) => ({
  link,
  node: document.getElementById(decodeURIComponent(link.hash.slice(1))),
}));
const main = document.querySelector('main');
function mark() {
  const top = main?.getBoundingClientRect().top ?? 0;
  const y = Math.max(top, document.querySelector('header')?.getBoundingClientRect().bottom ?? 0) + 32;
  const scroll = main && main.scrollHeight > main.clientHeight ? main : document.scrollingElement;
  const atEnd =
    scroll && scroll.scrollTop > 0 && scroll.scrollHeight - scroll.scrollTop <= scroll.clientHeight + 1;
  const current = atEnd
    ? headings.at(-1)
    : (headings.findLast((h) => h.node && h.node.getBoundingClientRect().top <= y) ?? headings[0]);
  for (const item of headings) {
    if (item === current) item.link.setAttribute('aria-current', 'location');
    else item.link.removeAttribute('aria-current');
  }
}
main?.addEventListener('scroll', mark);
window.addEventListener('scroll', mark);
window.addEventListener('resize', mark);
window.addEventListener('hashchange', mark);
if ('dev' in root.dataset)
  new EventSource(start + '_reload').addEventListener('message', () => location.reload());
