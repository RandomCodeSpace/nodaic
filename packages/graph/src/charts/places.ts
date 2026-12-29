// The places of the nodes of a network. The layout of ECharts starts at random places, so the same chart would look
// different after each change of the look. This one always gives the same result, and it fits into its box.
export type Point = readonly [x: number, y: number];

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Connected nodes pull each other, and all nodes push each other away (Fruchterman and Reingold). */
export function spread(count: number, links: readonly Point[], aspect: number): Point[] {
  // A spiral has no two nodes at the same place.
  const places = Array.from({ length: count }, (_, at): [number, number] => {
    const [angle, far] = [at * 2.399963, Math.sqrt(at + 0.5)];
    return [Math.cos(angle) * far * aspect, Math.sin(angle) * far];
  });
  // The time grows with the square of the number, so a large network gets fewer steps.
  const steps = Math.min(300, Math.ceil(3e7 / Math.max(1, count * count)));
  const ideal = 2;
  for (let step = 0; step < steps; step++) {
    const force = places.map((): [number, number] => [0, 0]);
    const push = (a: number, b: number, strength: (far: number) => number): void => {
      const [one, two, first, second] = [places[a], places[b], force[a], force[b]];
      if (!one || !two || !first || !second) return;
      const [dx, dy] = [one[0] - two[0], one[1] - two[1]];
      const far = Math.max(0.01, Math.hypot(dx, dy));
      const by = strength(far) / far;
      first[0] += dx * by;
      first[1] += dy * by;
      second[0] -= dx * by;
      second[1] -= dy * by;
    };
    for (let a = 0; a < count; a++) for (let b = a + 1; b < count; b++) push(a, b, (far) => ideal ** 2 / far);
    for (const [a, b] of links) push(a, b, (far) => -(far ** 2) / ideal);
    // Each step moves less, so the network comes to rest.
    const most = 2 * (1 - step / steps) + 0.02;
    for (const [at, place] of places.entries()) {
      const [fx = 0, fy = 0] = force[at] ?? [];
      const [x, y] = [fx - (place[0] / aspect) * 0.4, fy - place[1] * 0.4 * aspect];
      const by = Math.min(most, Math.hypot(x, y)) / Math.max(0.01, Math.hypot(x, y));
      place[0] += x * by;
      place[1] += y * by;
    }
  }
  return places;
}

export function ring(count: number): Point[] {
  return Array.from({ length: count }, (_, at) => {
    const angle = (at / Math.max(1, count)) * 2 * Math.PI - Math.PI / 2;
    return [Math.cos(angle), Math.sin(angle)];
  });
}

const extent = (all: readonly number[]): Point => [
  all.reduce((a, b) => Math.min(a, b), Infinity),
  all.reduce((a, b) => Math.max(a, b), -Infinity),
];

/** Puts the places into the box, with one scale for both directions. */
export function fitInto(places: readonly Point[], box: Box): { places: Point[]; used: Box } {
  const [xs, ys] = [places.map(([x]) => x), places.map(([, y]) => y)];
  const [[left, right], [top, bottom]] = [extent(xs), extent(ys)];
  const [width, height] = [Math.max(right - left, 1e-6), Math.max(bottom - top, 1e-6)];
  // A few nodes do not go to the edges of a large box.
  const scale = Math.min(box.width / width, box.height / height);
  const used = {
    width: Math.max(1, width * scale),
    height: Math.max(1, height * scale),
    left: box.left + (box.width - width * scale) / 2,
    top: box.top + (box.height - height * scale) / 2,
  };
  return { places: places.map(([x, y]) => [(x - left) * scale, (y - top) * scale]), used };
}
