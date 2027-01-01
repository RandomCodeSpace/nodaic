import { Link, Prose, SystemIcon } from '@nodaic/ui';
import { beforeEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Message } from '../src/index.ts';
import './talk.css';
import { expectNoFaults, setLook } from './setup.ts';

const author = (
  <Link href="/links">
    <SystemIcon />
    Link check
  </Link>
);
const time = <time>10:05</time>;
const long = 'One link in the guide is broken, and all others are correct. '.repeat(12);
const rect = (element: Element | null): DOMRect => {
  if (!element) throw new Error('No element');
  return element.getBoundingClientRect();
};

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(800, 600);
});

test('a message of somebody else has the author, the text and the time in one line', async () => {
  const screen = await render(
    <>
      <Message from="user">Hello</Message>
      <Message from="other" author={author} time={time} state="failed" stateLabel="Not delivered">
        <Prose>
          <p>One link is broken.</p>
        </Prose>
      </Message>
    </>,
  );
  const message = page.getByRole('article', { name: 'Link check' });
  await expect.element(message).toBeVisible();
  const [link, words, end] = ['a', 'p', 'time'].map((part) => rect(message.element().querySelector(part)));
  expect(words?.left).toBeGreaterThan(link?.right ?? Infinity);
  expect(end?.left).toBeGreaterThanOrEqual(words?.right ?? Infinity);
  expect(rect(message.element().querySelector('.nd-message-body')).height).toBeLessThan(45);
  await expect.element(page.getByText('Not delivered')).toBeVisible();
  const [own, other] = [...screen.container.querySelectorAll('.nd-message-body')].map(
    (body) => getComputedStyle(body).backgroundColor,
  );
  expect(other).not.toBe(own);
  await expectNoFaults();
});

test('a message shows an exact number of lines', async () => {
  const screen = await render(
    <Message from="other" author={author} time={time} lines={2}>
      <p>{long}</p>
    </Message>,
  );
  const more = page.getByRole('button', { name: 'Show more' });
  await expect.element(more).toBeVisible();
  const box = screen.container.querySelector('.nd-more-box');
  const { lineHeight } = getComputedStyle(screen.container.querySelector('p') ?? document.body);
  // The room above and below is for the line of the focus.
  const room = 2 * Number.parseFloat(getComputedStyle(box ?? document.body).paddingTop);
  expect(Math.abs(rect(box).height - room - 2 * Number.parseFloat(lineHeight))).toBeLessThanOrEqual(1);
  expect(rect(screen.container.querySelector('time')).left).toBeGreaterThan(rect(more.element()).right);
  await more.click();
  await expect.element(page.getByRole('button', { name: 'Show less' })).toBeVisible();
  expect(rect(box).height).toBeGreaterThan(70);
});
