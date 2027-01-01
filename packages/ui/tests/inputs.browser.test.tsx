import { cloneElement, useState, type ReactElement } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  Checkbox,
  CheckboxGroup,
  ChoiceCards,
  ColorInput,
  Editable,
  Field,
  Fieldset,
  FileUpload,
  FormErrors,
  InputGroup,
  NumberInput,
  PasswordInput,
  PinInput,
  RadioGroup,
  RangeSlider,
  Rating,
  SearchInput,
  Segmented,
  Select,
  Slider,
  Switch,
  TagsInput,
  TextInput,
  type RangeSliderProps,
} from '../src/index.ts';
import { expectNoFaults } from './setup.ts';

/** A form that gives what it sends. */
async function renderForm(children: ReactElement): Promise<{
  screen: Awaited<ReturnType<typeof render>>;
  form: HTMLFormElement;
  sent: ReturnType<typeof vi.fn<(entries: [string, FormDataEntryValue][]) => void>>;
  reset: () => Promise<void>;
}> {
  const sent = vi.fn<(entries: [string, FormDataEntryValue][]) => void>();
  const screen = await render(
    <form
      aria-label="Form"
      // The browser still stops the form. Its message covers the buttons and stays for the next test.
      onInvalidCapture={(event) => {
        event.preventDefault();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        sent([...new FormData(event.currentTarget)]);
      }}
    >
      {children}
      <button type="submit">Send</button>
      <button type="reset">Clear</button>
    </form>,
  );
  const form = screen.getByRole('form').element();
  if (!(form instanceof HTMLFormElement)) throw new Error('No form');
  return { screen, form, sent, reset: () => screen.getByRole('button', { name: 'Clear' }).click() };
}

function data(form: HTMLFormElement): unknown[] {
  return [...new FormData(form).values()];
}

/** A real copy and paste. Firefox gives no text to a paste event that a script makes. */
async function paste(target: Element, text: string): Promise<void> {
  const copy = (event: ClipboardEvent): void => {
    event.clipboardData?.setData('text/plain', text);
    event.preventDefault();
  };
  document.addEventListener('copy', copy, { once: true });
  focus(target);
  await userEvent.copy();
  await userEvent.paste();
}

function focus(target: Element): void {
  if (target instanceof HTMLElement) target.focus();
}

describe('Field', () => {
  test.each([
    ['NumberInput', <NumberInput key="1" />, 'spinbutton'],
    ['PinInput', <PinInput key="1" />, 'textbox'],
    ['Slider', <Slider key="1" />, 'slider'],
    ['RangeSlider', <RangeSlider key="1" />, 'group'],
    ['Rating', <Rating key="1" />, 'radiogroup'],
    ['ColorInput', <ColorInput key="1" />, 'textbox'],
    ['TagsInput', <TagsInput key="1" />, 'textbox'],
    ['Editable', <Editable key="1" />, 'textbox'],
    ['ChoiceCards', <ChoiceCards key="1" options={[{ value: 'a', label: 'A' }]} />, 'radiogroup'],
    [
      'ChoiceCards, multiple',
      <ChoiceCards key="1" multiple options={[{ value: 'a', label: 'A' }]} />,
      'group',
    ],
    ['RadioGroup', <RadioGroup key="1" options={[{ value: 'a', label: 'A' }]} />, 'radiogroup'],
  ] as const)('names and describes %s', async (_, control, role) => {
    const screen = await render(
      <Field label="Amount" hint="For one day" error="Too much">
        {control}
      </Field>,
    );
    await expect
      .element(screen.getByRole(role, { name: 'Amount' }))
      .toHaveAccessibleDescription('Too much For one day');
    expect(document.querySelector('[aria-invalid="true"]')).not.toBeNull();
    await expectNoFaults();
  });

  test('the label names the group, and not its first option', async () => {
    const options = [
      { value: 'staging', label: 'Staging' },
      { value: 'production', label: 'Production' },
    ] as const;
    const changed = vi.fn<(value: unknown) => void>();
    const screen = await render(
      <>
        <Field label="Environment">
          <RadioGroup options={options} onValueChange={changed} />
        </Field>
        <Field label="Targets">
          <CheckboxGroup options={options} onValueChange={changed} />
        </Field>
        <Field label="Cards">
          <ChoiceCards options={options} onValueChange={changed} />
        </Field>
        <Field label="Many cards">
          <ChoiceCards multiple options={options} onValueChange={changed} />
        </Field>
        <Field label="Parts">
          <Segmented options={options} onValueChange={changed} />
        </Field>
        <Field label="Stars">
          <Rating onValueChange={changed} />
        </Field>
      </>,
    );
    expect(screen.getByRole('radio', { name: 'Staging', exact: true }).elements()).toHaveLength(3);
    expect(screen.getByRole('checkbox', { name: 'Staging', exact: true }).elements()).toHaveLength(2);
    // A press on the name of the group must not choose anything.
    for (const label of document.querySelectorAll<HTMLElement>('.nd-field-label')) label.click();
    expect(changed).not.toHaveBeenCalled();
    expect(document.querySelectorAll('input:checked')).toHaveLength(0);
  });

  test('names a file input and a password input, and a rating that nobody can change', async () => {
    const screen = await render(
      <>
        <Field label="Report">
          <FileUpload />
        </Field>
        <Field label="Password">
          <PasswordInput />
        </Field>
        <Field label="Quality">
          <Rating readOnly value={4.3} />
        </Field>
      </>,
    );
    await expect.element(screen.getByLabelText('Report')).toHaveAttribute('type', 'file');
    await expect
      .element(screen.getByLabelText('Password', { exact: true }))
      .toHaveAttribute('type', 'password');
    await expect.element(screen.getByRole('img', { name: 'Quality 4.3 of 5' })).toBeVisible();
  });
});

