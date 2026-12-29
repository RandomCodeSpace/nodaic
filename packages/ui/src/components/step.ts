export function clamp(value: number, min = -Infinity, max = Infinity): number {
  return Math.max(min, Math.min(max, value));
}

function decimals(value: number): number {
  const [digits = '', power = '0'] = String(value).split('e');
  return Math.max(0, (digits.split('.')[1] ?? '').length - Number(power));
}

/** The value of a step, counted from `start`. It has no rounding fault such as 0.30000000000000004. */
export function atStep(start: number, step: number, count: number): number {
  return Number((start + step * count).toFixed(Math.min(100, Math.max(decimals(start), decimals(step)))));
}
