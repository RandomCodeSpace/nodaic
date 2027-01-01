// How wide the columns of radio buttons and checkboxes are if a label is an element.
import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { CheckboxGroup, RadioGroup } from '../src/index.ts';
import './setup.ts';

const columns = (): number =>
  getComputedStyle(document.querySelector('.nd-radio-group') ?? document.body).gridTemplateColumns.split(' ')
    .length;

describe('columns for labels that are elements', () => {
  const options = ['One', 'Two', 'Three', 'Four', 'Five', 'Six'].map((name) => ({
    value: name,
    label: <b>{name}</b>,
  }));

  test.each([
    [undefined, 5],
    [19, 5],
    [24, 4],
    [28, 3],
    [32, 3],
    [33, 2],
  ])('%s letters', async (letters, count) => {
    await page.viewport(960, 800);
    document.body.style.margin = '0';
    const screen = await render(
      <RadioGroup aria-label="Which?" columns letters={letters} options={options} />,
    );
    expect(columns()).toBe(count);
    await screen.rerender(<CheckboxGroup aria-label="Which?" columns letters={letters} options={options} />);
    expect(columns()).toBe(count);
    document.body.style.margin = '';
  });
});
