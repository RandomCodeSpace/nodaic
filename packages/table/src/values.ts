import type { CellValue } from './types.ts';

/** What the texts of a column are. A `unit` is a number with a unit, for example "12 KB" or "1m 30s". */
export type ColumnKind = 'number' | 'unit' | 'percent' | 'date' | 'state' | 'path' | 'text';

export type RowState = 'passed' | 'failed' | 'warning' | 'skipped';

/** A number for a column of numbers, and else a text. It is undefined for an empty cell. */
export type SortValue = number | string | undefined;

export interface ColumnReader {
  readonly kind: ColumnKind;
  readonly read: (value: CellValue) => SortValue;
  /** The unit that most cells have. A number without a unit in a filter means this one. */
  readonly unit: string;
  readonly bound: (typed: string) => number | undefined;
}

const states: Readonly<Record<string, RowState>> = {
  passed: 'passed',
  pass: 'passed',
  ok: 'passed',
  success: 'passed',
  succeeded: 'passed',
  '✓': 'passed',
  '✅': 'passed',
  failed: 'failed',
  fail: 'failed',
  failure: 'failed',
  error: 'failed',
  '✗': 'failed',
  '❌': 'failed',
  warning: 'warning',
  warn: 'warning',
  '⚠': 'warning',
  skipped: 'skipped',
  skip: 'skipped',
};

/** Reads "Passed", "✅ passed" and "✅". */
export function stateOf(text: string): RowState | undefined {
  const plain = text.replaceAll('\uFE0F', '').trim().toLowerCase();
  const word = /^\p{S}\s*(\p{L}+)$/u.exec(plain)?.[1] ?? plain;
  return Object.hasOwn(states, word) ? states[word] : undefined;
}

const levels: Readonly<Record<string, 'failed' | 'warning' | 'skipped'>> = {
  critical: 'failed',
  high: 'failed',
  medium: 'warning',
  low: 'skipped',
  p0: 'failed',
  p1: 'failed',
  p2: 'warning',
  p3: 'skipped',
};

/** How bad something is, for example "High" or "P1", as the state that has the same color. */
export function levelOf(text: string): RowState | undefined {
  const word = text.trim().toLowerCase();
  return Object.hasOwn(levels, word) ? levels[word] : undefined;
}

/** Makes "Café" and "cafe" equal. */
export function fold(text: string): string {
  const lower = text.toLowerCase();
  // Most values have only simple letters, and then the slow part is not necessary.
  // oxlint-disable-next-line no-control-regex -- the range is ASCII
  return /^[\u0000-\u007F]*$/.test(lower) ? lower : lower.normalize('NFD').replaceAll(/\p{M}/gu, '');
}

export function isEmpty(value: CellValue): value is null | undefined | '' {
  return (
    value === null ||
    value === undefined ||
    (typeof value === 'string' && /^\s*(?:[-–—]|n\/a)?\s*$/i.test(value))
  );
}

type Units = Readonly<Record<string, number>>;

/** Short forms of large numbers. A number without one is the number itself. */
const counts: Units = { '': 1, k: 1e3, M: 1e6, m: 1e6, b: 1e9, bn: 1e9, t: 1e12 };

/** Units that can be in one column. The first group that has all units of a column gives the factors. */
const groups: readonly Units[] = [
  counts,
  {
    b: 1,
    byte: 1,
    kb: 1e3,
    mb: 1e6,
    gb: 1e9,
    tb: 1e12,
    pb: 1e15,
    kib: 2 ** 10,
    mib: 2 ** 20,
    gib: 2 ** 30,
    tib: 2 ** 40,
  },
  {
    ns: 1e-9,
    µs: 1e-6,
    μs: 1e-6,
    us: 1e-6,
    ms: 1e-3,
    s: 1,
    sec: 1,
    second: 1,
    m: 60,
    min: 60,
    minute: 60,
    h: 3600,
    hr: 3600,
    hrs: 3600,
    hour: 3600,
    d: 86_400,
    day: 86_400,
    week: 604_800,
  },
  { mm: 1e-3, cm: 1e-2, m: 1, km: 1e3 },
  { mg: 1e-3, g: 1, kg: 1e3, t: 1e6 },
  { hz: 1, khz: 1e3, mhz: 1e6, ghz: 1e9 },
];

interface Piece {
  amount: number;
  /** In small letters, without an "s" for more than one. Only "M" for a million stays large. */
  unit: string;
}

