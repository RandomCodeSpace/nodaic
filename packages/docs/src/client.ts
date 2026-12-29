/// <reference types="vite/client" />
import '@nodaic/ui/styles.css';
import '@nodaic/ui/paper.css';
import '@nodaic/ui/paper-fonts.css';
import '@nodaic/ui/transit.css';
import '@nodaic/ui/transit-fonts.css';
import './page.css';
import type { openIndex } from './find.ts';

const root = document.documentElement;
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

const observer = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || !(target instanceof HTMLElement)) continue;
      observer.unobserve(target);
      void import('./island.ts').then((module) => module.hydrate(target));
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

function search() {
  const dialog = document.querySelector<HTMLDialogElement>('body > dialog.docs-dialog');
  const input = dialog?.querySelector('input');
  const status = dialog?.querySelector('output');
  const results = dialog?.querySelector('nav');
  if (!dialog || !input || !results || !status) return;
  let index: ReturnType<typeof openIndex> | undefined;
  const update = async () => {
    if (!index) return;
    try {
      const find = await index;
      const matches = find(input.value);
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
    index ??= import('./find.ts').then((module) => module.openIndex());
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
        event.shiftKey ||
        (event.target instanceof HTMLElement && event.target.isContentEditable) ||
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement)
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
if (root.dataset.dev)
  new EventSource(import.meta.env.BASE_URL + '_reload').addEventListener('message', () => location.reload());