describe('NumberInput', () => {
  test('the keys and the buttons change the number in its limits', async () => {
    const change = vi.fn<(value: number | null) => void>();
    const screen = await render(
      <NumberInput
        aria-label="Size"
        defaultValue={0.1}
        step={0.1}
        min={0}
        max={0.4}
        onValueChange={change}
      />,
    );
    const input = screen.getByRole('spinbutton');
    await input.click();
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(change).toHaveBeenLastCalledWith(0.3);
    await screen.getByRole('button', { name: 'Increase' }).click();
    await expect.element(input).toHaveValue('0.4');
    await expect.element(input).toHaveFocus();
    await expect.element(screen.getByRole('button', { name: 'Increase' })).toBeDisabled();
    await userEvent.keyboard('{PageDown}');
    expect(change).toHaveBeenLastCalledWith(0);
  });

  test('a step from a number between two steps goes to the nearest step', async () => {
    const screen = await render(<NumberInput aria-label="Size" defaultValue={7} step={5} />);
    await screen.getByRole('button', { name: 'Increase' }).click();
    await expect.element(screen.getByRole('spinbutton')).toHaveValue('10');
    await screen.rerender(<NumberInput key="b" aria-label="Size" defaultValue={7} step={5} />);
    await screen.getByRole('button', { name: 'Decrease' }).click();
    await expect.element(screen.getByRole('spinbutton')).toHaveValue('5');
  });

  test('changes a number outside of the limits when the user leaves the input', async () => {
    const change = vi.fn<(value: number | null) => void>();
    const screen = await render(<NumberInput aria-label="Size" min={10} max={50} onValueChange={change} />);
    const input = screen.getByRole('spinbutton');
    await input.click();
    await userEvent.keyboard('90');
    await expect.element(input).toHaveValue('90');
    expect(change).not.toHaveBeenCalled();
    await userEvent.tab();
    await expect.element(input).toHaveValue('50');
    expect(change).toHaveBeenCalledExactlyOnceWith(50);
  });

  test('can be empty, and does not take a text that is not a number', async () => {
    const change = vi.fn<(value: number | null) => void>();
    const screen = await render(<NumberInput aria-label="Size" defaultValue={3} onValueChange={change} />);
    const input = screen.getByRole('spinbutton');
    await input.fill('1e5x');
    await userEvent.tab();
    await expect.element(input).toHaveValue('3');
    await input.fill('');
    expect(change).toHaveBeenCalledExactlyOnceWith(null);
    await expect.element(input).not.toHaveAttribute('aria-valuenow');
  });

  test.each([
    ['de', { style: 'currency', currency: 'EUR' }, 1234.5, '-1.234,50', -1234.5],
    ['fr', undefined, 1234.5, '1 234,5', 1234.5],
    ['ar-EG', undefined, 1234.5, '٥٫٥', 5.5],
    ['en', { style: 'percent' }, 0.29, '57 %', 0.57],
    ['en', { style: 'unit', unit: 'day', unitDisplay: 'long' }, 2, '3 days', 3],
  ] as const)('reads and writes the numbers of %s, %o', async (locale, format, start, text, value) => {
    const change = vi.fn<(value: number | null) => void>();
    const screen = await render(
      <NumberInput
        aria-label="Size"
        locale={locale}
        format={format}
        defaultValue={start}
        onValueChange={change}
      />,
    );
    const input = screen.getByRole('spinbutton');
    await expect.element(input).toHaveValue(new Intl.NumberFormat(locale, format).format(start));
    await input.fill(text);
    await userEvent.tab();
    if (value !== start) expect(change).toHaveBeenLastCalledWith(value);
    await expect.element(input).toHaveValue(new Intl.NumberFormat(locale, format).format(value));
  });

  test('a form gets the plain number, also with Enter, and can reset it', async () => {
    const { screen, form, sent, reset } = await renderForm(
      <NumberInput aria-label="Size" name="size" locale="de" defaultValue={1000} max={5000} required />,
    );
    const input = screen.getByRole('spinbutton');
    await input.fill('9000,5');
    await userEvent.keyboard('{Enter}');
    expect(sent).toHaveBeenLastCalledWith([['size', '5000']]);
    await input.fill('');
    await userEvent.keyboard('{Enter}');
    expect(sent).toHaveBeenCalledTimes(1);
    await reset();
    await expect.element(input).toHaveValue('1.000');
    expect(data(form)).toEqual(['1000']);
  });

  test('a controlled input shows the value of the application', async () => {
    const screen = await render(<NumberInput aria-label="Size" value={5} onValueChange={() => {}} />);
    await screen.getByRole('button', { name: 'Increase' }).click();
    await screen.getByRole('spinbutton').fill('8');
    await userEvent.tab();
    await expect.element(screen.getByRole('spinbutton')).toHaveValue('5');
  });

  test.each([
    ['a sign that is not shown', 'en', { signDisplay: 'never' }, '-10', -10],
    ['brackets', 'en', { style: 'currency', currency: 'EUR', currencySign: 'accounting' }, '-10.5', -10.5],
    ['a short number', 'en', { notation: 'compact' }, '12345', 12345],
    ['a percent', 'en', { style: 'percent' }, '12.5', 0.125],
    ['few digits', 'en', { maximumFractionDigits: 1 }, '1.2345', 1.2345],
    ['a line in the name', 'de', { style: 'currency', currency: 'USD', currencyDisplay: 'name' }, '10', 10],
  ] satisfies [string, string, Intl.NumberFormatOptions, string, number][])(
    'the number stays exact with %s',
    async (_, locale, format, text, value) => {
      const { screen, form } = await renderForm(
        <NumberInput
          aria-label="Size"
          name="size"
          locale={locale}
          // @ts-expect-error -- the type does not permit the first three, because they hide a part of the number
          format={format}
        />,
      );
      const input = screen.getByRole('spinbutton');
      await input.fill(text);
      await userEvent.tab();
      await expect.element(input).toHaveValue(new Intl.NumberFormat(locale, format).format(value));
      expect(data(form)).toEqual([String(value)]);
    },
  );

  test.each([
    ['de', { style: 'currency', currency: 'USD', currencyDisplay: 'name' }, '20,00 US-Dollar', 20],
    ['de', { style: 'currency', currency: 'USD', currencyDisplay: 'name' }, '-20,00 US-Dollar', -20],
    ['en', { maximumFractionDigits: 0 }, 'Rs.10', 10],
    ['en', { style: 'currency', currency: 'USD' }, '-$.5', -0.5],
  ] as const)('reads a text with the name of a currency, %s %o %s', async (locale, format, text, value) => {
    const { screen, form } = await renderForm(
      <NumberInput aria-label="Size" name="size" locale={locale} format={format} />,
    );
    await screen.getByRole('spinbutton').fill(text);
    await userEvent.tab();
    expect(data(form)).toEqual([String(value)]);
  });

  test('a read-only input does not change', async () => {
    const screen = await render(<NumberInput aria-label="Size" defaultValue={5} readOnly />);
    await screen.getByRole('spinbutton').click();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(screen.getByRole('spinbutton')).toHaveValue('5');
    await expect.element(screen.getByRole('button', { name: 'Increase' })).toBeDisabled();
  });
});

