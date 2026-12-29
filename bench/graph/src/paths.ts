// The two edge styles. The same functions feed SVG and canvas in all variants.
export type EdgeStyle = 'curve' | 'metro';
type Sink = { moveTo(x: number, y: number): void; lineTo(x: number, y: number): void; bezierCurveTo(a: number, b: number, c: number, d: number, x: number, y: number): void };

export function trace(p: Sink, style: EdgeStyle, x1: number, y1: number, x2: number, y2: number) {
  p.moveTo(x1, y1);
  const mx = (x1 + x2) / 2;
  if (style === 'curve') {
    p.bezierCurveTo(mx, y1, mx, y2, x2, y2);
    return;
  }
  const dy = y2 - y1;
  const sign = Math.sign(dy);
  const half = Math.max(8, (x2 - x1) / 2 - 12);
  if (Math.abs(dy) <= half * 2) {
    // One bend of 45 degrees.
    p.lineTo(mx - Math.abs(dy) / 2, y1);
    p.lineTo(mx + Math.abs(dy) / 2, y2);
  } else {
    // Two bends of 45 degrees with a vertical part between them.
    p.lineTo(mx - half, y1);
    p.lineTo(mx, y1 + sign * half);
    p.lineTo(mx, y2 - sign * half);
    p.lineTo(mx + half, y2);
  }
  p.lineTo(x2, y2);
}

export function pathData(style: EdgeStyle, x1: number, y1: number, x2: number, y2: number) {
  let d = '';
  trace(
    {
      moveTo: (x, y) => void (d += `M${x} ${y}`),
      lineTo: (x, y) => void (d += `L${x} ${y}`),
      bezierCurveTo: (a, b, c, e, x, y) => void (d += `C${a} ${b} ${c} ${e} ${x} ${y}`),
    },
    style, x1, y1, x2, y2,
  );
  return d;
}
