// The part of the rail that works without React. A scroll must cost nothing, so nothing here reads the layout: the
// browser says which messages went over a line of the window, and which sizes the boxes have.

import { moves } from './go-to.ts';

/** A conversation with fewer messages of the user has no rail. */
export const least = 4;
/**
 * The rail needs this room, in rem. Beside the text, which is 47 rem wide at most, there is then room for a finger. In a
 * `Conversation`, the text makes room for a pointer from `narrow` on.
 */
const room = { width: 56, narrow: 36, height: 20 };
/** The distance of two marks, in pixels. If this is not enough room, one mark stands for more messages. */
const closest = 6;
const widest = 12;
/** The room above and below the marks, in pixels. */
const edge = 48;
const thick = 2;
/** The number of messages on each side of the present one that the browser watches. More cost time in each picture. */
const near = 6;

interface Own {
  id: string;
}

export interface RailMarks {
  /**
   * All messages of the user in their order, also those that are not in the page. `given` is the present one if it is not
   * in the page.
   */
  update: (messages: readonly Own[], given: string | undefined) => void;
  /** The list is at its end, so the last message in it is the present one. */
  end: (atEnd: boolean) => void;
  /** The person went to this message. It is the present one until the next move, also if it cannot stand at the top. */
  hold: (index: number) => void;
  /** The application loads this message. It is the present one until `settle`, also if the person moves. */
  wait: (index: number) => void;
  /** With `false`, the mark goes back to the place before `wait`. */
  settle: (found: boolean) => void;
  /** The mark with the card. */
  choose: (index: number | null) => void;
  /** Null if the message is not in the page. */
  element: (index: number) => Element | null;
  present: () => number;
  stop: () => void;
}

