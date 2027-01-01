import type { ReactElement } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  DescriptionList,
  Field,
  Group,
  PanePage,
  RowsBand,
  Select,
  Setting,
  SettingGroup,
  TextInput,
} from '../src/index.ts';
import { setLook } from './setup.ts';

const nothing = (): void => undefined;

/** The words that do not stand in one piece. */
function brokenWords(): string[] {
  const broken: string[] = [];
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = texts.nextNode(); node; node = texts.nextNode()) {
    const parent = node.parentElement;
    if (!parent?.closest('.nd') || parent.closest('.nd-hidden, option, script, style')) continue;
    for (const { 0: word, index } of (node.textContent ?? '').matchAll(/[\p{L}\p{N}]+/gu)) {
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + word.length);
      const tops = [...range.getClientRects()]
        .filter(({ width }) => width > 0)
        .map(({ top }) => Math.round(top));
      if (new Set(tops).size > 1) broken.push(word);
    }
  }
  return broken;
}

const scenes: Record<string, ReactElement> = {
  'a part of a page with a button': (
    <PanePage title="Usage" onBack={nothing}>
      <Group size="pane" title="This month" detail="3 projects" aside={<Button>Set a budget</Button>}>
        <DescriptionList
          orientation="between"
          items={[
            { key: 'a', label: 'Model', detail: '47 calls', value: '4m 12s' },
            { key: 'b', label: 'Waited for you', detail: '3 requests', value: '58s' },
          ]}
        />
      </Group>
      <Group size="pane" title="Limits" aside="Starts again on Monday at 09:00" />
    </PanePage>
  ),
  'a band': (
    <RowsBand
      label="Next"
      wide={320}
      onOpen={nothing}
      rows={[
        {
          id: 'a',
          title: 'Dependency check',
          tile: { text: 'G', series: 2 },
          detail: 'gateway',
          beside: 'Thu 01:42',
          end: 'in 15 h',
        },
      ]}
    />
  ),
  'a choice in a setting': (
    <SettingGroup title="Features">
      <Setting title="Model for short tasks" help="For titles and names.">
        <Select
          aria-label="Model"
          options={[{ value: 'a', label: 'The one that the project has now' }]}
          value="a"
          onValueChange={nothing}
        />
      </Setting>
    </SettingGroup>
  ),
};

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(390, 844);
  document.documentElement.style.fontSize = '200%';
});

afterEach(() => {
  document.documentElement.style.removeProperty('font-size');
});

test.each(Object.keys(scenes))(
  '%s keeps each word whole with letters of double size on a phone',
  async (name) => {
    await render(scenes[name]);
    expect(brokenWords()).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
    const cut = [...document.querySelectorAll('.nd-band-name, .nd-band-beside, .nd-band-end')];
    expect(cut.filter((one) => one.scrollWidth > one.clientWidth + 1)).toEqual([]);
  },
);

test('a fault and a refused answer stand below each other on a phone', async () => {
  document.documentElement.style.removeProperty('font-size');
  await render(
    <Field
      row
      label="Prefix"
      error="A prefix must not start with a dot."
      answer={{ kind: 'refused', text: 'Not saved. The server did not answer.', onRetry: nothing }}
    >
      <TextInput />
    </Field>,
  );
  const [fault, answer] = ['.nd-field-error', '.nd-reply'].map((one) =>
    document.querySelector(one)?.getBoundingClientRect(),
  );
  expect(answer?.top).toBeGreaterThanOrEqual(fault?.bottom ?? Infinity);
  expect(document.querySelector<HTMLElement>('.nd-field')?.offsetHeight).toBeLessThan(140);
});
