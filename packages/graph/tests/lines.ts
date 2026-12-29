// Reads a line back from its `d` attribute, as points that are close to each other.
export type Point = readonly [number, number];

export function pointsOf(d: string): Point[] {
  const points: Point[] = [];
  let [x, y]: Point = [0, 0];
  for (const [, command = '', rest = ''] of d.matchAll(/([MLC])([^MLCZ]*)/g)) {
    const values = rest.trim().split(/\s+/).map(Number);
    const steps = 40;
    const [a = 0, b = 0, c = 0, e = 0, f = 0, g = 0] = values;
    for (let step = command === 'M' ? steps : 1; step <= steps; step++) {
      const t = step / steps;
      const s = 1 - t;
      points.push(
        command !== 'C'
          ? [x + (a - x) * t, y + (b - y) * t]
          : [
              s ** 3 * x + 3 * s * s * t * a + 3 * s * t * t * c + t ** 3 * f,
              s ** 3 * y + 3 * s * s * t * b + 3 * s * t * t * e + t ** 3 * g,
            ],
      );
    }
    [x, y] = command === 'C' ? [f, g] : [a, b];
  }
  return points;
}

export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The part of a line that lies more than 2 pixels inside of a card. */
export function inside(line: readonly Point[], { x, y, width, height }: Area): Point[] {
  return line.filter(([a, b]) => a > x + 2 && a < x + width - 2 && b > y + 2 && b < y + height - 2);
}

/** The middle of each label in the HTML of a picture, for one form. */
export function labelsOf(html: string, form: string): Point[] {
  const labels = new RegExp(
    `<g class="nd-graph-${form}"[^>]*>(?:<rect[^>]*></rect>)?<text class="nd-graph-label" y="([-\\d.]+)">(.*?)</text>`,
    'g',
  );
  return [...html.matchAll(labels)].map(([, y, lines = '']) => {
    const [, x] = /x="([-\d.]+)"/.exec(lines) ?? [];
    return [Number(x), Number(y) + 4 + (lines.split('<tspan').length - 1) * 7.5];
  });
}
