import type { ReactElement, ReactNode } from 'react';
import { given } from './given.ts';
import { InfoAfter } from './info-tip.tsx';

interface ChoiceTextProps {
  id: string;
  help: ReactNode;
  /** With it, the part around is no label: a press on the mark must not change the choice. */
  info?: ReactNode;
  /** The id of the input. */
  inputId?: string | undefined;
  children: ReactNode;
}

/** The text of a checkbox, a switch or a radio button, with its quiet second line. */
export function ChoiceText({ id, help, info, inputId, children }: ChoiceTextProps): ReactElement | null {
  if (!children) return null;
  const hasInfo = given(info);
  if (!help && !hasInfo) return <span className="nd-choice-text nd">{children}</span>;
  return (
    <span className="nd-choice-text nd">
      {hasInfo ? (
        <>
          <label id={`${id}t`} htmlFor={inputId} className="nd-choice-name nd">
            {children}
          </label>
          <InfoAfter nameId={`${id}t`} textId={`${id}i`}>
            {info}
          </InfoAfter>
        </>
      ) : (
        <span id={`${id}t`} className="nd-part nd">
          {children}
        </span>
      )}
      {help ? (
        <span id={`${id}h`} className="nd-choice-help nd">
          {help}
        </span>
      ) : null}
    </span>
  );
}

interface Names {
  id?: string | undefined;
  'aria-labelledby'?: string | undefined;
  'aria-describedby'?: string | undefined;
}

/** The label is around both lines, so the input says which one is its name. */
export function namesOf(id: string, help: ReactNode, info: ReactNode, own: Names): Names {
  const hasInfo = given(info);
  if (!help && !hasInfo) return {};
  return {
    ...(hasInfo ? { id: own.id ?? `${id}c` } : undefined),
    'aria-labelledby': own['aria-labelledby'] ?? `${id}t`,
    'aria-describedby': [help ? `${id}h` : '', hasInfo ? `${id}i` : '', own['aria-describedby']]
      .filter(Boolean)
      .join(' '),
  };
}
