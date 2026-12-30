import { describe, expect, test } from 'vitest';
import { closeCss } from '../../../scripts/closed-css.ts';

/** The form that the build gives to each selector. */
function formsOf(css: string): Record<string, string> {
  const built = closeCss(`@layer nodaic.parts { ${css} }`, 'test.css').replaceAll(/\s+/g, ' ');
  return Object.fromEntries(
    [...built.matchAll(/([^{};]+) \{(?:(?!\{|\}).)*?corner-shape: ([^;!]+?) !important/g)].map(
      ([, selector = '', form = '']) => [selector.trim(), form],
    ),
  );
}
const look = 'var(--nd-corner)';

// WHY: with a different form of a corner, a browser draws a path and not a simple box. It does this also for a part that
// draws nothing. In a long conversation, that was 12 of the 78 ms of the paint in a scroll. A part without a form is free.
describe('the form of a corner costs time, so only what a person sees has one', () => {
  test.each([
    ['a ground', 'background: var(--nd-fill)'],
    ['a border', 'border: 1px solid var(--nd-line)'],
    ['a shadow', 'box-shadow: var(--nd-edge-raised)'],
    ['a line around it', 'outline: 2px solid var(--nd-focus)'],
    ['a cut', 'overflow: hidden'],
  ])('%s', (_, draws) => {
    expect(formsOf(`.nd-a { border-radius: var(--nd-radius-m); ${draws} }`)).toEqual({ '.nd-a': look });
  });

  test.each([
    'border: 1px solid transparent; background: none; box-shadow: none; outline: 0; overflow: visible',
    // The bundler writes it like this.
    'border: 1px solid #0000; background: #0000',
  ])('a part that draws nothing has none, and its states that draw something have it: %s', (nothing) => {
    expect(
      formsOf(`.nd-a { border-radius: var(--nd-radius-m); ${nothing};
        &:hover { background: var(--nd-fill) }
        &[data-open] { color: red }
        &:focus-visible { outline: 2px solid var(--nd-focus) } }
        .nd-b { background: red }`),
    ).toEqual({ '&:hover': look, '&:focus-visible': look });
  });

  test('a state in a state, and a value of a state, do not say it again', () => {
    expect(
      formsOf(`.nd-a { border-radius: var(--nd-radius-m);
        &[data-chosen] { background: red }
        &[data-chosen='quiet'] { background: blue }
        @media (forced-colors: active) { &[data-chosen] { outline: 1px solid Highlight } } }`),
    ).toEqual({ '&[data-chosen]': look });
  });

  test('a size of a part has the form of the part', () => {
    expect(
      formsOf(`.nd-a { border-radius: var(--nd-radius-m); background: red;
        &[data-size='small'] { border-radius: var(--nd-radius-s) } }`),
    ).toEqual({ '.nd-a': look });
  });

  test('a part that is sometimes round says both, and one that is always round says nothing', () => {
    expect(
      formsOf(`.nd-a { border-radius: var(--nd-radius-m); background: red; &[data-round] { border-radius: 99rem } }
        .nd-dot { border-radius: 50%; background: red }`),
    ).toEqual({ '.nd-a': look, '&[data-round]': 'round' });
  });

  test('a part above it can have no form at rest, so a state does not inherit it', () => {
    expect(
      formsOf(`.nd-a { border-radius: inherit; &:focus-visible { outline: 2px solid var(--nd-focus) } }`),
    ).toEqual({ '&:focus-visible': look });
  });

  test('a picture is always cut', () => {
    expect(formsOf(`.nd-a > img { border-radius: var(--nd-radius-m) }`)).toEqual({ '.nd-a > img': look });
  });

  test('what the build cannot know, the file must say', () => {
    const part = '.nd-a { border-radius: var(--nd-radius-m);';
    expect(() => formsOf(`${part} }`)).toThrow('no rule of this file draws something on it');
    expect(formsOf(`${part} corner-shape: var(--nd-corner) }`)).toEqual({ '.nd-a': look });
    expect(formsOf(`${part} corner-shape: initial }`)).toEqual({});
    expect(formsOf(`${part} &[data-lit] { corner-shape: var(--nd-corner) } }`)).toEqual({
      '&[data-lit]': look,
    });
  });
});
