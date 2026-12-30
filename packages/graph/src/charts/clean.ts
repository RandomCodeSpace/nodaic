// Takes only the data and the arrangement from a foreign option. What is design stays out, and so does each thing that is
// not data: functions, HTML, pictures and links. A color becomes a color of the look.
import { isPart, items, numberOf, parts, textOf, type Part } from './json.ts';
import { isClear } from './read.ts';

/** Gives a foreign color its new color. */
export type Recolor = (color: string) => string;

/** Deeper than each real option. It also stops an object that has itself in it. */
const deepest = 40;

/** A value of the data: text, a number, true, false or a list. A number that no chart can draw is a gap. */
export function plain(value: unknown, depth = 0): unknown {
  if (depth > deepest) throw new Error('The option has too many levels.');
  if (typeof value === 'number') return numberOf(value);
  if (typeof value === 'string' || typeof value === 'boolean' || value === null) return value;
  if (Array.isArray(value)) return value.map((entry) => plain(entry, depth + 1) ?? null);
  if (!isPart(value)) return undefined;
  return record(Object.entries(value).map(([key, entry]) => [key, plain(entry, depth + 1)]));
}

function record(entries: readonly (readonly [string, unknown])[]): Part {
  return Object.fromEntries(entries.filter(([key, value]) => value !== undefined && key !== '__proto__'));
}

/** Takes these fields as data. */
export function pick(from: Part, names: string): Part {
  return record(
    names.split(' ').map((name) => [name, Object.hasOwn(from, name) ? plain(from[name]) : undefined]),
  );
}

/** A template such as `{b}: {c}`. A text with a function or with HTML in it is a mistake of the one who wrote it. */
export function template(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 2000 || /=>|\bfunction\b|\breturn\b/.test(value))
    return undefined;
  // An option in JSON often has a line end as the two characters `\` and `n`. ECharts makes a new line of them too.
  let text = value.replaceAll(/<br\s*\/?>|\\n/gi, '\n');
  let before: string;
  // Without a tag, two halves around it can make a new one.
  do {
    before = text;
    text = text.replaceAll(/<\/?[a-z][^<>]*>/gi, '');
  } while (text !== before);
  return text;
}

const forms = /^(?:empty)?(?:circle|rect|roundRect|triangle|diamond|pin|arrow|line|none)$/i;
/** A sign with a name or with the points of its path. A picture has an address, so it does not come in. */
function sign(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((one) => sign(one) ?? 'none');
  if (typeof value !== 'string') return undefined;
  return forms.test(value) || value.startsWith('path://') ? value : 'circle';
}

const labelFields =
  'show position rotate align verticalAlign distance offset offsetCenter minAngle alignTo edgeDistance bleedMargin';

export function labelIn(value: unknown): Part | undefined {
  if (!isPart(value)) return undefined;
  const formatter = template(value['formatter']);
  const rich = isPart(value['rich'])
    ? record(Object.keys(value['rich']).map((name) => [name, {}]))
    : undefined;
  return record([...Object.entries(pick(value, labelFields)), ['formatter', formatter], ['rich', rich]]);
}

/** A color, or the first strong color of a gradient. */
export function paint(value: unknown, recolor: Recolor): string | undefined {
  if (typeof value === 'string') {
    if (isClear(value)) return 'transparent';
    return /^(?:auto|inherit|currentcolor|source|target|gradient)$/i.test(value) ? undefined : recolor(value);
  }
  for (const stop of parts(isPart(value) ? value['colorStops'] : undefined))
    if (typeof stop['color'] === 'string' && !isClear(stop['color'])) return recolor(stop['color']);
  return undefined;
}

const lineTypes: ReadonlySet<unknown> = new Set(['solid', 'dashed', 'dotted']);

function styleIn(value: unknown, recolor: Recolor): Part | undefined {
  if (!isPart(value)) return undefined;
  const color = paint(value['color'], recolor);
  const border = paint(value['borderColor'], recolor);
  return record([
    // The border of a shape is design, but a shape with only a border must stay visible.
    ['color', color === 'transparent' && border !== undefined ? border : color],
    ['color0', paint(value['color0'], recolor)],
    ['borderColor', border],
    ['borderColor0', paint(value['borderColor0'], recolor)],
    ['opacity', value['opacity'] === 0 ? 0 : undefined],
    ['type', lineTypes.has(value['type']) ? value['type'] : undefined],
    ['curveness', numberOf(value['curveness']) ?? undefined],
    ['width', numberOf(value['width']) ?? undefined],
  ]);
}

/** Design, or a thing that does not come in. The names of ECharts are regular. */
const refused =
  /^(?:font|shadow|textBorder|textShadow|animation|hover|border|background|progressive|large|image|emphasis|blur|select|state|cursor|link$|sublink|decal|opacity|rippleEffect|effect$|universalTransition|zlevel|legendHoverLink|labelLayout|roam|textStyle|smooth|silent|dataGroupId|childGroupId|clip|barMaxWidth|barMinWidth|barWidth|triggerEvent|renderMode|draggable|nodeClick)/;

