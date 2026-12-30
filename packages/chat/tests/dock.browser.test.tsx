import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Card } from '@nodaic/ui';
import { Conversation, Message } from '../src/index.ts';
import './setup.ts';
import './dock.css';

function dock(): HTMLElement {
  const element = document.querySelector<HTMLElement>('.nd-conversation-dock');
  if (!element) throw new Error('no dock');
  return element;
}

describe('the dock', () => {
  const many = Array.from({ length: 30 }, (_, index) => (
    <Message key={index} from="assistant">
      <p>Message {index}</p>
    </Message>
  ));

  test('stays at the end of the view, and has a soft edge only while messages are behind it', async () => {
    await page.viewport(900, 600);
    await render(
      <div className="test-view">
        <Conversation dock={<button type="button">Answer</button>}>{many}</Conversation>
      </div>,
    );
    const view = document.querySelector('.nd-conversation-view');
    if (!view) throw new Error('no view');
    await expect.poll(() => view.scrollTop).toBeGreaterThan(0);
    await expect.poll(() => dock().hasAttribute('data-edge')).toBe(false);
    // The list tells the first scroll to its end in the next pictures.
    await new Promise((done) => setTimeout(done, 100));
    view.scrollTop = 100;
    await expect.poll(() => dock().hasAttribute('data-edge')).toBe(true);
    expect(
      Math.abs(dock().getBoundingClientRect().bottom - view.getBoundingClientRect().bottom),
    ).toBeLessThan(2);
    view.scrollTop = view.scrollHeight;
    await expect.poll(() => dock().hasAttribute('data-edge')).toBe(false);
  });

  test('has the color of a card and of the page', async () => {
    const conversation = <Conversation dock="Answer">{many}</Conversation>;
    const screen = await render(<Card>{conversation}</Card>);
    const card = document.querySelector('.nd-card');
    expect(getComputedStyle(dock()).backgroundColor).toBe(card && getComputedStyle(card).backgroundColor);
    await screen.unmount();
    await render(conversation);
    expect(getComputedStyle(dock()).backgroundColor).toBe(getComputedStyle(document.body).backgroundColor);
  });
});
