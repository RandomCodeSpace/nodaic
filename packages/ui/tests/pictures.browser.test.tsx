import { useLayoutEffect, type MouseEvent, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { ImageStrip, Lightbox, ProseImage } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';
import './rooms.css';

const drawing = (width: number, height: number): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}"><rect width="100%" height="100%" fill="#1b51a5"/></svg>`)}`;

const image = (selector = 'img'): HTMLImageElement => {
  const element = document.querySelector<HTMLImageElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
const strip = (): HTMLElement => {
  const element = document.querySelector<HTMLElement>('.nd-image-strip');
  if (!element) throw new Error('No strip');
  return element;
};
const large = page.getByRole('dialog');

const big = (): HTMLImageElement => image('[role=dialog] img');
const size = (): number[] =>
  [...document.querySelectorAll('.nd-prose-image')].flatMap((part) => {
    const { width, height } = part.getBoundingClientRect();
    return [width, height];
  });

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(800, 700);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('the attributes of a picture', () => {
  test('go to the picture, also in the large view, and not to the button', async () => {
    const fault = vi.spyOn(console, 'error');
    const load = vi.fn<() => void>();
    const src = drawing(40, 20);
    await render(
      <ProseImage
        src={src}
        alt="Sales"
        id="sales"
        referrerPolicy="no-referrer"
        crossOrigin="anonymous"
        loading="eager"
        decoding="sync"
        fetchPriority="high"
        sizes="50vw"
        srcSet={`${src} 40w`}
        onLoad={load}
      />,
    );
    const small = image();
    expect(small.referrerPolicy).toBe('no-referrer');
    expect(small.crossOrigin).toBe('anonymous');
    expect(small.loading).toBe('eager');
    expect(small.decoding).toBe('sync');
    expect(small.getAttribute('fetchpriority')).toBe('high');
    expect(small.sizes).toBe('50vw');
    expect(small.srcset).toBe(`${src} 40w`);
    await expect.poll(() => load.mock.calls.length).toBe(1);
    const button = page.getByRole('button', { name: 'Sales' });
    expect(button.element().id).toBe('sales');
    expect(button.element().getAttributeNames().join(' ')).not.toMatch(
      /referrer|cross|load|decod|fetch|size[^d]*s|srcset/i,
    );
    await button.click();
    await expect.element(large).toBeVisible();
    const opened = image('[role=dialog] img');
    expect(opened.referrerPolicy).toBe('no-referrer');
    expect(opened.crossOrigin).toBe('anonymous');
    // React 18 warns about a name that it does not know.
    expect(fault).not.toHaveBeenCalled();
  });

  test('have the normal values, and a fault still shows the text', async () => {
    const fault = vi.fn<() => void>();
    const screen = await render(<ProseImage src={drawing(40, 20)} alt="Sales" loading={undefined} />);
    expect(image().loading).toBe('lazy');
    expect(image().decoding).toBe('async');
    expect(image().getAttributeNames().join(' ')).not.toMatch(/referrer|cross|fetch|sizes|srcset/i);
    await screen.rerender(<ProseImage src="/no-such-picture.png" alt="Sales" onError={fault} />);
    await expect.element(page.getByText('Sales')).toBeVisible();
    expect(fault).toHaveBeenCalledOnce();
  });

  test('keep the press and the focus when they do not load', async () => {
    const press = vi.fn<(event: MouseEvent<HTMLButtonElement>) => void>((event) => event.preventDefault());
    const screen = await render(<ProseImage src={drawing(40, 20)} alt="Sales" onClick={press} id="sales" />);
    page.getByRole('button', { name: 'Sales', exact: true }).element().focus();
    await screen.rerender(<ProseImage src="/no-such-picture.png" alt="Sales" onClick={press} id="sales" />);
    const failed = page.getByRole('button', { name: 'Sales. The image could not be shown.', exact: true });
    await expect.element(failed).toHaveFocus();
    expect(failed.element().id).toBe('sales');
    // The place is as large as its box says: 26 rem, with its edge and its space.
    expect(failed.element().getBoundingClientRect().width).toBe(416);
    await userEvent.keyboard('{Enter}');
    expect(press).toHaveBeenCalledOnce();
    await screen.rerender(<ProseImage src="/no-such-picture.png" alt="Sales" original="/original.png" />);
    await failed.click();
    await expect.element(page.getByRole('link', { name: 'Open original' })).toBeVisible();
    await expectNoFaults();
  });

  test('work in a Lightbox too', async () => {
    await render(
      <Lightbox
        label="Open"
        images={[{ src: drawing(40, 20), alt: 'Sales', referrerPolicy: 'no-referrer' }]}
      />,
    );
    await page.getByRole('button', { name: 'Open' }).click();
    await expect.element(large).toBeVisible();
    expect(image('[role=dialog] img').referrerPolicy).toBe('no-referrer');
  });

  test('that do not load in the window say so, and "Try again" asks for them again', async () => {
    await render(
      <Lightbox
        label="Open"
        images={[
          { src: '/no-such-picture.png', alt: 'Sales' },
          { src: drawing(40, 20), alt: 'Costs' },
        ]}
      />,
    );
    await page.getByRole('button', { name: 'Open' }).click();
    const words = page.getByRole('alert');
    await expect.element(words).toHaveTextContent('Sales. The image could not be shown.');
    expect(document.querySelector('[role=dialog] img')).toBeNull();
    await expectNoFaults();
    const again = page.getByRole('button', { name: 'Try again' });
    const asked = vi.fn();
    addEventListener('error', asked, true);
    onTestFinished(() => removeEventListener('error', asked, true));
    await again.click();
    // The button goes away, but the focus stays in the window.
    expect(document.activeElement?.closest('[role=dialog]')).not.toBeNull();
    expect(document.activeElement).not.toBe(document.querySelector('[role=dialog]'));
    await expect.element(words).toBeVisible();
    expect(asked).toHaveBeenCalledOnce();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(page.getByRole('dialog').getByRole('img', { name: 'Costs' })).toBeVisible();
    await expect.element(words).not.toBeInTheDocument();
  });
});

const boxes = (): { all: DOMRect; img: DOMRect } => ({
  all: document.querySelector('.nd-prose-image')?.getBoundingClientRect() ?? new DOMRect(),
  img: document.querySelector('img')?.getBoundingClientRect() ?? new DOMRect(),
});
const isThere = (): Promise<unknown> =>
  expect.poll(() => document.querySelector('[data-there]')).not.toBeNull();

/** The box of the picture before the browser can load it */
let early: number[] = [];
function First({ children }: { children: ReactElement }): ReactElement {
  useLayoutEffect(() => {
    early = size().map(Math.round);
  }, []);
  return children;
}
const rounded = (): number[] => size().map(Math.round);
const middle = (selector: string): number => {
  const { top, bottom } = document.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect();
  return (top + bottom) / 2;
};

describe('a picture of a text', () => {
  test.each([
    ['a screenshot', 1600, 900, 600, 338],
    ['a wide one', 1600, 400, 600, 150],
    ['one that is not wide', 300, 200, 300, 200],
    ['a photo of a phone', 780, 1690, 222, 481],
    ['a very high one', 300, 2400, 300, 480],
    ['an icon', 24, 24, 24, 24],
    ['a badge', 90, 20, 90, 20],
  ])('without a size, it has its natural form when it comes: %s', async (_, width, height, ...form) => {
    const all = (sized: boolean, key: string): ReactElement => (
      <First key={key}>
        <div ref={(element) => element?.style.setProperty('inline-size', '600px')}>
          <span id="before">Words</span>{' '}
          <ProseImage src={drawing(width, height)} alt="Sales" {...(sized && { width, height })} />{' '}
          <span id="after">words</span>
        </div>
      </First>
    );
    const { rerender } = await render(all(false, 'first'));
    expect(early).toEqual([416, 260]);
    await expect.poll(rounded).toEqual(form);
    // No bands: the picture fills its box.
    const { width: wide, height: high } = image().getBoundingClientRect();
    expect([wide, high].map(Math.round)).toEqual(form);
    expect(Math.abs(middle('#before') - middle('#after')) < 4).toBe(height < 40);
    // The next one with the same address, and one with a size from the application, have the place at once.
    for (const sized of [false, true]) {
      await rerender(all(sized, String(sized)));
      expect(early).toEqual(form);
      await expect.poll(() => image().complete).toBe(true);
      expect(rounded()).toEqual(form);
    }
    await expectNoFaults();
  });

  test('a very high one shows its start, and the large view has all of it', async () => {
    await render(<ProseImage src={drawing(300, 2400)} alt="Sales" />);
    await expect.poll(rounded).toEqual([300, 480]);
    expect(getComputedStyle(image()).objectFit).toBe('cover');
    await page.getByRole('button', { name: 'Sales' }).click();
    await expect.element(large).toBeVisible();
    expect(getComputedStyle(big()).objectFit).not.toBe('cover');
  });
});

describe('a small picture', () => {
  test.each([
    ['a screenshot', 1600, 900, 213, 120],
    ['a wide one', 1800, 420, 256, 60],
    ['a high one', 780, 1690, 55, 120],
    ['a small one', 24, 24, 24, 24],
    ['a very wide one', 2400, 60, 256, 6],
  ])(
    'is complete, in its own form, and its place is there before it: %s',
    async (_, width, height, ...form) => {
      let before = boxes();
      // React runs this before the browser can load the picture.
      function Before({ children }: { children: ReactElement }): ReactElement {
        useLayoutEffect(() => {
          before = boxes();
        }, []);
        return children;
      }
      // A row must not make the box higher.
      await render(
        <Before>
          <div className="test-inline">
            <ProseImage
              size="small"
              src={drawing(width, height)}
              alt="Sales"
              width={width}
              height={height}
              loading="eager"
            />
            <div className="test-box" />
          </div>
        </Before>,
      );
      await isThere();
      const { all, img } = boxes();
      expect(Math.abs(before.all.width - all.width)).toBeLessThan(0.1);
      expect(Math.abs(before.all.height - all.height)).toBeLessThan(0.1);
      expect(Math.abs(img.width - (form[0] ?? 0))).toBeLessThanOrEqual(1);
      expect(Math.abs(img.height - (form[1] ?? 0))).toBeLessThanOrEqual(1);
      // No bands, except for a picture that is too small for a press.
      expect(all.width).toBeCloseTo(Math.max(img.width, 44), 0);
      expect(all.height).toBeCloseTo(Math.max(img.height, 44), 0);
      await page.getByRole('button', { name: 'Sales' }).click();
      await expect.element(large).toBeVisible();
      // The large view has the picture itself, without the small size.
      expect(big().src).toBe(image('.nd-prose-image img').src);
      expect(big().getAttribute('width')).toBeNull();
    },
  );

  test('without a size, its place gets the form of the picture when it comes', async () => {
    let first: number | undefined;
    await render(
      // React runs this before the browser can load the picture.
      <div ref={(element) => void (first ??= element?.firstElementChild?.getBoundingClientRect().height)}>
        {/* No other test has this one, because the size of an earlier picture is known. */}
        <ProseImage size="small" src={drawing(1801, 420)} alt="Sales" loading="eager" />
      </div>,
    );
    expect(first).toBe(120);
    await isThere();
    const { img, all } = boxes();
    expect([Math.round(img.width), Math.round(img.height)]).toEqual([256, 60]);
    // Only the border is around it.
    expect([Math.round(all.width), Math.round(all.height)]).toEqual([256, 60]);
    await expectNoFaults();
  });

  test('in a narrow place, it becomes smaller and keeps its form', async () => {
    await page.viewport(200, 700);
    await render(
      <ProseImage
        size="small"
        src={drawing(1600, 900)}
        alt="Sales"
        width={1600}
        height={900}
        loading="eager"
      />,
    );
    await isThere();
    const { img } = boxes();
    expect(img.width).toBeLessThanOrEqual(200);
    expect(img.width / img.height).toBeCloseTo(16 / 9, 1);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(200);
  });

  test.each(['paper', 'transit'])(
    'has a ground for dark and for white letters in the dark: %s',
    async (look) => {
      setLook(look, 'dark');
      await render(
        <ProseImage
          size="small"
          src={drawing(400, 200)}
          alt="Sales"
          width={400}
          height={200}
          loading="eager"
        />,
      );
      await isThere();
      const parts = (getComputedStyle(image()).backgroundColor.match(/[\d.]+/g) ?? []).map((part) => {
        const value = Number(part) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      const light = 0.2126 * (parts[0] ?? 0) + 0.7152 * (parts[1] ?? 0) + 0.0722 * (parts[2] ?? 0);
      expect((light + 0.05) / 0.05).toBeGreaterThan(6);
      expect(1.05 / (light + 0.05)).toBeGreaterThan(3);
    },
  );
});

const names = Array.from({ length: 12 }, (_, index) => `Picture ${String(index + 1)}`);

function Strip({ count = 12 }: { count?: number }): ReactElement {
  return (
    <ImageStrip
      label="Pictures of the run"
      images={names.slice(0, count).map((alt, index) => ({
        src: drawing(index % 2 ? 100 : 200, 100),
        alt,
        width: index % 2 ? 100 : 200,
        height: 100,
        referrerPolicy: 'no-referrer',
      }))}
    />
  );
}

describe('ImageStrip', () => {
  test.each([
    [320, 'ltr'],
    [800, 'rtl'],
  ])('scrolls to the side and does not break the page: %s px, %s', async (width, direction) => {
    document.documentElement.dir = direction;
    onTestFinished(() => document.documentElement.removeAttribute('dir'));
    await page.viewport(width, 700);
    await render(<Strip />);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
    expect(strip().scrollWidth).toBeGreaterThan(strip().clientWidth + 100);
    const heights = [...document.querySelectorAll('.nd-prose-image')].map(
      (part) => part.getBoundingClientRect().height,
    );
    expect(new Set(heights)).toEqual(new Set([80]));
    // The form of the picture is there before it comes.
    const [first, second] = [...document.querySelectorAll('img')].map(
      (part) => part.getBoundingClientRect().width,
    );
    expect((first ?? 0) / (second ?? 1)).toBeCloseTo(2, 0);
    await expect.poll(() => getComputedStyle(strip()).maskImage).toContain('gradient');
    await expectNoFaults();
  });

  test('the Tab key brings each picture into view, with its line', async () => {
    await page.viewport(320, 700);
    await render(<Strip />);
    page.getByRole('button', { name: 'Picture 1', exact: true }).element().focus();
    for (let step = 0; step < 5; step += 1) await userEvent.tab();
    const sixth = page.getByRole('button', { name: 'Picture 6' });
    await expect.element(sixth).toHaveFocus();
    await expect
      .poll(() => {
        const part = sixth.element().getBoundingClientRect();
        const room = strip().getBoundingClientRect();
        return part.left >= room.left && part.right <= room.right;
      })
      .toBe(true);
  });

  test('a press shows the picture large, with the others beside it, and the focus comes back', async () => {
    await render(<Strip count={4} />);
    await page.getByRole('button', { name: 'Picture 2' }).click();
    await expect.element(page.getByRole('dialog', { name: 'Pictures of the run' })).toBeVisible();
    expect(big().alt).toBe('Picture 2');
    expect(big().referrerPolicy).toBe('no-referrer');
    await page.getByRole('button', { name: 'Next' }).click();
    await expect.poll(() => big().alt).toBe('Picture 3');
    await userEvent.keyboard('{Escape}');
    await expect.element(large).not.toBeInTheDocument();
    // The person looked at this one last.
    await expect.element(page.getByRole('button', { name: 'Picture 3' })).toHaveFocus();
  });

  test('a few pictures have no soft edge, and one that cannot load keeps its place', async () => {
    await render(
      <ImageStrip
        label="Pictures"
        images={[
          { src: drawing(200, 100), alt: 'One' },
          { src: '/no-such-picture.png', alt: 'A picture with a very long name that is not there today' },
        ]}
      />,
    );
    await expect.poll(() => document.querySelector('[data-failed]')).not.toBeNull();
    expect(size()).toEqual([128, 80, 128, 80]);
    expect(strip().scrollWidth).toBeLessThanOrEqual(strip().clientWidth);
    expect(getComputedStyle(strip()).getPropertyValue('--nd-fade-end')).toBe('0px');
    await expectNoFaults();
  });
});