interface Measure {
  sign: number;
  pieces: Piece[];
  /** The sign before or after the number */
  currency: string;
  /** What comes after "/" in the unit, for example "s" in "MB/s" */
  per: string;
  /** The unit as it is in the text */
  shown: string;
}

/** The signs that a language uses in a number. */
function separators(locale: string): [decimal: string, group: string] {
  const parts = new Intl.NumberFormat(locale).formatToParts(12_345.6);
  const find = (type: string, normal: string): string =>
    parts.find((part) => part.type === type)?.value ?? normal;
  return [find('decimal', '.'), find('group', ',')];
}

function measures(locale: string): (text: string) => Measure | undefined {
  const [decimal, group] = separators(locale).map((sign) => `[${sign}]`);
  const start = /^[~≈<>≤≥]?\s?([-−+]?)\s?([$€£¥₹]?)\s?/u;
  const piece = new RegExp(
    `((?:\\d{1,3}(?:(?:${String(group)}|[\\s'’])\\d{3})+(?!\\d)|\\d+)(?:${String(decimal)}\\d+)?(?:e[+-]?\\d+)?)\\s?([%€$£¥₹\\p{L}µμ][\\p{L}/]*)?\\s?`,
    'uy',
  );
  const point = new RegExp(String(decimal), 'u');
  return (text) => {
    // A long text is no number, and a program wrote it. So it costs nothing.
    if (text.length > 40) return undefined;
    const [head = '', minus = '', sign = ''] = start.exec(text) ?? [];
    let currency = sign;
    const pieces: Piece[] = [];
    let shown = '';
    let per = '';
    piece.lastIndex = head.length;
    while (piece.lastIndex < text.length) {
      const [, digits, unit = ''] = piece.exec(text) ?? [];
      if (digits === undefined) return undefined;
      const [name = '', rate = ''] = unit === 'M' ? [unit] : unit.toLowerCase().split('/');
      const isCurrency = /^[€$£¥₹]$/.test(name);
      if (isCurrency && currency !== '') return undefined;
      if (isCurrency) currency = name;
      pieces.push({
        amount: Number(
          digits
            .replace(point, '_')
            .replaceAll(/[^\d_e+-]/g, '')
            .replace('_', '.'),
        ),
        unit: isCurrency ? '' : name.length > 3 ? name.replace(/s$/, '') : name,
      });
      if (!isCurrency) shown ||= unit;
      per = rate;
    }
    // More numbers are one value only if each one has its unit, as in "1m 30s".
    if (pieces.length === 0 || (pieces.length > 1 && pieces.some(({ unit }) => unit === '')))
      return undefined;
    return { sign: /[-−]/.test(minus) ? -1 : 1, pieces, currency, per, shown };
  };
}

const isBare = ({ shown }: Measure): boolean => shown === '';

/**
 * The factors for the units of a column, or undefined if they do not fit together. One unit alone needs no factor, and a
 * cell without it counts as the others. But "k" and "M" change a number: "900" is less than "15k".
 */
function factorsOf(units: readonly string[], some: boolean, money: boolean): Units | undefined {
  const [first = ''] = units;
  if (money) return units.every((unit) => Object.hasOwn(counts, unit)) ? counts : undefined;
  if (units.length === 1 && !(some && ['k', 'M', 'bn'].includes(first))) return { [first]: 1 };
  return groups.find((group) => units.every((unit) => Object.hasOwn(group, unit)));
}

/**
 * Reads a column in which all cells are numbers with units that fit together. Some cells can have no unit or no currency:
 * then they have the one of the others. With `loose`, other texts are empty.
 */