describe('PasswordInput', () => {
  test('shows and hides the text and keeps it', async () => {
    const screen = await render(<PasswordInput aria-label="Password" />);
    const input = screen.getByLabelText('Password', { exact: true });
    const button = screen.getByRole('button', { name: 'Show password' });
    await input.fill('secret');
    await button.click();
    await expect.element(input).toHaveAttribute('type', 'text');
    await expect.element(input).toHaveValue('secret');
    await expect.element(button).toHaveAttribute('aria-pressed', 'true');
    await button.click();
    await expect.element(input).toHaveAttribute('type', 'password');
  });
});

describe('PinInput', () => {
  test('takes a code with keys, and says when it is complete', async () => {
    const complete = vi.fn<(value: string) => void>();
    const screen = await render(<PinInput aria-label="Code" length={4} onComplete={complete} />);
    const input = screen.getByRole('textbox');
    await input.click();
    await userEvent.keyboard('12a3');
    await expect.element(input).toHaveValue('123');
    expect(complete).not.toHaveBeenCalled();
    await userEvent.keyboard('{Backspace}45678');
    expect(complete).toHaveBeenCalledExactlyOnceWith('1245');
  });

  test('takes a pasted code with a line or spaces in it', async () => {
    const screen = await render(<PinInput aria-label="Code" />);
    await screen.getByRole('textbox').fill(' 123-456 ');
    await expect.element(screen.getByRole('textbox')).toHaveValue('123456');
  });

  test('a code can have letters', async () => {
    const screen = await render(<PinInput aria-label="Code" characters="any" length={4} />);
    await screen.getByRole('textbox').fill('a1-B2');
    await expect.element(screen.getByRole('textbox')).toHaveValue('a1B2');
  });

  test('a form does not send a part of a code, and can reset it', async () => {
    const { screen, form, sent, reset } = await renderForm(
      <PinInput aria-label="Code" name="code" length={4} required />,
    );
    const send = screen.getByRole('button', { name: 'Send' });
    await screen.getByRole('textbox').fill('12');
    await send.click();
    expect(sent).not.toHaveBeenCalled();
    await screen.getByRole('textbox').fill('1234');
    await send.click();
    expect(sent).toHaveBeenCalledExactlyOnceWith([['code', '1234']]);
    await reset();
    await expect.poll(() => data(form)).toEqual(['']);
  });
});

