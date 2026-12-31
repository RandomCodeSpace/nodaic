import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Avatar,
  AvatarGroup,
  Banner,
  Button,
  ButtonGroup,
  Code,
  CopyIcon,
  Count,
  DescriptionList,
  Grid,
  Heading,
  Highlight,
  IconButton,
  Link,
  List,
  ListItem,
  ProgressCircle,
  Prose,
  Segmented,
  Stack,
  Stat,
  Tabs,
  Text,
  ToggleButton,
  Pagination,
  ChoiceCards,
  Note,
} from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

const boxes = (part: string): DOMRect[] =>
  [...document.querySelectorAll(part)].map((one) => one.getBoundingClientRect());

test.each([312, 900])(
  'the values of a list of facts stand at the end, each with its quiet word before it: %s px',
  async (width) => {
    await page.viewport(width, 600);
    await render(
      <DescriptionList
        orientation="between"
        items={[
          { key: 'a', label: 'Model', detail: '47 calls', value: '4m 12s' },
          { key: 'b', label: 'Waited for you', detail: '3 requests', value: '58s' },
          { key: 'c', label: 'Written', value: '6,420' },
          { key: 'd', label: 'Counted for', value: 'A model that has a very long name with many words' },
        ]}
      />,
    );
    const list = boxes('.nd-description-list')[0];
    const [names, details, values] = ['dt', '.nd-description-detail', '.nd-description-value'].map(boxes);
    // A row is 24 px, and a name keeps its line.
    expect((names?.[1]?.top ?? 0) - (names?.[0]?.top ?? 0)).toBe(24);
    expect(names?.map(({ height }) => height)).toEqual([20, 20, 20, 20]);
    expect(new Set(values?.map(({ right }) => Math.round(right)))).toEqual(
      new Set([Math.round(list?.right ?? 0)]),
    );
    expect(details?.[0]?.right).toBeCloseTo(details?.[1]?.right ?? 0, 1);
    expect(details?.[1]?.right).toBeLessThan(values?.[1]?.left ?? 0);
    expect((values?.[3]?.height ?? 0) > 20).toBe(width === 312);
    expect(page.getByRole('definition').first().element().textContent).toBe('47 calls 4m 12s');
    await expectNoFaults();
  },
);

describe('Avatar', () => {
  test('shows the initials if the image fails', async () => {
    const screen = await render(<Avatar name="Ada King Lovelace" src="/no-such-image.png" />);
    const avatar = screen.getByRole('img', { name: 'Ada King Lovelace' });
    await expect.element(avatar).toHaveTextContent('AL');
    expect(avatar.element().querySelector('img')).toBeNull();
  });

  test('shows the initials if the image of server HTML failed before the page started', async () => {
    const avatar = <Avatar name="Ada Lovelace" src="/no-such-image.png" />;
    const host = document.body.appendChild(document.createElement('div'));
    host.append(...new DOMParser().parseFromString(renderToString(avatar), 'text/html').body.children);
    const image = host.querySelector('img');
    if (!image) throw new Error('No image');
    await expect.poll(() => image.complete).toBe(true);
    const root = hydrateRoot(host, avatar);
    await expect.poll(() => host.textContent).toBe('AL');
    root.unmount();
    host.remove();
  });

  test('keeps an image that loads, and tries a new address', async () => {
    const source = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>';
    const screen = await render(<Avatar name="Ada" src="/no-such-image.png" />);
    const avatar = screen.getByRole('img', { name: 'Ada' });
    await expect.element(avatar).toHaveTextContent('A');
    await screen.rerender(<Avatar name="Ada" src={source} />);
    await expect.poll(() => avatar.element().querySelector('img')?.complete).toBe(true);
    await expect.element(avatar).toHaveTextContent('');
  });

  test('a group shows how many it leaves out', async () => {
    const screen = await render(
      <AvatarGroup label="Members" max={2}>
        <Avatar name="Ada" />
        <Avatar name="Alan" />
        <Avatar name="Grace" />
        <Avatar name="Edsger" />
      </AvatarGroup>,
    );
    await expect.element(screen.getByRole('img', { name: '2 more' })).toHaveTextContent('+2');
    expect(screen.getByRole('img').all()).toHaveLength(3);
  });
});