function readMeasures(texts: readonly string[], locale: string, loose: boolean): ColumnReader | undefined {
  const parse = measures(locale);
  const found = new Map<string, Measure>();
  const shown = new Map<string, number>();
  for (const text of texts) {
    const measure = found.get(text) ?? parse(text);
    if (!measure && !loose) return undefined;
    if (!measure) continue;
    found.set(text, measure);
    if (!isBare(measure)) shown.set(measure.shown, (shown.get(measure.shown) ?? 0) + 1);
  }
  const all = [...found.values()];
  if (all.length === 0) return undefined;
  const currencies = new Set(all.map(({ currency }) => currency).filter(Boolean));
  const rates = new Set(all.filter((measure) => !isBare(measure)).map(({ per }) => per));
  if (currencies.size > 1 || rates.size > 1) return undefined;
  const units = [...new Set(all.flatMap(({ pieces }) => pieces.map(({ unit }) => unit)))].filter(Boolean);
  // "0" is the same in each unit.
  const some = all.some((measure) => isBare(measure) && measure.pieces.some(({ amount }) => amount !== 0));
  const factors = factorsOf(units, some, currencies.size > 0);
  if (!factors) return undefined;
  const [usual = ''] = [...shown].toSorted((a, b) => b[1] - a[1]).map(([name]) => name);
  // A number without a unit means the unit of most cells.
  const bare = factors[''] ?? factors[parse(`1 ${usual}`)?.pieces[0]?.unit ?? ''] ?? 1;
  const valueOf = ({ sign, pieces }: Measure): number =>
    sign *
    pieces.reduce((sum, { amount, unit }) => sum + amount * (unit === '' ? bare : (factors[unit] ?? 1)), 0);
  const values = new Map([...found].map(([text, measure]) => [text, valueOf(measure)]));
  const [currency = ''] = currencies;
  const unit = factors === counts ? currency : usual;
  return {
    kind: units.includes('%') ? 'percent' : units.length === 0 && currency === '' ? 'number' : 'unit',
    unit,
    read: (value) => (typeof value === 'string' ? values.get(value.trim()) : Number(value) * bare),
    bound: (typed) => {
      const measure = parse(typed.trim());
      return measure && valueOf(measure);
    },
  };
}

const isDate = (text: string): boolean => /^\d{4}-\d\d-\d\d(?:[T ]\d\d:\d\d.*)?$/.test(text);
const isPath = (text: string): boolean =>
  /^[^\s/\\]*(?:[/\\][^\s/\\]+)+[/\\]?$/.test(text) && /\p{L}/u.test(text);

/** Finds the kind of a column from all its cells, and gives a function that reads one cell for the sort. */
export function readColumn(values: readonly CellValue[], locale: string, wanted?: ColumnKind): ColumnReader {
  const present = values.filter((value) => !isEmpty(value));
  const plain: Omit<ColumnReader, 'kind'> = {
    unit: '',
    read: (value) => (isEmpty(value) ? undefined : String(value).trim()),
    bound: () => undefined,
  };
  const numeric = wanted === 'number' || wanted === 'unit' || wanted === 'percent';
  if (wanted && !numeric) return { ...plain, kind: wanted };
  const texts = present.filter((value) => typeof value === 'string').map((text) => text.trim());
  if (present.length === 0) return { ...plain, kind: wanted ?? 'text' };
  const numbers: ColumnReader | undefined =
    texts.length === 0
      ? {
          kind: 'number',
          unit: '',
          read: Number,
          bound: (typed) => (typed.trim() === '' ? undefined : finite(Number(typed))),
        }
      : // A program often writes numbers in English, also in a text of a different language.
        (readMeasures(texts, locale, false) ??
        readMeasures(texts, 'en', false) ??
        (numeric ? readMeasures(texts, locale, true) : undefined));
  if (numbers) {
    const { read } = numbers;
    return {
      ...numbers,
      kind: wanted ?? numbers.kind,
      read: (value) => (isEmpty(value) ? undefined : read(value)),
    };
  }
  if (texts.length < present.length) return { ...plain, kind: 'text' };
  if (texts.every(isDate)) return { ...plain, kind: 'date' };
  if (texts.every((text) => stateOf(text) !== undefined)) return { ...plain, kind: 'state' };
  return { ...plain, kind: texts.every(isPath) ? 'path' : 'text' };
}

function finite(value: number): number | undefined {
  return Number.isFinite(value) ? value : undefined;
}

export function isNumeric(kind: ColumnKind): boolean {
  return kind === 'number' || kind === 'unit' || kind === 'percent';
}

/** Compares two values of one column: numbers as numbers, and texts as people do, so "item 9" is before "item 10". */
export function comparer(locale: string): (a: string | number, b: string | number) => number {
  const { compare } = new Intl.Collator(locale, { numeric: true });
  return (a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : compare(String(a), String(b)));
}

/** The smallest and the largest value of a column with bars. Zero is always in it, so all bars start at one place. */
export interface Extent {
  readonly from: number;
  readonly to: number;
}

export function extentOf(values: readonly CellValue[]): Extent {
  let from = 0;
  let to = 0;
  for (const value of values)
    if (typeof value === 'number' && Number.isFinite(value)) {
      from = Math.min(from, value);
      to = Math.max(to, value);
    }
  return { from, to };
}