describe('Slider', () => {
  test('the keys change the value, and the end of the change has its own event', async () => {
    const change = vi.fn<(value: number) => void>();
    const commit = vi.fn<(value: number) => void>();
    const screen = await render(
      <Slider
        aria-label="Volume"
        defaultValue={40}
        step={10}
        valueText={(value) => `${String(value)} %`}
        showValue
        onValueChange={change}
        onValueCommit={commit}
      />,
    );
    const slider = screen.getByRole('slider');
    focus(slider.element());
    await userEvent.keyboard('{ArrowRight}');
    expect(change).toHaveBeenCalledExactlyOnceWith(50);
    expect(commit).toHaveBeenCalledExactlyOnceWith(50);
    await expect.element(slider).toHaveAttribute('aria-valuetext', '50 %');
    await expect.element(screen.getByText('50 %')).toBeVisible();
  });

  test('a form can read and reset it', async () => {
    const { screen, form, reset } = await renderForm(
      <Slider aria-label="Volume" name="v" defaultValue={40} />,
    );
    await screen.getByRole('slider').fill('70');
    expect(data(form)).toEqual(['70']);
    await reset();
    await expect.poll(() => data(form)).toEqual(['40']);
    await expect.element(screen.getByRole('slider')).toHaveValue('40');
  });

  test('shows, sends and reports only a value that a step and the limits permit', async () => {
    const commit = vi.fn<(value: number) => void>();
    const slider = (max: number): ReactElement => (
      <Slider
        aria-label="Volume"
        name="v"
        defaultValue={80}
        step={30}
        max={max}
        showValue
        onValueCommit={commit}
      />
    );
    const { screen, form } = await renderForm(slider(100));
    await expect.element(screen.getByText('90', { exact: true })).toBeVisible();
    expect(data(form)).toEqual(['90']);
    await screen.rerender(<form aria-label="Small">{slider(50)}</form>);
    await expect.element(screen.getByText('30', { exact: true })).toBeVisible();
    await expect.element(screen.getByRole('slider')).toHaveValue('30');
    screen
      .getByRole('slider')
      .element()
      .dispatchEvent(new Event('change', { bubbles: true }));
    expect(commit).toHaveBeenLastCalledWith(30);
  });

  test('a read-only slider does not change', async () => {
    const screen = await render(<Slider aria-label="Volume" defaultValue={40} readOnly />);
    focus(screen.getByRole('slider').element());
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(screen.getByRole('slider')).toHaveValue('40');
  });
});

describe('RangeSlider', () => {
  test('one end cannot go past the other end', async () => {
    const change = vi.fn<(value: readonly [number, number]) => void>();
    const screen = await render(
      <RangeSlider aria-label="Price" defaultValue={[49, 50]} onValueChange={change} />,
    );
    focus(screen.getByRole('slider', { name: 'From' }).element());
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
    expect(change).toHaveBeenCalledExactlyOnceWith([50, 50]);
  });

  test.each(['ltr', 'rtl'])('a press moves the nearest end, %s', async (dir) => {
    const change = vi.fn<(value: readonly [number, number]) => void>();
    const commit = vi.fn<(value: readonly [number, number]) => void>();
    const screen = await render(
      <div dir={dir}>
        <RangeSlider
          aria-label="Price"
          defaultValue={[20, 80]}
          onValueChange={change}
          onValueCommit={commit}
        />
      </div>,
    );
    const body = document.querySelector<HTMLElement>('.nd-slider-body');
    const line = document.querySelector<HTMLElement>('.nd-slider-line');
    if (!body || !line) throw new Error('No line');
    const width = line.offsetWidth;
    await userEvent.click(body, { position: { x: line.offsetLeft + width * 0.1, y: 10 } });
    const next = dir === 'ltr' ? [10, 80] : [20, 90];
    expect(change).toHaveBeenLastCalledWith(next);
    expect(commit).toHaveBeenCalledExactlyOnceWith(next);
    const end = dir === 'ltr' ? 'From' : 'To';
    await expect.element(screen.getByRole('slider', { name: end })).toHaveFocus();
  });

  test.each([
    [{ max: 10, step: 3 }, '0 – 9', [0, 9]],
    [{ max: 50, defaultValue: [20, 80] }, '20 – 50', [20, 50]],
    [{ max: 0.3, step: 0.1 }, '0 – 0.3', [0, 0.3]],
    [{ min: 10, max: 5 }, '10 – 10', [10, 10]],
  ] satisfies [RangeSliderProps, string, number[]][])(
    'shows and sends only the values that a step and the limits permit, %o',
    async (props, text, values) => {
      const commit = vi.fn<(value: readonly [number, number]) => void>();
      const { form } = await renderForm(
        <RangeSlider aria-label="Price" name="price" showValue onValueCommit={commit} {...props} />,
      );
      expect(document.querySelector('.nd-slider-value')?.textContent).toBe(text);
      expect(data(form)).toEqual(values.map(String));
      document.querySelector('.nd-slider-body input')?.dispatchEvent(new Event('change', { bubbles: true }));
      expect(commit).toHaveBeenCalledExactlyOnceWith(values);
    },
  );

  test('a smaller limit also moves a value that is shown', async () => {
    const slider = <RangeSlider aria-label="Price" defaultValue={[20, 80]} showValue />;
    const screen = await render(slider);
    await screen.rerender(cloneElement(slider, { max: 50 }));
    expect(document.querySelector('.nd-slider-value')?.textContent).toBe('20 – 50');
  });

  test('a press does nothing in a group that is off', async () => {
    const change = vi.fn<(value: readonly [number, number]) => void>();
    const commit = vi.fn<(value: readonly [number, number]) => void>();
    await render(
      <Fieldset legend="Filter" disabled>
        <RangeSlider
          aria-label="Price"
          defaultValue={[20, 80]}
          onValueChange={change}
          onValueCommit={commit}
        />
      </Fieldset>,
    );
    const body = document.querySelector<HTMLElement>('.nd-slider-body');
    if (!body) throw new Error('No line');
    await userEvent.click(body, { position: { x: body.offsetWidth * 0.4, y: 10 } });
    expect(change).not.toHaveBeenCalled();
    expect(commit).not.toHaveBeenCalled();
    // It also looks off.
    expect(getComputedStyle(body.querySelector('.nd-slider-line') ?? body).opacity).toBe('0.5');
  });

  test('a form gets two values, and can reset them', async () => {
    const { screen, form, reset } = await renderForm(
      <RangeSlider aria-label="Price" name="price" defaultValue={[20, 80]} />,
    );
    await screen.getByRole('slider', { name: 'To' }).fill('60');
    expect(data(form)).toEqual(['20', '60']);
    await reset();
    await expect.poll(() => data(form)).toEqual(['20', '80']);
  });
});