describe('Count', () => {
  test('cuts a high number and hides a zero', async () => {
    const screen = await render(<Count count={120} label="120 new" />);
    await expect.element(screen.getByText('99+')).toBeVisible();
    await screen.rerender(<Count count={0} label="0 new" />);
    await expect.element(screen.getByText('0 new')).not.toBeInTheDocument();
  });
});

describe('Banner', () => {
  test('closes and says so', async () => {
    const change = vi.fn<(open: boolean) => void>();
    const screen = await render(
      <Banner title="Maintenance" onOpenChange={change}>
        Sunday
      </Banner>,
    );
    await screen.getByRole('button', { name: 'Close' }).click();
    expect(change).toHaveBeenCalledExactlyOnceWith(false);
    await expect.element(screen.getByRole('region', { name: 'Maintenance' })).not.toBeInTheDocument();
  });

  test('stays open while the application says so', async () => {
    const screen = await render(
      <Banner open onOpenChange={() => {}}>
        Sunday
      </Banner>,
    );
    await screen.getByRole('button', { name: 'Close' }).click();
    await expect.element(screen.getByText('Sunday')).toBeVisible();
  });
});

describe('ToggleButton', () => {
  test('changes its state with each press', async () => {
    const change = vi.fn<(pressed: boolean) => void>();
    const screen = await render(<ToggleButton onPressedChange={change}>Bold</ToggleButton>);
    const button = screen.getByRole('button', { name: 'Bold' });
    await expect.element(button).toHaveAttribute('aria-pressed', 'false');
    await button.click();
    await expect.element(button).toHaveAttribute('aria-pressed', 'true');
    await button.click();
    expect(change.mock.calls).toEqual([[true], [false]]);
  });

  test('shows the state of the application', async () => {
    const screen = await render(
      <ToggleButton pressed={false} onPressedChange={() => {}}>
        Bold
      </ToggleButton>,
    );
    const button = screen.getByRole('button', { name: 'Bold' });
    await button.click();
    await expect.element(button).toHaveAttribute('aria-pressed', 'false');
  });
});

/** The color of the text, and the color behind it. */
function colors(element: Element): readonly string[] {
  const { color, backgroundColor } = getComputedStyle(element);
  return [color, backgroundColor];
}

describe.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
] as const)('a selected part in %s %s', (look, scheme) => {
  test('shows its icon also below the pointer', async () => {
    setLook(look, scheme);
    const screen = await render(
      <>
        <IconButton label="Pin" aria-pressed="true">
          <CopyIcon />
        </IconButton>
        <ToggleButton defaultPressed>Bold</ToggleButton>
      </>,
    );
    for (const button of screen.getByRole('button').elements()) {
      const [ink, back] = colors(button);
      expect(ink).not.toBe(back);
      await userEvent.hover(button);
      expect(colors(button)).toEqual([ink, back]);
    }
  });

  test('has readable quiet text in it', async () => {
    setLook(look, scheme);
    const label = (
      <>
        Open{' '}
        <Text as="span" tone="neutral">
          12
        </Text>{' '}
        <Text as="span" caption>
          3
        </Text>
      </>
    );
    await render(
      <Stack>
        <Segmented
          label="Kind"
          defaultValue="a"
          options={[
            { value: 'a', label },
            { value: 'b', label: 'All' },
          ]}
        />
        <Tabs
          label="Parts"
          options={[
            { value: 'a', label, content: 'One' },
            { value: 'b', label: 'Two', content: 'Two' },
          ]}
        />
        <ToggleButton defaultPressed>{label}</ToggleButton>
      </Stack>,
    );
    await expectNoFaults();
  });
});

describe('Highlight', () => {
  test('marks each word of the search, also with signs', async () => {
    const screen = await render(<Highlight query=" (ada) LOVE ">Ada (ada) Lovelace</Highlight>);
    const marks = screen.container.querySelectorAll('mark');
    expect([...marks].map((mark) => mark.textContent)).toEqual(['(ada)', 'Love']);
    expect(screen.container.textContent).toBe('Ada (ada) Lovelace');
  });

  test('marks nothing without a search', async () => {
    const screen = await render(<Highlight query="  ">Ada</Highlight>);
    expect(screen.container.querySelector('mark')).toBeNull();
  });
});

