import { onTestFinished, test, expect } from 'vitest';
import { cdp, server, page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  Carousel,
  Checkbox,
  CopyIcon,
  IconButton,
  Menu,
  MenuItem,
  RadioGroup,
  Segmented,
  Select,
  Switch,
  Tabs,
  TextInput,
  Tooltip,
} from '../src/index.ts';
import { setLook } from './setup.ts';

const options = [
  { value: 'a', label: 'One' },
  { value: 'b', label: 'Off', disabled: true },
] as const;

/** The color of each part that is off, and of its line. */
function colors(): Map<string, string[]> {
  const all = new Map<string, string[]>();
  const probe = document.createElement('i');
  probe.style.color = 'GrayText';
  document.body.append(probe);
  const gray = getComputedStyle(probe).color;
  probe.remove();
  for (const element of document.querySelectorAll('[aria-disabled="true"], [data-disabled], :disabled')) {
    const { color, borderTopWidth, borderTopColor } = getComputedStyle(element);
    const name = element.getAttribute('aria-label') ?? element.textContent;
    const faults = [];
    // A box, a circle and a switch have no text of their own.
    if (!element.matches('[type="checkbox"], [type="radio"]') && color !== gray) faults.push(`text ${color}`);
    // The line of a tab is for the chosen one.
    if (!element.matches('[role="tab"]') && borderTopWidth !== '0px' && borderTopColor !== gray)
      faults.push(`line ${borderTopColor}`);
    all.set(`${element.tagName} ${name}`, faults);
  }
  return all;
}

test.runIf(server.browser === 'chromium').each(['paper', 'transit'])(
  'with the colors of the system, all that is off is grey, also a button that keeps the focus: %s',
  async (look) => {
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    onTestFinished(async () => {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    });
    setLook(look, 'light');
    await render(
      <>
        {(['primary', 'secondary', 'quiet', 'danger', 'link'] as const).map((variant) => (
          <Button key={variant} variant={variant} disabled>
            {variant}
          </Button>
        ))}
        <Button variant="primary" aria-disabled>
          Own
        </Button>
        <Tooltip text="It waits for a text">
          <Button variant="primary" disabled>
            With a reason
          </Button>
        </Tooltip>
        <IconButton label="Copy" disabled>
          <CopyIcon />
        </IconButton>
        <Carousel label="Pictures">
          <p>One</p>
          <p>Two</p>
        </Carousel>
        <Tabs
          label="Views"
          options={[
            { value: 'a', label: 'One', content: 'One' },
            { value: 'b', label: 'Off', content: 'Two', disabled: true },
          ]}
        />
        <Segmented label="Time" options={options} defaultValue="a" />
        <RadioGroup label="Way" options={options} defaultValue="a" />
        <Switch disabled>Night</Switch>
        <Checkbox disabled>Mail</Checkbox>
        <TextInput aria-label="Name" disabled defaultValue="Text" />
        <Select aria-label="Place" disabled options={options} />
        <Menu trigger={<Button>More</Button>} defaultOpen>
          <MenuItem disabled>Delete</MenuItem>
        </Menu>
      </>,
    );
    // The code of an open menu comes after the page.
    await expect.element(page.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
    await expect.poll(() => [...colors()].filter(([, faults]) => faults.length > 0)).toEqual([]);
    const names = [...colors().keys()].join();
    for (const name of ['Own', 'With a reason', 'Copy', 'Previous', 'Off', 'Name', 'Place', 'Delete'])
      expect(names).toContain(name);
  },
);