describe('Rating', () => {
  test('is a group of radio buttons that a form can read and reset', async () => {
    const change = vi.fn<(value: number) => void>();
    const { screen, form, reset } = await renderForm(
      <Rating aria-label="Quality" name="quality" defaultValue={2} onValueChange={change} />,
    );
    focus(screen.getByRole('radio', { name: '2 of 5' }).element());
    await userEvent.keyboard('{ArrowRight}');
    expect(change).toHaveBeenCalledExactlyOnceWith(3);
    expect(data(form)).toEqual(['3']);
    await reset();
    expect(data(form)).toEqual(['2']);
  });

  test('a read-only rating is a picture, and a form still gets it', async () => {
    const { screen, form } = await renderForm(<Rating aria-label="Quality" name="q" readOnly value={3.5} />);
    await expect.element(screen.getByRole('img', { name: 'Quality: 3.5 of 5' })).toBeVisible();
    expect(data(form)).toEqual(['3.5']);
  });
});

describe('ColorInput', () => {
  const options = [
    { value: '#1B51A5', label: 'Blue' },
    { value: '#1f6b47', label: 'Green' },
  ];

  test('takes a typed color, a short one and a swatch', async () => {
    const change = vi.fn<(value: string) => void>();
    const screen = await render(<ColorInput aria-label="Color" options={options} onValueChange={change} />);
    const input = screen.getByRole('textbox', { name: 'Color', exact: true });
    await input.fill('ABC');
    expect(change).not.toHaveBeenCalled();
    await userEvent.tab();
    expect(change).toHaveBeenLastCalledWith('#aabbcc');
    await input.fill('blue');
    await userEvent.tab();
    await expect.element(input).toHaveValue('#aabbcc');
    await screen.getByRole('button', { name: 'Blue' }).click();
    await expect.element(input).toHaveValue('#1b51a5');
    await expect
      .element(screen.getByRole('button', { name: 'Blue' }))
      .toHaveAttribute('aria-pressed', 'true');
  });

  test('a form gets the complete color with Enter, but not a wrong text', async () => {
    const { screen, form, sent, reset } = await renderForm(
      <ColorInput aria-label="Color" name="color" defaultValue="#1f6b47" />,
    );
    await screen.getByRole('textbox', { name: 'Color', exact: true }).fill('nice');
    await userEvent.keyboard('{Enter}');
    expect(sent).not.toHaveBeenCalled();
    await screen.getByRole('textbox', { name: 'Color', exact: true }).fill('#abc');
    await userEvent.keyboard('{Enter}');
    expect(sent).toHaveBeenCalledExactlyOnceWith([['color', '#aabbcc']]);
    await reset();
    await expect.poll(() => data(form)).toEqual(['#1f6b47']);
  });
});

const file = (name: string, type: string, size = 10): File => new File(['x'.repeat(size)], name, { type });