export function railMarks(
  place: HTMLElement,
  slider: HTMLElement,
  line: SVGLineElement,
  view: HTMLElement,
  list: HTMLElement,
  onPresent: () => void,
  /** The text of a `Conversation` makes room for the marks. */
  madeRoom: boolean,
  /** The messages in the page, if their id is not the one of their element. All of them are children of the list. */
  inPage?: () => ReadonlyMap<string, Element>,
): RailMarks {
  let messages: readonly Own[] = [];
  let numbers = new Map<string, number>();
  /** The messages that are in the page, each with its number. */
  let known: { element: Element; index: number }[] = [];
  let places = new Map<Element, number>();
  /** The place in `known` of the last message that starts above the line. */
  let passed = -1;
  /** The browser told it one time. */
  let told = false;
  let given: string | undefined;
  let held: string | undefined;
  /** What `held` was before the application began to load. */
  let before: string | undefined;
  let waits = false;
  let atEnd = true;
  let ready = false;
  let shown = -1;
  let chosen: number | null = null;
  let pitch = widest;
  let marks = 0;
  let start = 0;
  const box = { width: 0, height: 0 };
  let content = 0;
  /** The size of a letter of the page. It is 0 until the browser says the sizes, which is before the first picture. */
  let rem = 0;

  const numberOf = (id: string | undefined): number | undefined =>
    id === undefined ? undefined : numbers.get(id);
  const present = (): number => {
    const first = known[0]?.index;
    const seen = atEnd
      ? known.at(-1)?.index
      : told
        ? // The first message in the page is below the line. So the one before it is the present one.
          (known[passed]?.index ?? numberOf(given) ?? (first && first - 1))
        : (numberOf(given) ?? first);
    return numberOf(held) ?? seen ?? numberOf(given) ?? (atEnd ? messages.length - 1 : 0);
  };
  /** The space before the line of a mark. Only complete pixels are sharp. */
  const space = (): number => Math.floor((pitch - thick) / 2);
  const topOf = (index: number): number =>
    Math.floor((index * marks) / Math.max(messages.length, 1)) * pitch + space();
  const set = (name: string, value: number): void => place.style.setProperty(name, `${String(value)}px`);

  const draw = (): void => {
    const next = present();
    if (next === shown) return;
    shown = next;
    set('--nd-own-at', topOf(next));
    onPresent();
  };

  /** The watched messages, and the one in their middle. */
  let reach = near;
  let middle = 0;

  // Each message that starts above a line in the upper part of the window touches this box. So the browser tells it one
  // time, when the message goes over the line.
  const passing = new IntersectionObserver(
    (entries) => {
      let above = -1;
      let below = known.length;
      for (const { target, isIntersecting } of entries) {
        const at = places.get(target);
        if (at === undefined) continue;
        if (isIntersecting) above = Math.max(above, at);
        else below = Math.min(below, at);
      }
      passed = Math.max(Math.min(passed, below - 1), above);
      told = true;
      const away = Math.abs(passed - middle);
      // After a long way, the present message is not one of the watched ones. Each time, the browser looks at more.
      if (away >= reach && passed >= 0 && passed < known.length - 1) watch(reach * 4);
      else {
        draw();
        if (reach > near || away > near / 2) watch(near);
      }
    },
    { root: view, rootMargin: '1000000px 0px -66% 0px' },
  );
  const watch = (next: number): void => {
    passing.disconnect();
    reach = next;
    middle = Math.max(passed, 0);
    if (!ready) return;
    for (const { element } of known.slice(Math.max(middle - reach, 0), middle + reach + 1))
      passing.observe(element);
  };

  const drawChosen = (): void => {
    slider.toggleAttribute('data-chosen', chosen !== null);
    if (chosen === null) return;
    const top = topOf(chosen);
    set('--nd-own-on', top);
    set('--nd-own-card', start + top);
  };

  const measure = (): void => {
    if (rem === 0) return;
    const count = messages.length;
    const was = ready;
    const width = madeRoom && matchMedia('(pointer: fine)').matches ? room.narrow : room.width;
    ready =
      count >= least &&
      box.width >= width * rem &&
      box.height >= room.height * rem &&
      // Messages that are not in the page make it long, too.
      (content >= 2 * box.height || known.length < count);
    slider.toggleAttribute('data-ready', ready);
    place.toggleAttribute('data-nd-wide', box.width >= room.width * rem);
    if (ready) {
      const free = box.height - 2 * edge;
      pitch = Math.min(Math.max(Math.floor(free / count), closest), widest);
      marks = Math.min(count, Math.floor(free / pitch));
      start = Math.floor((box.height - marks * pitch) / 2);
      set('--nd-own-start', start);
      set('--nd-own-size', marks * pitch);
      // One line with gaps is all marks.
      line.setAttribute('stroke-dasharray', `${String(thick)} ${String(pitch - thick)}`);
      line.setAttribute('stroke-dashoffset', String(-space()));
      shown = -1;
      draw();
      drawChosen();
    }
    if (ready !== was) watch(near);
  };

  const sizes = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
      if (target === list) content = contentRect.height;
      else [box.width, box.height] = [contentRect.width, contentRect.height];
    }
    // Here the styles are ready. Before, this read would be a pass through the styles of the complete page.
    rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    measure();
  });
  sizes.observe(place);
  sizes.observe(list);

  const release = (event: Event): void => {
    const own = event.target instanceof Node && slider.contains(event.target);
    if (held === undefined || waits || (own && event.type !== 'wheel')) return;
    held = undefined;
    // The mark stays until the text moves.
    view.addEventListener('scroll', draw, { once: true, passive: true });
  };
  // In a `Conversation`, the button to the end is beside the box.
  const parent = place.parentElement;
  const around = parent?.contains(view) ? parent : view;
  for (const name of moves) around.addEventListener(name, release, { capture: true, passive: true });

  /** Finds the messages in the page. */
  const find = (): void => {
    const root = list.getRootNode();
    const page = root instanceof ShadowRoot ? root : document;
    const last = known[passed]?.element;
    const byId = inPage?.();
    known = [];
    for (const [index, { id }] of messages.entries()) {
      // It is much faster than a selector for thousands of messages.
      const element = byId ? byId.get(id) : page.getElementById(id);
      if (element && list.contains(element)) known.push({ element, index });
    }
    places = new Map(known.map(({ element }, at) => [element, at]));
    // Older messages came in above. The place is correct also before the browser tells it.
    passed = (last && places.get(last)) ?? Math.min(passed, known.length - 1);
    shown = -1;
    measure();
    watch(near);
  };

  const isOwn = (node: Node): boolean =>
    node instanceof Element &&
    (numbers.has(node.id) || [...node.querySelectorAll('[id]')].some(({ id }) => numbers.has(id)));
  // The application can load a page of messages without a new rail.
  const changes = new MutationObserver((records) => {
    if (
      records.some(({ addedNodes }) => addedNodes.length > 0 && (inPage || [...addedNodes].some(isOwn))) ||
      known.some(({ element }) => !element.isConnected)
    )
      find();
  });
  changes.observe(list, { childList: true, subtree: !inPage });

  return {
    update: (next, nextGiven) => {
      const same =
        next === messages ||
        (next.length === messages.length && next.every(({ id }, index) => id === messages[index]?.id));
      const newest = messages.at(-1)?.id;
      messages = next;
      if (!same) {
        numbers = new Map(next.map(({ id }, index) => [id, index]));
        // The person sent a message.
        if (!waits && newest !== next.at(-1)?.id) held = undefined;
        find();
      }
      if (given === nextGiven) return;
      given = nextGiven;
      if (ready) draw();
    },
    end: (next) => {
      atEnd = next;
      if (ready) draw();
    },
    hold: (index) => {
      waits = false;
      held = messages[index]?.id;
      draw();
    },
    wait: (index) => {
      // A second one can come before the first one ends.
      if (!waits) before = held;
      waits = true;
      held = messages[index]?.id;
      draw();
    },
    settle: (found) => {
      waits = false;
      if (!found) held = before;
      draw();
    },
    choose: (index) => {
      chosen = index;
      drawChosen();
    },
    element: (index) => known.find((each) => each.index === index)?.element ?? null,
    present,
    stop: () => {
      passing.disconnect();
      sizes.disconnect();
      changes.disconnect();
      view.removeEventListener('scroll', draw);
      for (const name of moves) around.removeEventListener(name, release, { capture: true });
    },
  };
}
