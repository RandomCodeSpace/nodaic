// Opens each part with a finger, and looks for what is wrong after it. A picture at rest shows none of this. Only Chromium can
// act as a phone here.
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { cdp } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, IconButton } from '../src/index.ts';
import { small } from './finger.ts';

const longName = 'A long name of some words that a person can give to a thing';
const longWord = 'Donaudampfschifffahrtsgesellschaftskapitaen';
/** The properties with words that a person reads. */
const words =
  /^(?:children|label|title|text|name|detail|description|legend|hint|help|note|error|reason|offReason|lostReason|header|summary|subject|result|author|path|file|unit|valueText|caption|message|group|preview|foot|placeholder|end)$/;

/** The same part with long names: each text gets 60 letters, and each second one a word of 40 letters. */
export function stretch(part: ReactElement, buttons = true): ReactElement {
  let turn = 0;
  const change = (value: unknown, key: string): unknown => {
    if (typeof value === 'string') {
      if (!words.test(key) || value.length > 45 || !/\p{L}{2}/u.test(value)) return value;
      turn += 1;
      if (/^(?:path|file|name)$/.test(key)) return value.replace(/^(.*?)([^/]*)$/, `$1${longWord}-$2`);
      return `${value} ${turn % 2 ? longName : longWord}`;
    }
    if (Array.isArray(value)) return value.map((each) => change(each, key));
    if (isValidElement<Record<string, unknown>>(value)) {
      if (!buttons && value !== part && (value.type === Button || value.type === IconButton)) return value;
      const next: Record<string, unknown> = {};
      for (const [name, prop] of Object.entries(value.props)) {
        const changed = change(prop, name);
        if (changed !== prop) next[name] = changed;
      }
      return Object.keys(next).length > 0 ? cloneElement(value, next as { children?: ReactNode }) : value;
    }
    if (value instanceof Object && Object.getPrototypeOf(value) === Object.prototype)
      return Object.fromEntries(Object.entries(value).map(([name, prop]) => [name, change(prop, name)]));
    return value;
  };
  const changed = change(part, 'children');
  return isValidElement(changed) ? changed : part;
}

const frame = (): Promise<number> => new Promise(requestAnimationFrame);
export const wait = (time: number): Promise<void> => new Promise((done) => setTimeout(done, time));

/** Waits for the end of the movements. A spinner never ends. */
export async function calm(): Promise<void> {
  for (let turn = 0; turn < 3; turn += 1) await frame();
  const ends = document
    .getAnimations()
    .filter(
      (one) => one.timeline === document.timeline && one.effect?.getComputedTiming().endTime !== Infinity,
    );
  await Promise.race([Promise.allSettled(ends.map((one) => one.finished)), wait(700)]);
  await frame();
}

