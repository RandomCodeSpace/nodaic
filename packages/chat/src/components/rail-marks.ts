// The part of the rail that works without React. A scroll must cost nothing, so nothing here reads the layout: the
// browser says which messages went over a line of the window, and which sizes the boxes have.

/** A conversation with fewer messages of the user has no rail. */
export const least = 4;
/** The rail needs this room, in rem. Beside the text, which is 47 rem wide at most, there is then room for a finger. */
const room = { width: 56, height: 20 };
/** The distance of two marks, in pixels. If this is not enough room, one mark stands for more messages. */
const closest = 6;
const widest = 12;
/** The room above and below the marks, in pixels. */
const edge = 48;
const thick = 2;
/** The number of messages on each side of the present one that the browser watches. More cost time in each picture. */
const near = 6;

/** What a person does to leave a message. */
const moves = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

export interface RailMarks {
  /** The messages of the user in the list, in their order. */
  update: (ids: readonly string[]) => void;
  /** The list is at its end, so the last message is the present one. */
  end: (atEnd: boolean) => void;
  /** The person went to this message. It is the present one until the next move, also if it cannot stand at the top. */
  hold: (index: number) => void;
  /** The mark with the card. */
  choose: (index: number | null) => void;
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
): RailMarks {
  let elements: (Element | null)[] = [];
  /** The messages that are in the page, each with its number. */
  let known: { element: Element; index: number }[] = [];
  let places = new Map<Element, number>();
  /** The place in `known` of the last message that starts above the line. */
  let passed = -1;
  let held: number | null = null;
  let atEnd = true;
  let ready = false;
  let shown = -1;
  let chosen: number | null = null;
  let pitch = widest;
  let marks = 0;
  let start = 0;
  const box = { width: 0, height: 0 };
  let content = 0;

  const present = (): number =>
    held ?? (atEnd ? elements.length - 1 : (known[Math.max(passed, 0)]?.index ?? 0));
  /** The space before the line of a mark. Only complete pixels are sharp. */
  const before = (): number => Math.floor((pitch - thick) / 2);
  const topOf = (index: number): number =>
    Math.floor((index * marks) / Math.max(elements.length, 1)) * pitch + before();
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
    const count = elements.length;
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    const was = ready;
    ready =
      count >= least &&
      box.width >= room.width * rem &&
      box.height >= room.height * rem &&
      content >= 2 * box.height;
    slider.toggleAttribute('data-ready', ready);
    if (ready) {
      const free = box.height - 2 * edge;
      pitch = Math.min(Math.max(Math.floor(free / count), closest), widest);
      marks = Math.min(count, Math.floor(free / pitch));
      start = Math.floor((box.height - marks * pitch) / 2);
      set('--nd-own-start', start);
      set('--nd-own-size', marks * pitch);
      // One line with gaps is all marks.
      line.setAttribute('stroke-dasharray', `${String(thick)} ${String(pitch - thick)}`);
      line.setAttribute('stroke-dashoffset', String(-before()));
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
    measure();
  });
  sizes.observe(place);
  sizes.observe(list);

  const release = (event: Event): void => {
    const own = event.target instanceof Node && slider.contains(event.target);
    if (held === null || (own && event.type !== 'wheel')) return;
    held = null;
    // The mark stays until the text moves.
    view.addEventListener('scroll', draw, { once: true, passive: true });
  };
  const around = place.parentElement;
  for (const name of moves) around?.addEventListener(name, release, { capture: true, passive: true });

  return {
    update: (ids) => {
      const old = elements;
      elements = ids.map((id, index) => {
        const last = old[index];
        if (last?.id === id && last.isConnected) return last;
        const found = document.querySelector(`#${CSS.escape(id)}`);
        return list.contains(found) ? found : null;
      });
      if (elements.length === old.length && elements.every((element, index) => element === old[index]))
        return;
      const last = known[passed]?.element;
      known = elements.flatMap((element, index) => (element ? [{ element, index }] : []));
      places = new Map(known.map(({ element }, at) => [element, at]));
      // Older messages came in above. The place is correct also before the browser tells it.
      passed = (last && places.get(last)) ?? Math.min(passed, known.length - 1);
      held = null;
      shown = -1;
      measure();
      watch(near);
    },
    end: (next) => {
      atEnd = next;
      if (ready) draw();
    },
    hold: (index) => {
      held = index;
      draw();
    },
    choose: (index) => {
      chosen = index;
      drawChosen();
    },
    element: (index) => elements[index] ?? null,
    present,
    stop: () => {
      passing.disconnect();
      sizes.disconnect();
      view.removeEventListener('scroll', draw);
      for (const name of moves) around?.removeEventListener(name, release, { capture: true });
    },
  };
}
