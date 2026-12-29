import { createElement, type ComponentType } from 'react';
import { hydrateRoot } from 'react-dom/client';

const examples = import.meta.glob<{ default: ComponentType }>('/examples/**/*.tsx');

export async function hydrate(element: HTMLElement) {
  const load = examples[element.dataset.example ?? ''];
  if (!load) return;
  const { default: Example } = await load();
  hydrateRoot(element, createElement(Example), {
    identifierPrefix: 'example' + String(element.dataset.index),
  });
}