/** Puts one finger on the middle of an element, for a time. The result takes it away. */
export async function touch(element: Element, time = 40): Promise<() => Promise<void>> {
  const box = element.getBoundingClientRect();
  const outer = window.frameElement?.getBoundingClientRect();
  const x = (outer?.left ?? 0) + box.left + box.width / 2;
  const y = (outer?.top ?? 0) + box.top + box.height / 2;
  await cdp().send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await wait(time);
  return async () => {
    await cdp().send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
}

const control =
  'button, a[href], input, select, textarea, summary, [role^="menuitem"], [role="option"], [role="tab"], [role="treeitem"], [role="slider"], [role="separator"][tabindex]';
const popups =
  '.nd-modal, [data-nd-popup], .nd-tooltip, [role="tooltip"], .nd-hover-card, .nd-popup, [popover]:popover-open';

const nameOf = (element: Element): string => {
  const own = (element.getAttribute('class') ?? '').split(' ').filter((name) => name && name !== 'nd');
  return `${element.tagName.toLowerCase()}${own.map((name) => `.${name}`).join('')}`;
};
const isSeen = (element: Element): boolean =>
  element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
  !element.closest('.nd-hidden, [inert], [aria-hidden="true"]');

/** The controls that a finger can reach. Of the same kind, only the first and the last one. */
export function reachable(root: ParentNode = document.body): HTMLElement[] {
  const kinds = new Map<string, HTMLElement[]>();
  for (const element of root.querySelectorAll<HTMLElement>(
    `${control}, [data-nd-tip], [data-nd-area], .nd-message`,
  )) {
    if (!isSeen(element) || element.matches('select, [type="file"], [type="color"], [type="hidden"]'))
      continue;
    const { left, top, width, height } = element.getBoundingClientRect();
    const at = document.elementFromPoint(left + width / 2, top + height / 2);
    if (!at || !(element.contains(at) || at.contains(element))) continue;
    const kind = `${nameOf(element)} ${element.getAttribute('aria-haspopup') ?? ''} ${element.getAttribute('aria-label') ?? ''}`;
    kinds.set(kind, [...(kinds.get(kind) ?? []), element]);
  }
  return [...kinds.values()].flatMap((all) =>
    all.length > 1 ? all.filter((_, i) => i === 0 || i === all.length - 1) : all,
  );
}

/** Is a part of this element cut away by a box around it at this side? Then it is not outside for a person. */
function isCut(element: Element | null, root: Element): boolean {
  for (let box = element; box && box !== root; box = box.parentElement) {
    if (box.matches('.nd-hidden, .nd-skip-link')) return true;
    if (getComputedStyle(box).overflowX !== 'visible') return true;
    if (getComputedStyle(box).position === 'fixed' && root === document.body) return false;
  }
  return false;
}

function outside(root: Element, left: number, right: number): string[] {
  const faults: string[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node instanceof Element ? node : node.parentElement;
    if (!element || !isSeen(element) || isCut(node.parentElement, root)) continue;
    const range = document.createRange();
    if (node instanceof Element) range.selectNode(node);
    else range.selectNodeContents(node);
    for (const box of node instanceof Element ? [node.getBoundingClientRect()] : range.getClientRects())
      if (box.width > 1 && box.height > 1 && (box.left < left - 1 || box.right > right + 1))
        faults.push(
          `${node instanceof Element ? '' : 'text in '}${nameOf(element)} ${String(Math.round(box.left - left))}/${String(Math.round(box.right - right))}`,
        );
  }
  return faults;
}

/** The part of an element that no box around it cuts or scrolls away. */
function seenBox(element: Element): DOMRect {
  let { left, top, right, bottom } = element.getBoundingClientRect();
  for (let box = element.parentElement; box && box !== document.body; box = box.parentElement) {
    const { overflowX, overflowY, position } = getComputedStyle(box);
    const cut = box.getBoundingClientRect();
    if (overflowX !== 'visible') [left, right] = [Math.max(left, cut.left), Math.min(right, cut.right)];
    if (overflowY !== 'visible') [top, bottom] = [Math.max(top, cut.top), Math.min(bottom, cut.bottom)];
    if (position === 'fixed') break;
  }
  return new DOMRect(left, top, Math.max(0, right - left), Math.max(0, bottom - top));
}

/** All faults that a person can see now. */
export function faultsNow(opener?: Element): string[] {
  const faults: string[] = [];
  const page = document.documentElement;
  if (page.scrollWidth > page.clientWidth)
    faults.push(`side scroll: ${String(page.scrollWidth - page.clientWidth)} px`);
  for (const fault of outside(document.body, 0, innerWidth)) faults.push(`outside of the window: ${fault}`);

  const open = [...document.querySelectorAll(popups)].filter(isSeen);
  for (const popup of open) {
    const box = popup.getBoundingClientRect();
    if (box.width === 0) continue;
    if (box.top < -1 || box.bottom > innerHeight + 1)
      faults.push(
        `outside of the window: ${nameOf(popup)} ${String(Math.round(box.top))} to ${String(Math.round(box.bottom))}`,
      );
    if (box.width < 80 && popup.textContent.trim().length > 12)
      faults.push(`narrow popup: ${nameOf(popup)} ${String(Math.round(box.width))}`);
    for (const fault of outside(popup, box.left, box.right))
      faults.push(`outside of ${nameOf(popup)}: ${fault}`);
    const modal =
      popup.closest('[aria-modal="true"], .nd-modal, .nd-tour, .nd-shell-rail') ??
      popup.querySelector('[aria-modal="true"]');
    if (!modal && opener?.isConnected && !popup.contains(opener)) {
      const own = opener.getBoundingClientRect();
      const wide = Math.min(own.right, box.right) - Math.max(own.left, box.left);
      const high = Math.min(own.bottom, box.bottom) - Math.max(own.top, box.top);
      // A menu after a hold stands at the finger.
      if (wide > 2 && high > 4 && !popup.matches('[role="menu"], :has(> [role="menu"])'))
        faults.push(
          `covers its control: ${nameOf(popup)} over ${nameOf(opener)} by ${String(Math.round(high))} px`,
        );
    }
  }

  const controls = [...document.querySelectorAll<HTMLElement>(control)].filter(isSeen);
  for (const one of controls) {
    const { left, top, width, height } = seenBox(one);
    if (width < 4 || height < 4) continue;
    const by = new Map<Element, number>();
    let all = 0;
    for (let x = 0; x < 7; x += 1)
      for (let y = 0; y < 5; y += 1) {
        const at = document.elementFromPoint(left + ((x + 0.5) * width) / 7, top + ((y + 0.5) * height) / 5);
        if (!at) continue;
        all += 1;
        const other = at.closest(control);
        if (
          other &&
          other !== one &&
          !one.contains(other) &&
          !other.contains(one) &&
          !(one instanceof HTMLInputElement && one.labels?.[0]?.contains(at))
        )
          by.set(other, (by.get(other) ?? 0) + 1);
      }
    for (const [other, count] of by)
      if (count > all * 0.1 && !open.some((popup) => popup.contains(other) && !popup.contains(one)))
        faults.push(
          `covered: ${nameOf(one)} by ${nameOf(other)}, ${String(Math.round((count / all) * 100))} %`,
        );
  }

  for (const element of document.querySelectorAll<HTMLElement>('body *')) {
    if (!isSeen(element) || element.matches('input, textarea, pre, .nd-hidden *')) continue;
    const hasText = [...element.childNodes].some((node) => node instanceof Text && node.data.trim());
    if (!hasText) continue;
    // The box that cuts can be some steps above.
    for (let box: HTMLElement | null = element, up = 0; box && up < 3; box = box.parentElement, up += 1) {
      const style = getComputedStyle(box);
      if (style.display === 'inline' || !/hidden|clip/.test(`${style.overflowX} ${style.overflowY}`))
        continue;
      const wide = box.scrollWidth > box.clientWidth + 1 && /hidden|clip/.test(style.overflowX);
      const high = style.webkitLineClamp !== 'none' && box.scrollHeight > box.clientHeight + 2;
      if ((wide || high) && !box.closest('[title], [data-nd-tip]')) {
        faults.push(
          `cut without a way to read it: ${nameOf(box)} ${String(box.clientWidth)} of ${String(box.scrollWidth)}`,
        );
        break;
      }
    }
  }
  return [...new Set(faults)];
}

interface Look {
  name: string;
  states: string;
  style: string[];
}

/** What a person sees of the state of a part: its grounds and edges. */
function look(element: Element): Look[] {
  const all: Look[] = [];
  let part: Element | null = element;
  for (let up = 0; part && part !== document.body && up < 4; up += 1) {
    const { backgroundColor, boxShadow, color, textDecorationLine, opacity } = getComputedStyle(part);
    const states = part
      .getAttributeNames()
      .filter((name) => /^(?:aria-|data-|disabled)/.test(name))
      .map((name) => `${name}=${part?.getAttribute(name) ?? ''}`);
    // A choice that changed looks different, and so it must.
    for (const input of [part, ...part.querySelectorAll('input')])
      if (input instanceof HTMLInputElement) states.push(`${String(input.checked)}${input.value}`);
    all.push({
      name: nameOf(part),
      states: states.join(),
      style: [backgroundColor, boxShadow, color, textDecorationLine, opacity],
    });
    part = part.parentElement;
  }
  return all;
}

/** With something open, only the controls in it count. It lies over the others. */
function smallHere(): string[] {
  const open = [...document.querySelectorAll(popups)].filter(isSeen);
  if (open.length === 0) return small();
  const free = [...document.querySelectorAll(control)].filter(
    (one) => !open.some((popup) => popup.contains(one)),
  );
  for (const one of free) one.setAttribute('data-below-it', '');
  const faults = small('[data-below-it]');
  for (const one of free) one.removeAttribute('data-below-it');
  return faults;
}

/** Touches or holds one control, and says what is wrong while it is open, and after the finger is gone. */
export async function press(
  element: HTMLElement,
  act: 'tap' | 'hold',
  deep = act === 'tap',
): Promise<string[]> {
  element.scrollIntoView({ block: 'center', inline: 'nearest' });
  await frame();
  const before = look(element);
  const rest = new Set(faultsNow());
  const release = await touch(element, act === 'hold' ? 700 : 40);
  const faults: string[] = [];
  if (act === 'hold') {
    await calm();
    faults.push(
      ...faultsNow(element)
        .filter((fault) => !rest.has(fault))
        .map((fault) => `while held, ${fault}`),
    );
  }
  await release();
  await calm();
  await wait(act === 'hold' ? 60 : 30);
  const now = faultsNow(element).filter((fault) => !rest.has(fault));
  faults.push(...now);
  const opened = [...document.querySelectorAll(popups)].some(isSeen);
  for (const fault of smallHere()) faults.push(`below 44 px: ${fault}`);
  if (opened && deep) {
    // One step deeper: what opens or takes the focus in the part that opened.
    const inner = [...document.querySelectorAll(popups)]
      .flatMap((popup) => reachable(popup))
      .filter(
        (each) =>
          each !== element &&
          !each.contains(element) &&
          each.matches(
            '[aria-haspopup], [aria-expanded], input:not([type="checkbox"], [type="radio"]), textarea, [data-nd-tip]',
          ),
      )
      .slice(0, 4);
    for (const each of inner) {
      if (!each.isConnected || !isSeen(each)) continue;
      const earlier = new Set(faultsNow());
      const name = nameOf(each);
      await (
        await touch(each)
      )();
      await calm();
      faults.push(
        ...faultsNow(each)
          .filter((fault) => !earlier.has(fault) && !rest.has(fault))
          .map((fault) => `then ${name}: ${fault}`),
      );
      for (const fault of smallHere()) faults.push(`then ${name}: below 44 px: ${fault}`);
    }
  }
  if (!opened && element.isConnected) {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    await calm();
    // Chromium shows a press for some time after a short tap.
    await wait(200);
    const after = look(element);
    for (const [at, { name, states, style }] of after.entries()) {
      const old = before[at];
      if (old?.name === name && old.states === states && old.style.join() !== style.join())
        faults.push(
          `stays after the finger: ${name} ${old.style.filter((each, i) => each !== style[i]).join(' ')} -> ${style.filter((each, i) => each !== old.style[i]).join(' ')}`,
        );
    }
  }
  return [...new Set(faults)];
}

/**
 * What is no fault, or a decision:
 * - A name that is cut in one line. A finger has no way to read it (0.1.0).
 * - The button that scrolls `DocumentTabs`, and the foot of a list, lie over what goes on below them.
 */
const known = /cut without|covered: .* by .*(?:tabs-more|scroll-more)/;

/** A link must not take the test away. */
function stay(event: Event): void {
  if (event.target instanceof Element && event.target.closest('a[href], [type="submit"]'))
    event.preventDefault();
}

/** Opens a part with long names, and says what is wrong at rest and after a finger was on its first controls. */
export async function search(
  part: ReactElement,
  act: 'tap' | 'hold',
  most = 1,
  start?: () => Promise<void>,
): Promise<string[]> {
  const faults: string[] = [];
  window.addEventListener('click', stay);
  for (let at = 0; at < most; at += 1) {
    const screen = await render(stretch(part, false));
    await start?.();
    await calm();
    if (at === 0) faults.push(...faultsNow(), ...small().map((fault) => `below 44 px: ${fault}`));
    const all = reachable();
    // What opens something says more than a plain button.
    const opens =
      act === 'hold' ? '[data-nd-area], .nd-message' : '[aria-haspopup], [aria-expanded], [data-nd-tip]';
    const next = [
      ...all.filter((each) => each.matches(opens)),
      ...all.filter((each) => !each.matches(opens)),
    ][at];
    if (next) for (const fault of await press(next, act)) faults.push(`${act} on ${nameOf(next)}: ${fault}`);
    await screen.unmount();
    if (!next) break;
  }
  window.removeEventListener('click', stay);
  return [...new Set(faults)].filter((fault) => !known.test(fault));
}
