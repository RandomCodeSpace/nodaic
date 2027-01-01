import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { Button } from './button.tsx';
import type { ButtonBase, Toned } from './button-types.ts';
import type { Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { given } from './given.ts';
import { ChevronDownIcon } from './icons.tsx';
import { toneOf, type Tone } from './tone.ts';
import { withRef } from './with-ref.ts';

export interface ChoiceMark {
  /** A shield is for what is permitted, a circle for all other states. */
  shape: 'shield' | 'circle';
  tone: Tone;
  /** An icon or one character in it, in the color of the ground. */
  icon?: ReactNode;
  /** What the mark says, for a screen reader. */
  label: string;
}

export type ChoiceButtonProps<Label extends ReactNode = ReactNode> = Omit<
  ButtonBase,
  'children' | 'aria-label'
> &
  Toned & {
    /** The name of what is chosen. */
    children: Title<Label>;
    /** The picture of what is chosen. */
    icon?: ReactNode;
    /** One or two states. Each mark lies over the end of the picture before it. A third one does not show. */
    marks?: readonly ChoiceMark[] | undefined;
    /** Quiet words after the name, for example a value that belongs to it. */
    detail?: ReactNode;
  };

const paths = {
  shield:
    'M13.67 9.21C13.67 12.75 11.19 14.52 8.24 15.55A.71.71 0 0 1 7.77 15.54C4.81 14.52 2.33 12.75 2.33 9.21V4.25A.71.71 0 0 1 3.04 3.54C4.46 3.54 6.23 2.69 7.46 1.62A.83.83 0 0 1 8.54 1.62C9.78 2.7 11.54 3.54 12.96 3.54A.71.71 0 0 1 13.67 4.25Z',
  circle: 'M.5 8.5a7.5 7.5 0 1 0 15 0a7.5 7.5 0 1 0-15 0Z',
};

const shapeOf = (mark: ChoiceMark | undefined): keyof typeof paths | undefined =>
  mark && (mark.shape === 'shield' ? 'shield' : 'circle');

/** A button that shows what is chosen, and opens the choice: a picture with its states, a name, quiet words and an arrow. */
export const ChoiceButton = withRef(function ChoiceButton<Label extends ReactNode>(
  { icon, marks, detail, className, children, ...rest }: ChoiceButtonProps<Label>,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const shown = marks?.slice(0, 2) ?? [];
  return (
    <Button {...rest} ref={ref} className={cx('nd-choice-button', className)}>
      {given(icon) || shown.length > 0 ? (
        <span className="nd-marked nd" aria-hidden="true">
          {given(icon) ? (
            <span className="nd-marked-picture nd" data-under={shapeOf(shown[0])}>
              {icon}
            </span>
          ) : null}
          {shown.map((mark, at) => (
            <span
              key={at === 0 ? 'first' : 'second'}
              className="nd-marked-mark nd"
              data-tone={toneOf(mark.tone, 'neutral')}
              data-under={shapeOf(shown[at + 1])}
            >
              <svg viewBox="0 0 16 17" className="nd-marked-shape nd">
                <path d={paths[shapeOf(mark) ?? 'circle']} />
              </svg>
              {given(mark.icon) ? <span className="nd-marked-glyph nd">{mark.icon}</span> : null}
            </span>
          ))}
        </span>
      ) : null}
      <span className="nd-choice-button-words nd">
        {children}
        {given(detail) ? <span className="nd-choice-button-detail nd"> {detail}</span> : null}
      </span>
      {shown.length > 0 ? (
        <span className="nd-hidden nd">, {shown.map(({ label }) => label).join(', ')}</span>
      ) : null}
      <ChevronDownIcon className="nd-choice-button-arrow nd" />
    </Button>
  );
});
