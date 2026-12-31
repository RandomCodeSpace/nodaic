import { expect, test } from 'vitest';
import { render } from 'vitest-browser-react';
import { Message } from '../src/index.ts';
import { setLook } from './setup.ts';

test.each(['ltr', 'rtl'] as const)(
  'the stop of running work goes from end to end of its line without a new layout: %s',
  async (dir) => {
    setLook('paper', 'light');
    document.documentElement.dataset['ndMotion'] = 'full';
    document.documentElement.dir = dir;
    await render(<Message from="assistant" state="waiting" />);
    const line = document.querySelector('.nd-chat-path')?.getBoundingClientRect() ?? new DOMRect();
    const travel = document
      .getAnimations()
      .find((each) => each instanceof CSSAnimation && each.animationName === 'nd-chat-travel');
    const effect = travel?.effect;
    if (!travel || !(effect instanceof KeyframeEffect) || !effect.target) throw new Error('Nothing moves.');
    const names = effect.getKeyframes().flatMap((frame) => Object.keys(frame));
    // The browser moves the picture of the stop. With a place such as `left`, it does the layout for each picture.
    expect(names.filter((name) => /inset|left|right|margin/.test(name))).toEqual([]);
    travel.pause();
    const at = (time: number): number => {
      travel.currentTime = time;
      const { translate, left, width } = getComputedStyle(effect.target ?? document.body, '::after');
      const start = Number.parseFloat(left) + (translate === 'none' ? 0 : Number.parseFloat(translate));
      return dir === 'ltr' ? start : line.width - start - Number.parseFloat(width);
    };
    expect(at(0)).toBeCloseTo(0, 0);
    const { width } = getComputedStyle(effect.target, '::after');
    expect(at(1599.9)).toBeCloseTo(line.width - Number.parseFloat(width), 0);
    document.documentElement.removeAttribute('dir');
    delete document.documentElement.dataset['ndMotion'];
  },
);
