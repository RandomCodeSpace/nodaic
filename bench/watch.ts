/* oxlint-disable typescript/unbound-method -- each native function gets its own object when it runs */
// Counts what the page of a budget makes. It must load before React and before each component.

interface Listener {
  target: EventTarget;
  type: string;
  react: boolean;
  capture: boolean;
}

/** The code that started each timer that ran. */
export const ran = new Set<string>();
export const count = { commits: 0, observers: 0 };
const listeners = new Map<EventTarget, Map<string, Map<unknown, Listener>>>();
const observed = new Set<Set<unknown>>();

const captures = (options: unknown): boolean =>
  typeof options === 'object' && options !== null
    ? 'capture' in options && Boolean(options.capture)
    : options === true;

const add = EventTarget.prototype.addEventListener;
const remove = EventTarget.prototype.removeEventListener;

EventTarget.prototype.addEventListener = function addEventListener(
  this: EventTarget | undefined,
  type,
  listener,
  options,
): void {
  // A call without a target means the window.
  const target = this ?? window;
  add.call(target, type, listener, options);
  const { once = false, signal } = typeof options === 'object' ? options : {};
  if (!listener || signal?.aborted) return;
  const capture = captures(options);
  const key = `${type} ${String(capture)}`;
  const byKey = listeners.get(target) ?? new Map<string, Map<unknown, Listener>>();
  const same = byKey.get(key) ?? new Map<unknown, Listener>();
  listeners.set(target, byKey);
  byKey.set(key, same);
  const react = 'name' in listener && /^bound dispatch(?:Discrete|Continuous)?Event/.test(listener.name);
  same.set(listener, { target, type, react, capture });
  const gone = (): void => void same.delete(listener);
  if (once) add.call(target, type, gone, { once, capture });
  if (signal) add.call(signal, 'abort', gone, { once: true });
};
EventTarget.prototype.removeEventListener = function removeEventListener(
  this: EventTarget | undefined,
  type,
  listener,
  options,
): void {
  const target = this ?? window;
  remove.call(target, type, listener, options);
  listeners
    .get(target)
    ?.get(`${type} ${String(captures(options))}`)
    ?.delete(listener);
};

/**
 * All listeners that wait now. React has all of its events on its root and on each place of a portal: they do not count. The
 * few that it must put on an element, for example `toggle`, count.
 */
export function countListeners(): number {
  let sum = 0;
  for (const [target, byKey] of listeners) {
    if (target instanceof Node && !target.isConnected) continue;
    const all = Array.from(byKey.values(), (same) => Array.from(same.values())).flat();
    const root = target === document || all.some(({ react, capture }) => react && capture);
    sum += root ? all.filter(({ react }) => !react).length : all.length;
  }
  return sum;
}

export const countObserved = (): number => [...observed].reduce((sum, { size }) => sum + size, 0);

type Watched = typeof ResizeObserver | typeof IntersectionObserver | typeof MutationObserver;

/** The same class. It also counts its objects and the elements that they watch. */
function counted<Type extends Watched>(Native: Type): Type {
  return new Proxy(Native, {
    construct(target, values, self) {
      const watched = new Set<unknown>();
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `Reflect` does not know the class
      const observer = Reflect.construct(target, values, self) as InstanceType<Watched>;
      count.observers += 1;
      observed.add(watched);
      const { observe, disconnect } = observer;
      observer.observe = (element: Node, options?: object) => {
        watched.add(element);
        Reflect.apply(observe, observer, [element, options]);
      };
      observer.disconnect = () => {
        watched.clear();
        disconnect.call(observer);
      };
      if ('unobserve' in observer) {
        const { unobserve } = observer;
        observer.unobserve = (element: Element) => {
          watched.delete(element);
          unobserve.call(observer, element);
        };
      }
      return observer;
    },
  });
}
window.ResizeObserver = counted(ResizeObserver);
window.IntersectionObserver = counted(IntersectionObserver);
window.MutationObserver = counted(MutationObserver);

const nativeTimeout = window.setTimeout;
/** The function of the clock of the page. All that it does is permitted. */
let clock: unknown;

/** The names of the functions that called, without this file. */
function caller(kind: string): string {
  const names = (new Error(kind).stack ?? '')
    .split('\n')
    .flatMap((line) => /^\s+at (?:Object\.|new )?([\w$.]+) \(/.exec(line)?.[1] ?? [])
    .filter(
      (name) =>
        !/^(?:caller|noted|setTimeout|setInterval|requestAnimationFrame|window\.|commit|flush|recursively)/i.test(
          name,
        ),
    );
  return `${kind} from ${names.slice(0, 3).join(' < ') || 'a function without a name'}`;
}

function noted(kind: string, run: unknown): (...values: unknown[]) => void {
  const from = caller(kind);
  return (...values) => {
    if (run !== clock) ran.add(from);
    if (typeof run === 'function') Reflect.apply(run, window, values);
  };
}
const nativeInterval = window.setInterval;
const nativeFrame = window.requestAnimationFrame;
const patched = {
  setTimeout: (run: unknown, time?: number, ...values: unknown[]) =>
    nativeTimeout(noted('setTimeout', run), time, ...values),
  setInterval: (run: unknown, time?: number, ...values: unknown[]) =>
    nativeInterval(noted('setInterval', run), time, ...values),
  requestAnimationFrame: (run: FrameRequestCallback) => nativeFrame(noted('requestAnimationFrame', run)),
};
Object.assign(window, patched);

const learn = (run: unknown): number => {
  clock = run;
  return 0;
};

/** Learns which function the clock gives to its timer. */
export function learnClock(start: () => () => void): void {
  Object.assign(window, { setTimeout: learn });
  start()();
  Object.assign(window, patched);
}

// React tells this object about each commit, also in production.
Object.assign(window, {
  __REACT_DEVTOOLS_GLOBAL_HOOK__: {
    supportsFiber: true,
    checkDCE: () => undefined,
    inject: () => 1,
    onCommitFiberRoot: () => void (count.commits += 1),
    onCommitFiberUnmount: () => undefined,
    onPostCommitFiberRoot: () => undefined,
  },
});
