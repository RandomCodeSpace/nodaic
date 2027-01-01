import { CopyIcon } from '@nodaic/ui';
import { StrictMode, type ReactElement } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { ConversationSteps } from '../src/components/talk-steps.tsx';
import type { InnerEntry, StepEntry } from '../src/components/talk-entries.ts';
import './talk.css';
import { expectNoFaults, setLook } from './setup.ts';

const step = (id: string, more?: Partial<StepEntry>): StepEntry => ({
  kind: 'step',
  id,
  action: 'Read',
  subject: `${id}.go`,
  ...more,
});
const steps = (state: 'running' | 'done'): InnerEntry[] => [
  step('one', { opens: true, bar: { at: 0, took: 4000 } }),
  { kind: 'line', id: 'pause', text: '2s waiting for you' },
  step('agent', { bar: { at: 5000 }, state, steps: [step('inner', { bar: { at: 6000 } })] }),
];
const byId = (id: string): HTMLElement | null => document.querySelector(`[data-id="${id}"]`);

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 700);
});

describe('the steps of a turn without a conversation', () => {
  test('are the same lines, with bars, a head, content and actions', async () => {
    const onAction = vi.fn();
    const talk = (state: 'running' | 'done', length: number): ReactElement => (
      <ConversationSteps
        label="Steps of the turn"
        steps={steps(state)}
        scale={{ length }}
        head={{ text: '3 steps', from: '14:01', to: 'now' }}
        detail={({ id }) => <p>Lines of {id}</p>}
        actions={() => [{ value: 'copy', label: 'Copy', icon: <CopyIcon />, inRow: true }]}
        onAction={onAction}
      />
    );
    const screen = await render(talk('running', 10_000), { wrapper: StrictMode });
    await expect.element(page.getByRole('list', { name: 'Steps of the turn' })).toBeVisible();
    expect(document.querySelectorAll('.nd-lane')).toHaveLength(2);
    await expect.element(page.getByText('3 steps')).toBeVisible();
    await page.getByRole('button', { name: /^Read one/ }).click();
    await expect.element(page.getByText('Lines of one')).toBeVisible();
    await page.getByRole('button', { name: /^Read agent/ }).click();
    expect(byId('inner')).not.toBeNull();
    await userEvent.hover(byId('inner') ?? document.body);
    await page.getByRole('button', { name: 'Copy' }).click();
    expect(onAction).toHaveBeenLastCalledWith(
      'copy',
      expect.objectContaining({ id: 'inner' }),
      expect.anything(),
    );
    await expectNoFaults();
    // The menu of the toolbar gives the focus back with the keyboard.
    const more = page.getByRole('button', { name: 'More actions', exact: true });
    await userEvent.hover(page.getByText('3 steps'));
    for (let at = 0; at < 3 && !document.activeElement?.matches('.nd-row-tools > :last-child'); at += 1)
      await userEvent.keyboard('{Tab}');
    await expect.element(more).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('menuitem', { name: 'Copy' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(more).toHaveFocus();
    // New objects with the same values draw nothing again.
    const old = byId('one');
    await screen.rerender(talk('done', 11_000));
    expect(byId('one')).toBe(old);
    expect(byId('agent')?.getAttribute('data-state')).toBe('done');
    await page.getByRole('button', { name: /^Read agent/ }).click();
    expect(byId('inner')).toBeNull();
  });

  test('are one stop of the keyboard, and a long list shows its end first', async () => {
    const many = Array.from({ length: 200 }, (_, at) => step(`s${String(at)}`, { opens: true }));
    await render(<ConversationSteps steps={many} />, { wrapper: StrictMode });
    expect(document.querySelectorAll('.nd-talk-step')).toHaveLength(60);
    expect(byId('s199')).not.toBeNull();
    await page.getByRole('button', { name: '140 earlier steps' }).click();
    expect(document.querySelectorAll('.nd-talk-step')).toHaveLength(200);
    expect(document.activeElement?.closest('[data-id]')).toBe(byId('s0'));
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement?.closest('[data-id]')).toBe(byId('s1'));
    await userEvent.keyboard('{End}');
    expect(document.activeElement?.closest('[data-id]')).toBe(byId('s199'));
    expect(document.querySelectorAll('[data-nd-stop][tabindex="0"]')).toHaveLength(1);
  });
});
