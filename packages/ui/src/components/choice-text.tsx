import type { ReactElement, ReactNode } from 'react';

interface ChoiceTextProps {
  id: string;
  help: ReactNode;
  children: ReactNode;
}

/** The text of a checkbox, a switch or a radio button, with its quiet second line. */
export function ChoiceText({ id, help, children }: ChoiceTextProps): ReactElement | null {
  if (!children) return null;
  if (!help) return <span className="nd-choice-text nd">{children}</span>;
  return (
    <span className="nd-choice-text nd">
      <span id={`${id}t`} className="nd-part nd">
        {children}
      </span>
      <span id={`${id}h`} className="nd-choice-help nd">
        {help}
      </span>
    </span>
  );
}

interface Names {
  'aria-labelledby'?: string | undefined;
  'aria-describedby'?: string | undefined;
}

/** The label is around both lines, so the input says which one is its name. */
export function namesOf(id: string, help: ReactNode, own: Names): Names {
  if (!help) return {};
  return {
    'aria-labelledby': own['aria-labelledby'] ?? `${id}t`,
    'aria-describedby': [`${id}h`, own['aria-describedby']].filter(Boolean).join(' '),
  };
}