describe('FileUpload', () => {
  test('a reset keeps the files that the application gives', async () => {
    const files = [file('a.pdf', 'application/pdf')];
    const { screen, sent, reset } = await renderForm(
      <FileUpload aria-label="Files" name="files" value={files} onValueChange={() => {}} required />,
    );
    const input = screen.getByLabelText('Files', { exact: true }).element();
    if (!(input instanceof HTMLInputElement)) throw new Error('No input');
    await expect.poll(() => input.files?.length).toBe(1);
    await reset();
    // The component acts after the reset of the browser.
    await new Promise((resolve) => setTimeout(resolve, 50));
    await expect.element(screen.getByText('a.pdf')).toBeVisible();
    await expect.poll(() => input.files?.length).toBe(1);
    await screen.getByRole('button', { name: 'Send' }).click();
    expect(sent).toHaveBeenCalledOnce();
  });

  test('takes files in the limits and explains why it refused the others', async () => {
    const change = vi.fn<(files: readonly File[]) => void>();
    const screen = await render(
      <FileUpload
        aria-label="Files"
        multiple
        accept=".pdf, image/*"
        maxSize={100}
        maxFiles={2}
        onValueChange={change}
      />,
    );
    await screen
      .getByLabelText('Files')
      .upload([
        file('a.pdf', 'application/pdf'),
        file('big.pdf', 'application/pdf', 101),
        file('b.txt', 'text/plain'),
        file('c.png', 'image/png'),
        file('d.png', 'image/png'),
      ]);
    expect(change.mock.lastCall?.[0].map(({ name }) => name)).toEqual(['a.pdf', 'c.png']);
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(
        'big.pdf is too large.b.txt has a type that is not permitted.d.png is one file too many.',
      );
  });

  test('a form sends the files of the list, also after more files, a removal and a reset', async () => {
    const { screen, form, reset } = await renderForm(<FileUpload aria-label="Files" name="f" multiple />);
    const names = (): string[] =>
      new FormData(form).getAll('f').map((entry) => (entry instanceof File ? entry.name : ''));
    const input = screen.getByLabelText('Files');
    await input.upload(file('a.txt', 'text/plain'));
    await input.upload(file('b.txt', 'text/plain'));
    await expect.poll(names).toEqual(['a.txt', 'b.txt']);
    await screen.getByRole('button', { name: 'Remove a.txt' }).click();
    await expect.poll(names).toEqual(['b.txt']);
    await expect.element(input).toHaveFocus();
    await reset();
    await expect.poll(names).toEqual(['']);
    await expect.element(screen.getByText('b.txt')).not.toBeInTheDocument();
  });

  test('a new file takes the place of the old one, and shows its progress and its error', async () => {
    const screen = await render(<FileUpload aria-label="File" fileState={() => ({ progress: 30 })} />);
    await screen.getByLabelText('File').upload(file('a.txt', 'text/plain'));
    await screen.getByLabelText('File').upload(file('b.txt', 'text/plain'));
    await expect.element(screen.getByText('a.txt')).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('progressbar', { name: 'b.txt' }))
      .toHaveAttribute('aria-valuenow', '30');
    await screen.rerender(<FileUpload aria-label="File" fileState={() => ({ error: 'No connection' })} />);
    await expect.element(screen.getByRole('alert')).toHaveTextContent('No connection');
    await expectNoFaults();
  });
});

describe('TagsInput', () => {
  test('the keys add and remove tags', async () => {
    const change = vi.fn<(value: readonly string[]) => void>();
    const screen = await render(<TagsInput aria-label="Labels" onValueChange={change} />);
    const input = screen.getByRole('textbox');
    await input.click();
    await userEvent.keyboard('web{Enter}api,web,  {Enter}');
    expect(change).toHaveBeenLastCalledWith(['web', 'api']);
    await input.fill('');
    await userEvent.keyboard('{Backspace}');
    expect(change).toHaveBeenLastCalledWith(['web']);
    // Safari puts a button in the Tab order only if the user asks for it, so set the focus here.
    focus(screen.getByRole('button', { name: 'Remove web' }).element());
    await userEvent.keyboard('{Enter}');
    expect(change).toHaveBeenLastCalledWith([]);
    await expect.element(input).toHaveFocus();
  });

  test('takes a pasted list with lines, up to the limit', async () => {
    const change = vi.fn<(value: readonly string[]) => void>();
    const screen = await render(<TagsInput aria-label="Labels" maxTags={3} onValueChange={change} />);
    await paste(screen.getByRole('textbox').element(), 'one\ntwo; three\r\nfour\n');
    expect(change).toHaveBeenCalledExactlyOnceWith(['one', 'two', 'three']);
  });

  test('a form gets each tag, needs one, and can reset them', async () => {
    const { screen, form, sent, reset } = await renderForm(
      <TagsInput aria-label="Labels" name="l" required />,
    );
    const input = screen.getByRole('textbox');
    await input.click();
    await userEvent.keyboard('{Enter}');
    expect(sent).not.toHaveBeenCalled();
    await userEvent.keyboard('a{Enter}');
    expect(sent).not.toHaveBeenCalled();
    await userEvent.keyboard('b{Enter}{Enter}');
    expect(sent).toHaveBeenCalledExactlyOnceWith([
      ['l', 'a'],
      ['l', 'b'],
    ]);
    await reset();
    await expect.poll(() => data(form)).toEqual([]);
  });
});

