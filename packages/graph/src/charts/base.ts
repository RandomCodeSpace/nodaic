// The design of what all charts have: the axes, the tooltip and the texts.
import type { Part } from './json.ts';
import { numbersFor, widthOf, type Setting } from './setting.ts';
import type { Theme } from './theme.ts';

export const textStyle = ({ font, size, weight, dim }: Theme, color = dim): Part => ({
  fontFamily: font,
  fontSize: size,
  fontWeight: weight,
  color,
});

/** A thin edge in the color of the ground, for a text that can be on a line. */
export const halo = ({ canvas }: Theme): Part => ({ textBorderColor: canvas, textBorderWidth: 3 });

const none = { show: false };

/** An axis of values has the lines of the grid. An axis of categories has the line that the data stand on. */
export function axisStyle(theme: Theme, isBase: boolean): Part {
  return {
    axisLine: { show: isBase, lineStyle: { color: theme.axis, width: 1 } },
    axisTick: none,
    minorTick: none,
    minorSplitLine: none,
    splitArea: none,
    splitLine: { show: !isBase, lineStyle: { color: theme.grid, width: 1, type: 'solid' } },
    axisLabel: { ...textStyle(theme), margin: 8, hideOverlap: true },
    nameTextStyle: textStyle(theme),
    nameLocation: 'middle',
    nameGap: 10,
    axisPointer: { label: none },
    triggerEvent: false,
  };
}

/** The tooltip looks as the popups of the look. It is in the drawing, and its text is always only text. */
export function tooltipFor(setting: Setting, trigger: unknown, shadow: boolean): Part {
  const { theme, language } = setting;
  const { full } = numbersFor(language);
  return {
    show: trigger !== 'none',
    trigger,
    renderMode: 'richText',
    confine: true,
    enterable: false,
    transitionDuration: 0,
    backgroundColor: theme.float,
    borderColor: theme.floatLine,
    borderWidth: 1,
    borderRadius: theme.popupRadius,
    padding: [8, 11],
    shadowBlur: 0,
    shadowColor: 'transparent',
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    textStyle: { ...textStyle(theme, theme.ink), textShadowColor: 'transparent' },
    valueFormatter: (value: unknown): string =>
      Array.isArray(value) ? value.map(full).join('  ') : full(value),
    axisPointer: {
      type: shadow ? 'shadow' : 'line',
      animation: false,
      label: none,
      lineStyle: { color: theme.axis, width: 1, type: 'solid' },
      crossStyle: { color: theme.axis, width: 1, type: 'solid' },
      shadowStyle: { color: theme.axis, opacity: 0.14 },
    },
  };
}

/** For each option. Nothing moves, and a color of ECharts itself cannot come in. */
export function common(theme: Theme): Part {
  return {
    animation: false,
    stateAnimation: { duration: 0 },
    backgroundColor: 'transparent',
    color: theme.series,
    textStyle: textStyle(theme),
    hoverLayerThreshold: Infinity,
    progressive: 0,
    aria: { enabled: false },
  };
}

/** The space around a drawing. */
export const space = 8;

/**
 * The labels and the titles of the axes are inside of these edges. `beyond` is how far the last label of a row can go
 * over the end of its axis. ECharts shows different labels after it made room for them, so it can cut the last one.
 */
export const plot = (bottom = space, beyond = 0): Part => ({
  left: space,
  right: space + 4 + beyond,
  top: space + 2,
  bottom,
  outerBoundsMode: 'auto',
  outerBounds: { left: space, right: 4, top: space - 6, bottom },
  outerBoundsContain: 'all',
  show: false,
});

/** For `plot`: half of the widest label at the end of a row, without half of the place of its category. */
export function beyondEnd(
  labels: readonly string[],
  room: number,
  visible: number,
  setting: Setting,
): number {
  const { theme, width } = setting;
  const widest = labels.slice(-24).reduce((most, label) => Math.max(most, widthOf(label, theme)), 0);
  return Math.max(0, Math.ceil(Math.min(widest, room) / 2 - (width - 60) / visible / 2));
}

/** The parts of the zoom that are not complete, for ECharts. */
export function zoomFor({ axes, ranges }: Setting): Part[] {
  return axes.flatMap(({ id, target, indexes, labels }) => {
    const range = ranges.get(id);
    if (!range) return [];
    const [start, end] = range;
    return [
      {
        type: 'inside',
        id: `zoom-${id}`,
        [target]: [...indexes],
        start,
        end,
        // The values follow the visible categories. Between two number axes, they stay.
        filterMode: labels ? 'filter' : 'none',
        // The wheel and the pointer are ours: a plain wheel must scroll the page.
        disabled: true,
        zoomLock: true,
      },
    ];
  });
}
