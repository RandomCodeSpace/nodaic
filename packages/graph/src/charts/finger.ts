// What a finger sees of the values of a chart. ECharts knows only a mouse: it hides its box when the finger goes up, and it
// does not hear that the page took the movement for a scroll. So it does not see a finger at all, and this file tells it
// what to show.
import type { EChartsType } from 'echarts/core';

/** A finger that moves less than this is still, in pixels. */
export const stillFinger = 10;
/** A scroll starts earlier than this, in milliseconds. */
const hold = 300;

type Name = 'mousemove' | 'mousedown' | 'mouseup' | 'click' | 'mouseout';

/** What this file uses of the drawing program below ECharts. */
interface Hands {
  proxy: { trigger: (name: string, event?: unknown) => unknown };
  dispatch: (name: Name, event: Event) => void;
}

interface Touch {
  id: number;
  x: number;
  y: number;
  /** `wait`: it can still be a scroll. `read`: the values follow it. `other`: it moves the page or the chart. */
  does: 'wait' | 'read' | 'other';
}

export class Finger {
  private readonly host: HTMLElement;
  /** The user made the chart larger, so a movement moves it. */
  private readonly moves: () => boolean;
  private hands: Hands | null = null;
  private isFinger = false;
  private touch: Touch | null = null;
  private timer = 0;
  /** The place in the drawing with the values */
  private place: readonly [x: number, y: number] | null = null;
  /** For what takes the values away */
  private stop = new AbortController();

  constructor(host: HTMLElement, moves: () => boolean, signal: AbortSignal) {
    this.host = host;
    this.moves = moves;
    // This must be earlier than ECharts, which listens in the drawing.
    const early = { capture: true, signal };
    for (const name of ['pointerover', 'pointerdown', 'pointermove'] as const)
      host.addEventListener(name, this.look, early);
    host.addEventListener('pointerdown', this.down, { signal });
    host.addEventListener('pointermove', this.move, { signal });
    host.addEventListener('pointerup', this.up, { signal });
    host.addEventListener('pointercancel', this.cancel, { signal });
    signal.addEventListener('abort', () => this.forget());
  }

  /** ECharts hears nothing of a finger from now on. */
  guard(chart: EChartsType): void {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- its types do not have the proxy
    const hands = chart.getZr().handler as unknown as Hands;
    const { proxy } = hands;
    const trigger = proxy.trigger.bind(proxy);
    proxy.trigger = (name, event) => (this.isFinger ? proxy : trigger(name, event));
    this.hands = hands;
  }

  /** After a new drawing, the values are there again. */
  again(): void {
    if (this.place) this.tell('mousemove', this.place);
  }

  hide(): void {
    if (!this.place) return;
    this.forget();
    // As a mouse that leaves the chart
    this.tell('mousemove', [-1, -1]);
    this.tell('mouseout', [-1, -1]);
  }

  private forget(): void {
    clearTimeout(this.timer);
    this.stop.abort();
    this.place = null;
  }

  private tell(name: Name, [zrX, zrY]: readonly [number, number]): void {
    this.hands?.dispatch(name, Object.assign(new MouseEvent(name), { zrX, zrY }));
  }

  private show(x: number, y: number): void {
    const { left, top } = this.host.getBoundingClientRect();
    if (!this.place) this.watch(left, top);
    this.place = [x - left, y - top];
    this.tell('mousemove', this.place);
  }

  /** The values stay until the user does something else. */
  private watch(left: number, top: number): void {
    this.stop = new AbortController();
    const options = { capture: true, passive: true, signal: this.stop.signal };
    const { ownerDocument: page } = this.host;
    page.addEventListener(
      'pointerdown',
      (event) => {
        if (!event.composedPath().includes(this.host)) this.hide();
      },
      options,
    );
    page.addEventListener(
      'keydown',
      ({ key }) => {
        if (key === 'Escape') this.hide();
      },
      options,
    );
    page.addEventListener(
      'scroll',
      () => {
        // A list at a different place of the page can scroll too.
        const now = this.host.getBoundingClientRect();
        if (Math.abs(now.left - left) > 1 || Math.abs(now.top - top) > 1) this.hide();
      },
      options,
    );
  }

  private readonly look = ({ pointerType }: PointerEvent): void => {
    this.isFinger = pointerType === 'touch';
    // The mouse shows its own values now.
    if (!this.isFinger && this.place) this.forget();
  };

  private readonly down = ({
    clientX: x,
    clientY: y,
    isPrimary,
    pointerId: id,
    pointerType,
  }: PointerEvent): void => {
    if (pointerType !== 'touch' || !isPrimary) return;
    this.touch = { id, x, y, does: 'wait' };
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      if (this.touch?.does !== 'wait') return;
      this.touch.does = 'read';
      this.show(x, y);
    }, hold);
  };

  private readonly move = ({ clientX, clientY, pointerId }: PointerEvent): void => {
    const { touch } = this;
    if (touch?.id !== pointerId || touch.does === 'other') return;
    const [dx, dy] = [Math.abs(clientX - touch.x), Math.abs(clientY - touch.y)];
    if (Math.hypot(dx, dy) >= stillFinger) {
      if (this.moves()) {
        touch.does = 'other';
        this.hide();
      } else if (touch.does === 'wait') touch.does = dx > dy ? 'read' : 'other';
      clearTimeout(this.timer);
    }
    if (touch.does === 'read') this.show(clientX, clientY);
  };

  private readonly up = ({ clientX, clientY, pointerId }: PointerEvent): void => {
    const { touch } = this;
    if (touch?.id !== pointerId) return;
    this.touch = null;
    clearTimeout(this.timer);
    if (touch.does !== 'wait') return;
    this.show(clientX, clientY);
    // Some kinds do something at a press, for example a treemap.
    for (const name of ['mousedown', 'mouseup', 'click'] as const)
      if (this.place) this.tell(name, this.place);
  };

  /** The page scrolls. */
  private readonly cancel = ({ pointerId }: PointerEvent): void => {
    if (this.touch?.id !== pointerId) return;
    this.touch = null;
    clearTimeout(this.timer);
    this.hide();
  };
}