describe('ChoiceCards', () => {
  const options = [
    { value: 'a', label: 'First', detail: 'Fast' },
    { value: 'b', label: 'Second' },
    { value: 'c', label: 'Third' },
  ] as const;

  test('one choice is a radio button', async () => {
    const change = vi.fn<(value: 'a' | 'b' | 'c') => void>();
    const screen = await render(
      <ChoiceCards label="Plan" options={options} defaultValue="a" onValueChange={change} />,
    );
    await screen.getByText('Second').click();
    expect(change).toHaveBeenCalledExactlyOnceWith('b');
    await expect.element(screen.getByRole('radio', { name: 'Second' })).toBeChecked();
  });

  test('no card looks selected before the first choice', async () => {
    const screen = await render(<ChoiceCards label="Plan" options={options} />);
    const mark = (name: string): string =>
      getComputedStyle(screen.getByRole('radio', { name }).element()).backgroundColor;
    const before = mark('Second');
    await screen.getByText('Second').click();
    expect(mark('Second')).not.toBe(before);
    expect(mark('Third')).toBe(before);
  });

  test('a form gets more than one choice in the order of the options, needs one, and can reset', async () => {
    const change = vi.fn<(value: readonly ('a' | 'b' | 'c')[]) => void>();
    const { screen, form, sent, reset } = await renderForm(
      <ChoiceCards
        multiple
        label="Checks"
        name="c"
        required
        options={options}
        defaultValue={['c']}
        onValueChange={change}
      />,
    );
    await screen.getByText('First').click();
    expect(change).toHaveBeenLastCalledWith(['a', 'c']);
    expect(data(form)).toEqual(['a', 'c']);
    await screen.getByText('First').click();
    await screen.getByText('Third').click();
    await screen.getByRole('button', { name: 'Send' }).click();
    expect(sent).not.toHaveBeenCalled();
    await reset();
    await expect.poll(() => data(form)).toEqual(['c']);
  });
});

describe('Fieldset', () => {
  test('has a name and a description, and turns its controls off', async () => {
    const { screen, form } = await renderForm(
      <Fieldset legend="Address" hint="In Europe" error="Write a street" disabled>
        <NumberInput aria-label="House" name="house" defaultValue={3} />
        <TagsInput aria-label="Notes" name="notes" defaultValue={['a']} />
      </Fieldset>,
    );
    await expect
      .element(screen.getByRole('group', { name: 'Address' }))
      .toHaveAccessibleDescription('Write a street In Europe');
    await expect.element(screen.getByRole('spinbutton')).toBeDisabled();
    expect(data(form)).toEqual([]);
  });
});

describe('InputGroup', () => {
  test('a press on the text gives the focus to the input, and a button keeps its own press', async () => {
    const press = vi.fn<() => void>();
    const screen = await render(
      <InputGroup start="kg" end={<Button onClick={press}>Copy</Button>}>
        <TextInput aria-label="Weight in kg" />
      </InputGroup>,
    );
    await screen.getByText('kg').click();
    await expect.element(screen.getByRole('textbox')).toHaveFocus();
    await screen.getByRole('button').click();
    expect(press).toHaveBeenCalledTimes(1);
  });
});

describe('Editable', () => {
  test('Enter saves and Escape brings back the old text', async () => {
    const change = vi.fn<(value: string) => void>();
    const { screen, sent } = await renderForm(
      <Editable aria-label="Title" name="title" defaultValue="Old" required onValueChange={change} />,
    );
    const input = screen.getByRole('textbox');
    await input.fill('Wrong');
    await userEvent.keyboard('{Escape}');
    await expect.element(input).toHaveValue('Old');
    expect(change).not.toHaveBeenCalled();
    await input.fill('New');
    await userEvent.keyboard('{Enter}');
    expect(change).toHaveBeenCalledExactlyOnceWith('New');
    expect(sent).not.toHaveBeenCalled();
    await input.fill('');
    await userEvent.tab();
    await expect.element(input).toHaveValue('New');
    expect(change).toHaveBeenCalledTimes(1);
  });
});

function Example(): ReactElement {
  const [bad, setBad] = useState(false);
  const errors = bad
    ? [
        { id: 'name', message: 'Write a name' },
        { id: 'plan', message: 'Select a plan' },
      ]
    : [];
  return (
    <>
      <FormErrors errors={errors} />
      <TextInput id="name" aria-label="Name" />
      <RadioGroup id="plan" aria-label="Plan" options={[{ value: 'a', label: 'Small' }]} />
      <Button
        onClick={() => {
          setBad(true);
        }}
      >
        Save
      </Button>
    </>
  );
}