describe('Link', () => {
  test('says that it goes to another site or opens a tab', async () => {
    const screen = await render(
      <>
        <Link href="https://example.com" external>
          Site
        </Link>
        <Link href="https://example.com" external target="_blank">
          Tab
        </Link>
      </>,
    );
    await expect.element(screen.getByRole('link', { name: 'Site (other site)' })).toBeVisible();
    await expect.element(screen.getByRole('link', { name: 'Tab (opens in a new tab)' })).toBeVisible();
  });
});

describe('ProgressCircle', () => {
  test('draws the same part that it says', async () => {
    const screen = await render(<ProgressCircle label="Upload" value={30} max={40} />);
    await expect.element(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '30');
    const arc = screen.container.querySelectorAll('circle')[1];
    expect(arc?.getAttribute('stroke-dasharray')).toBe('75 100');
  });
});

describe('Text', () => {
  test('one line ends with an ellipsis and a limit cuts the other lines', async () => {
    const long = 'word '.repeat(80);
    const screen = await render(
      <>
        <Text lines={1}>{long}</Text>
        <Text lines={3}>{long}</Text>
      </>,
    );
    const [one, three] = screen.container.querySelectorAll('p');
    if (!one || !three) throw new Error('No text');
    expect(one.scrollWidth).toBeGreaterThan(one.clientWidth);
    expect(three.clientHeight).toBeGreaterThan(one.clientHeight * 2.5);
    expect(three.clientHeight).toBeLessThan(one.clientHeight * 3.5);
  });
});

describe.each(['paper', 'transit'])('at 320 px, %s', (look) => {
  test.each(['ltr', 'rtl'])('long content does not scroll to the side, %s', async (direction) => {
    await page.viewport(320, 600);
    setLook(look, 'light');
    const long = 'averylongnamewithoutanyspace'.repeat(3);
    await render(
      <div dir={direction}>
        <Stack>
          <Heading>{long}</Heading>
          <Text>{long}</Text>
          <Code>{long}</Code>
          <Grid min="l">
            <Stat label="Runs" value={long} />
          </Grid>
          <DescriptionList items={[{ key: 'a', label: 'Name', value: long }]} />
          <List>
            <ListItem title={long} mark={<Avatar name="Ada" />} actions={<Button>Open</Button>}>
              {long}
            </ListItem>
          </List>
          <Banner title={long} actions={<Button>Read the notes</Button>}>
            {long}
          </Banner>
          <ButtonGroup label="Views">
            <Button>Overview of all</Button>
            <Button>History of changes</Button>
            <Button>Settings of runs</Button>
          </ButtonGroup>
          <Prose>
            <p>{long}</p>
            <pre>{long}</pre>
            <table>
              <tbody>
                <tr>
                  <td>{long}</td>
                  <td>{long}</td>
                </tr>
              </tbody>
            </table>
          </Prose>
        </Stack>
      </div>,
    );
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
  });
});

