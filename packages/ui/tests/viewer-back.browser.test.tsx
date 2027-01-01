// The Back button closes a large picture that covers the page, and leaves the page and its address as they are.
import type { ReactElement } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { ImageStrip, Lightbox, ProseImage, ViewerPlace } from '../src/index.ts';
import { setLook } from './setup.ts';
import './rooms.css';

const drawing = (color: string): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="100%" height="100%" fill="${color}"/></svg>`)}`;
const images = [
  { src: drawing('#1b51a5'), alt: 'Sales' },
  { src: drawing('#aa0000'), alt: 'Costs' },
];
const viewer = page.getByRole('dialog');
const button = (name: string) => page.getByRole('button', { name, exact: true });
const mark = (): boolean => history.state instanceof Object && 'ndSheet' in history.state;
const rest = async (): Promise<void> => new Promise((done) => setTimeout(done, 100));

const Strip = (): ReactElement => <ImageStrip label="Charts" images={images} />;
const InPlace = (): ReactElement => (
  <ViewerPlace className="test-box">
    <Strip />
  </ViewerPlace>
);

beforeEach(() => {
  setLook('paper', 'light');
  // Two known entries: a step too many ends at `below`, and not at an entry of an earlier test.
  history.replaceState({ own: 'below' }, '');
  history.pushState({ own: 'state' }, '');
  expect(history.state).toEqual({ own: 'state' });
});
afterEach(() => {
  vi.restoreAllMocks();
  history.replaceState(null, '');
});

test.each<[string, number, () => ReactElement, string]>([
  ['in a place on a phone', 390, InPlace, 'Sales'],
  ['in a window without a place', 1200, Strip, 'Sales'],
  ['in a window on a phone', 390, Strip, 'Sales'],
  ['of a button', 1200, () => <Lightbox label="Open" images={images} />, 'Open'],
  ['of a text', 1200, () => <ProseImage src={drawing('#1b51a5')} alt="Sales" />, 'Sales'],
])('closes a picture %s, and takes one entry', async (_, width, Page, name) => {
  await page.viewport(width, 700);
  const entries = vi.spyOn(history, 'pushState');
  await render(<Page />);
  await button(name).click();
  await expect.element(viewer).toBeVisible();
  await expect.poll(mark).toBe(true);
  // The next picture and a new width are still the same window.
  await userEvent.keyboard('{ArrowRight}');
  await page.viewport(width === 390 ? 1200 : 390, 700);
  await rest();
  await expect.element(viewer).toBeVisible();
  expect(entries).toHaveBeenCalledOnce();
  history.back();
  await expect.element(viewer).not.toBeInTheDocument();
  await expect.poll(() => history.state as unknown).toEqual({ own: 'state' });
  await rest();
  expect(history.state).toEqual({ own: 'state' });
  expect(entries).toHaveBeenCalledOnce();
});

test('leaves no entry behind if it closes in a different way', async () => {
  await page.viewport(390, 700);
  await render(<InPlace />);
  await button('Sales').click();
  await expect.poll(mark).toBe(true);
  await button('Close').click();
  await expect.element(viewer).not.toBeInTheDocument();
  await expect.poll(() => history.state as unknown).toEqual({ own: 'state' });
  await expect.element(button('Sales')).toHaveFocus();
});
