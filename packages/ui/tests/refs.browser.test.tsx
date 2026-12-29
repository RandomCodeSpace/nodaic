import { cloneElement, version, type ReactElement, type Ref } from 'react';
import { expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import {
  Checkbox,
  ColorInput,
  CommandPalette,
  ContextMenu,
  Disclosure,
  Editable,
  FileUpload,
  FormErrors,
  MenuItem,
  NumberInput,
  PinInput,
  Select,
  Slider,
  Switch,
  Tabs,
  TagsInput,
  Tree,
} from '../src/index.ts';

const option = { value: 'a', label: 'A' };

/** The components that need the element too. */
const parts: Record<string, ReactElement<{ ref?: Ref<HTMLElement>; className?: string }>> = {
  Checkbox: <Checkbox>A</Checkbox>,
  ColorInput: <ColorInput aria-label="A" />,
  CommandPalette: <CommandPalette label="A" options={[]} />,
  ContextMenu: (
    <ContextMenu trigger={<div>A</div>}>
      <MenuItem>A</MenuItem>
    </ContextMenu>
  ),
  Disclosure: <Disclosure summary="A">A</Disclosure>,
  Editable: <Editable aria-label="A" />,
  FileUpload: <FileUpload aria-label="A" />,
  FormErrors: <FormErrors errors={[{ id: 'a', message: 'A' }]} />,
  NumberInput: <NumberInput aria-label="A" />,
  PinInput: <PinInput aria-label="A" />,
  Select: <Select aria-label="A" options={[option]} />,
  Slider: <Slider aria-label="A" />,
  Switch: <Switch>A</Switch>,
  Tabs: <Tabs label="A" options={[{ ...option, content: 'A' }]} />,
  TagsInput: <TagsInput aria-label="A" />,
  Tree: <Tree label="A" options={[option]} />,
};

test.each(Object.entries(parts))('%s attaches a ref one time, and cleans it up', async (_, part) => {
  const fault = vi.spyOn(console, 'error');
  const cleanup = vi.fn<() => void>();
  const attach = vi.fn<(element: HTMLElement | null) => () => void>(() => cleanup);
  const screen = await render(cloneElement(part, { ref: attach }));
  await screen.rerender(cloneElement(part, { ref: attach, className: 'other' }));
  expect(attach).toHaveBeenCalledExactlyOnceWith(expect.any(HTMLElement));
  expect(cleanup).not.toHaveBeenCalled();
  await screen.unmount();
  expect(attach).toHaveBeenCalledOnce();
  expect(cleanup).toHaveBeenCalledOnce();
  // React 18 warns about a ref that returns a function.
  expect(fault, version).not.toHaveBeenCalled();
  fault.mockRestore();
});

test.each(Object.entries(parts))('%s gives null to a ref without a cleanup', async (_, part) => {
  const first = vi.fn<(element: HTMLElement | null) => void>();
  const second = { current: null };
  const screen = await render(cloneElement(part, { ref: first }));
  await screen.rerender(cloneElement(part, { ref: second }));
  expect(first.mock.calls.map(([element]) => element)).toEqual([expect.any(HTMLElement), null]);
  expect(second.current).toBeInstanceOf(HTMLElement);
  await screen.unmount();
  expect(second.current).toBeNull();
});