describe('points of a design review', () => {
  test.each(['s', 'm', 'l'] as const)('a ring of 99 % is not complete: %s', async (size) => {
    const screen = await render(<ProgressCircle label="Upload" value={99} size={size} />);
    const line = screen.container.querySelector('.nd-progress-circle-value');
    const [part = 0] = (line?.getAttribute('stroke-dasharray') ?? '').split(' ').map(Number);
    const width = screen.container.querySelector('svg')?.getBoundingClientRect().width ?? 0;
    // A complete ring has 100 units, and the drawing has 38 units from side to side.
    expect(((100 - part) * width) / 38).toBeGreaterThan(1.2);
    expect(line && getComputedStyle(line).strokeLinecap).toBe('butt');
  });

  test.each(['paper', 'transit'])('%s: 100%% has room in the ring', async (look) => {
    setLook(look, 'light');
    const screen = await render(
      <ProgressCircle label="Upload" value={100}>
        100%
      </ProgressCircle>,
    );
    const text =
      screen.container.querySelector('.nd-progress-circle-text')?.getBoundingClientRect().width ?? 0;
    const line = Number.parseFloat(
      getComputedStyle(screen.container.querySelector('svg') ?? document.body).strokeWidth,
    );
    expect(text).toBeLessThan((48 / 38) * (2 * 15.9155 - line) - 1);
    setLook('paper', 'light');
  });

  test('in a group of people, a circle never covers the letters of the one before it', async () => {
    const screen = await render(
      <AvatarGroup label="Team">
        <Avatar name="Mia Wang" />
        <Avatar name="Will Moss" />
      </AvatarGroup>,
    );
    const [first, second] = screen.container.querySelectorAll('.nd-avatar');
    const range = document.createRange();
    range.selectNodeContents(first ?? document.body);
    // The ring around the next one is 2 px wide.
    expect(range.getBoundingClientRect().right).toBeLessThanOrEqual(
      (second?.getBoundingClientRect().left ?? 0) - 2,
    );
  });

  test('the line of the focus in a banner has the color of its text', async () => {
    const screen = await render(<Banner title="Maintenance">On Sunday.</Banner>);
    const close = screen.container.querySelector<HTMLElement>('.nd-banner-close');
    close?.focus({ focusVisible: true });
    const banner = screen.container.querySelector('.nd-banner');
    expect(close && getComputedStyle(close).outlineColor).toBe(banner && getComputedStyle(banner).color);
  });

  test('a button that is off does not react to the pointer', async () => {
    await render(<Pagination label="Pages" count={9} defaultValue={1} />);
    const previous = page.getByRole('button', { name: 'Previous' });
    const ground = (): string => getComputedStyle(previous.element()).backgroundColor;
    const before = ground();
    await previous.hover({ force: true });
    await new Promise((done) => setTimeout(done, 200));
    expect(ground()).toBe(before);
  });

  test('a chosen card keeps its color below the pointer', async () => {
    const screen = await render(
      <ChoiceCards
        label="Services"
        multiple
        defaultValue={['a']}
        options={[{ value: 'a', label: 'Database' }]}
      />,
    );
    const card = screen.container.querySelector('.nd-card-option');
    const ground = (): string => getComputedStyle(card ?? document.body).backgroundColor;
    const before = ground();
    await page.getByText('Database').hover();
    expect(ground()).toBe(before);
  });

  test('the close button of a note stays in the note, also with its line of the focus', async () => {
    const screen = await render(
      <Note title="Reports are faster" onOpenChange={() => undefined}>
        Two seconds.
      </Note>,
    );
    const note = screen.container.querySelector('.nd-note')?.getBoundingClientRect();
    const close = screen.container.querySelector('.nd-note-close')?.getBoundingClientRect();
    expect((close?.top ?? 0) - 2).toBeGreaterThanOrEqual(note?.top ?? Infinity);
    expect((close?.right ?? Infinity) + 2).toBeLessThanOrEqual(note?.right ?? 0);
  });

  test.each(['paper', 'transit'])(
    'a note with a button is one line, and two on a phone: %s',
    async (look) => {
      const line = (
        <Note
          tone="warning"
          title="The disk is nearly full."
          icon={<CopyIcon />}
          action={<Button size="small">Remove old files</Button>}
        >
          1.9 GB are free, and each new copy of the project needs some space of its own.
        </Note>
      );
      setLook(look, 'light');
      await page.viewport(900, 600);
      const screen = await render(line);
      const place = (part: string): DOMRect =>
        (screen.container.querySelector(part) ?? document.body).getBoundingClientRect();
      expect(place('.nd-note').height).toBe(36);
      expect(place('.nd-note').right - place('.nd-button').right).toBeCloseTo(8, 0);
      await expectNoFaults();
      await page.viewport(390, 600);
      expect(place('.nd-button').top).toBeGreaterThanOrEqual(place('.nd-note-body').bottom);
      // The icon stands before all lines of the text, and the button is at their start.
      expect(place('.nd-button').left).toBeCloseTo(place('.nd-note-title > .nd-part').left, 0);
      expect(place('.nd-icon').right).toBeLessThan(place('.nd-button').left);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
      setLook(look, 'dark');
      await expectNoFaults();
      await page.viewport(1024, 768);
    },
  );

  test('from right to left, a value with a unit keeps its order and stands at the right', async () => {
    const screen = await render(
      <div dir="rtl">
        <Stat label="Median time" value="4 min" />
      </div>,
    );
    const value = screen.container.querySelector('.nd-stat-value');
    const text = value?.firstChild;
    if (!text) throw new Error('No value');
    const place = (from: number, to: number): DOMRect => {
      const range = document.createRange();
      range.setStart(text, from);
      range.setEnd(text, to);
      return range.getBoundingClientRect();
    };
    expect(place(0, 1).left).toBeLessThan(place(2, 5).left);
    expect(place(2, 5).right).toBeCloseTo(value?.getBoundingClientRect().right ?? 0, 0);
  });
});