describe('FormErrors', () => {
  test('gets the focus when it appears, and each link goes to its control', async () => {
    const screen = await render(<Example />);
    await screen.getByRole('button', { name: 'Save' }).click();
    await expect.element(screen.getByRole('group', { name: 'Correct these faults' })).toHaveFocus();
    await screen.getByRole('link', { name: 'Write a name' }).click();
    await expect.element(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
    await screen.getByRole('link', { name: 'Select a plan' }).click();
    await expect.element(screen.getByRole('radio', { name: 'Small' })).toHaveFocus();
    expect(location.hash).toBe('');
  });
});

test.each(['ltr', 'rtl'])(
  'no control needs a scroll to the side at 320 px with large text, %s',
  async (dir) => {
    await page.viewport(320, 900);
    document.documentElement.style.fontSize = '200%';
    document.documentElement.dir = dir;
    await render(
      <main>
        <NumberInput aria-label="A" defaultValue={12} />
        <PasswordInput aria-label="B" />
        <PinInput aria-label="C" />
        <Slider
          aria-label="D"
          showValue
          marks={[
            { value: 0, label: 'Low' },
            { value: 100, label: 'High' },
          ]}
        />
        <RangeSlider aria-label="E" />
        <Rating aria-label="F" />
        <ColorInput aria-label="G" options={[{ value: '#1b51a5', label: 'Blue' }]} />
        <FileUpload aria-label="H" />
        <TagsInput aria-label="I" defaultValue={['a-very-long-word-without-a-space-in-it']} />
        <ChoiceCards aria-label="J" options={[{ value: 'a', label: 'Conditions', detail: 'Explanation' }]} />
        <InputGroup start="https://">
          <TextInput aria-label="K" />
        </InputGroup>
        <Editable aria-label="L" defaultValue="A title" />
      </main>,
    );
    const wide = document.documentElement.scrollWidth;
    document.documentElement.style.fontSize = '';
    document.documentElement.dir = '';
    expect(wide).toBeLessThanOrEqual(320);
  },
);

const letters = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B' },
] as const;

const allControls = (on: boolean): ReactElement => {
  const value = on ? 'b' : 'a';
  return (
    <form aria-label="Form">
      <Checkbox name="checkbox" value="on" checked={on} onCheckedChange={() => {}}>
        Checkbox
      </Checkbox>
      <Switch name="switch" value="on" checked={on} onCheckedChange={() => {}}>
        Switch
      </Switch>
      <Select aria-label="Select" name="select" options={letters} value={value} onValueChange={() => {}} />
      <RadioGroup aria-label="Radio" name="radio" options={letters} value={value} onValueChange={() => {}} />
      <Rating aria-label="Rating" name="rating" value={on ? 4 : 2} onValueChange={() => {}} />
      <ChoiceCards
        aria-label="Cards"
        name="cards"
        multiple
        options={letters}
        value={[value]}
        onValueChange={() => {}}
      />
      <TagsInput aria-label="Tags" name="tags" value={[value]} onValueChange={() => {}} />
      <ColorInput
        aria-label="Color"
        name="color"
        value={on ? '#000000' : '#ffffff'}
        onValueChange={() => {}}
      />
      <NumberInput aria-label="Number" name="number" value={on ? 2 : 1} onValueChange={() => {}} />
      <Slider aria-label="Slider" name="slider" value={on ? 20 : 10} onValueChange={() => {}} />
    </form>
  );
};

describe('a reset of the form', () => {
  test('keeps the values that the application gives', async () => {
    const screen = await render(allControls(false));
    await screen.rerender(allControls(true));
    const form = screen.getByRole('form').element();
    if (!(form instanceof HTMLFormElement)) throw new Error('No form');
    const values = ['on', 'on', 'b', 'b', '4', 'b', 'b', '#000000', '2', '20'];
    expect(data(form)).toEqual(values);
    form.reset();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(data(form)).toEqual(values);
  });
});

test('the edge of a field with a fault stays whole while the field has the focus', async () => {
  await render(
    <Field label="Amount" error="Too much">
      <InputGroup end="EUR">
        <TextInput />
      </InputGroup>
    </Field>,
  );
  const input = page.getByRole('textbox');
  await input.click();
  const own = getComputedStyle(input.element());
  // A ground of the input would lie over the edge of the box around it.
  expect(own.backgroundColor).toBe('rgba(0, 0, 0, 0)');
  const box = input.element().closest('.nd-frame');
  if (!box) throw new Error('No box');
  expect(getComputedStyle(box).boxShadow).toContain('1.5px inset');
  expect(getComputedStyle(box).outlineStyle).toBe('solid');
});

test('a search is as high as the button in whose place it opens', async () => {
  await render(
    <>
      <Button>Search</Button>
      <SearchInput label="Search the list" />
    </>,
  );
  const height = document.querySelector('.nd-button')?.getBoundingClientRect().height;
  expect(height).toBe(32);
  expect(document.querySelector('.nd-search')?.getBoundingClientRect().height).toBe(height);
});

test('a search in a field shows its fault, as the other fields', async () => {
  await render(
    <Field label="Folder" error="No folder has this name">
      <SearchInput label="Search the folders" />
    </Field>,
  );
  const search = page.getByRole('searchbox', { name: 'Search the folders' });
  await expect.element(search).toHaveAttribute('aria-invalid', 'true');
  await expect.element(search).toHaveAccessibleDescription('No folder has this name');
  expect(getComputedStyle(search.element()).boxShadow).toContain('1.5px inset');
  await page.getByText('Folder', { exact: true }).click();
  await expect.element(search).toHaveFocus();
  await expectNoFaults();
});