/** A series, an entry of its data, or a part of one of them. */
export function seriesIn(value: Part, recolor: Recolor, depth = 0): Part {
  if (depth > deepest) throw new Error('The option has too many levels.');
  const next = (entry: unknown): unknown =>
    isPart(entry)
      ? seriesIn(entry, recolor, depth + 1)
      : Array.isArray(entry)
        ? entry.map((one: unknown) => next(one) ?? null)
        : plain(entry);
  return record(
    Object.entries(value).map(([key, entry]): [string, unknown] => {
      if (refused.test(key) || typeof entry === 'function') return [key, undefined];
      switch (key) {
        case 'name':
        case 'value':
        case 'id':
        case 'encode':
        case 'dimensions':
        case 'coords':
        case 'coord':
        case 'source':
          return [key, plain(entry)];
        case 'itemStyle':
        case 'lineStyle':
        case 'areaStyle':
          return [key, styleIn(entry, recolor)];
        case 'color':
          return [
            key,
            Array.isArray(entry)
              ? entry.map((one: unknown) => paint(one, recolor)).filter(Boolean)
              : paint(entry, recolor),
          ];
        case 'label':
        case 'edgeLabel':
        case 'endLabel':
        case 'upperLabel':
        case 'title':
        case 'detail':
        case 'axisLabel':
          return [key, labelIn(entry)];
        case 'labelLine':
        case 'breadcrumb':
        case 'splitLine':
        case 'axisTick':
        case 'anchor':
          return [key, isPart(entry) ? pick(entry, 'show splitNumber') : undefined];
        case 'pointer':
          return [key, isPart(entry) ? pick(entry, 'show length') : undefined];
        case 'progress':
          return [key, isPart(entry) ? pick(entry, 'show overlap') : undefined];
        case 'axisLine':
          return [key, isPart(entry) ? { bands: bandsIn(entry, recolor) } : undefined];
        case 'tooltip':
          return [key, tooltipIn(entry)];
        case 'symbolSize':
        case 'edgeSymbolSize':
          return [key, plain(entry)];
        case 'formatter':
          return [key, template(entry)];
        default:
          return [key, /symbol$|^icon$/i.test(key) ? sign(entry) : next(entry)];
      }
    }),
  );
}

/** The colored parts of a gauge: how far each one goes, and its color. */
function bandsIn(axisLine: Part, recolor: Recolor): unknown {
  const { lineStyle } = axisLine;
  const bands = items(isPart(lineStyle) ? lineStyle['color'] : undefined)
    .map((band) => [numberOf(items(band)[0]), paint(items(band)[1], recolor)])
    .filter(([end, color]) => end !== null && color !== undefined);
  return bands.length > 0 ? bands : undefined;
}

export function tooltipIn(value: unknown): Part | undefined {
  if (!isPart(value)) return undefined;
  const { trigger } = value;
  return record([
    ['show', typeof value['show'] === 'boolean' ? value['show'] : undefined],
    ['trigger', trigger === 'axis' || trigger === 'item' || trigger === 'none' ? trigger : undefined],
    ['formatter', template(value['formatter'])],
    ['valueFormatter', template(value['valueFormatter'])],
  ]);
}

const axisFields =
  'id type name min max inverse position offset gridIndex polarIndex parallelIndex boundaryGap scale interval ' +
  'splitNumber minInterval maxInterval logBase show alignTicks startValue dim left right top bottom width height orient ' +
  'startAngle endAngle clockwise';

export function axisIn(axis: Part): Part {
  const label = isPart(axis['axisLabel']) ? axis['axisLabel'] : {};
  const data = Array.isArray(axis['data'])
    ? axis['data'].map((entry: unknown) => (isPart(entry) ? textOf(entry['value']) : plain(entry)))
    : undefined;
  return record([
    ...Object.entries(pick(axis, axisFields)),
    ['data', data],
    [
      'axisLabel',
      record([
        ...Object.entries(pick(label, 'show rotate interval')),
        ['formatter', template(label['formatter'])],
      ]),
    ],
    ['splitLine', isPart(axis['splitLine']) ? pick(axis['splitLine'], 'show') : undefined],
  ]);
}

const visualFields =
  'type show min max range dimension seriesIndex seriesId precision splitNumber categories inverse text calculable ' +
  'minOpen maxOpen';

export function visualIn(map: Part, recolor: Recolor): Part {
  const channel = (value: unknown): Part | undefined => {
    if (!isPart(value)) return undefined;
    const { color } = value;
    const colors = isPart(color)
      ? record(Object.entries(color).map(([key, one]) => [key, paint(one, recolor)]))
      : (Array.isArray(color) ? color : [color]).map((one: unknown) => paint(one, recolor)).filter(Boolean);
    return record([
      ['color', Array.isArray(colors) && colors.length === 0 ? undefined : colors],
      ['symbolSize', plain(value['symbolSize'])],
    ]);
  };
  return record([
    ...Object.entries(pick(map, visualFields)),
    ['formatter', template(map['formatter'])],
    ['inRange', channel(map['inRange'] ?? (map['color'] ? { color: map['color'] } : undefined))],
    ['outOfRange', channel(map['outOfRange'])],
    [
      'pieces',
      Array.isArray(map['pieces'])
        ? parts(map['pieces']).map((piece) =>
            record([
              ...Object.entries(pick(piece, 'min max gt gte lt lte value label')),
              ['color', paint(piece['color'], recolor)],
            ]),
          )
        : undefined,
    ],
  ]);
}
