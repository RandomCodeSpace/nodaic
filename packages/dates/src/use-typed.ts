import { useMemo, useState } from 'react';
import { isOff, type Limits } from './calendar.tsx';
import type { IsoDate } from './iso.ts';
import { dateForm } from './locale.ts';
import type { DatesWords } from './words.tsx';

interface Typed {
  /** The attributes of the text field. */
  field: {
    value: string;
    placeholder: string;
    onChange: (text: string) => void;
    onFinish: () => void;
  };
  /** The value for a form while the user types. It is null if the text is not a possible date. */
  day: IsoDate | null;
  /** Why the text is not a possible date. The browser must know it immediately. */
  problem: string | undefined;
  /** The same for the user, from the moment when the user leaves the field. */
  fault: string | undefined;
  /** Forgets the text and shows the value again. */
  forget: () => void;
}

/** A text field for a date. The text becomes a value when the user leaves the field or presses Enter. */
export function useTyped(
  value: IsoDate | null,
  onValue: (value: IsoDate | null) => void,
  limits: Limits,
  text: DatesWords,
): Typed {
  const { locale = 'en' } = limits;
  const form = useMemo(() => dateForm(locale, text.letters), [locale, text]);
  const [typed, setTyped] = useState<string>();
  const [finished, setFinished] = useState(false);

  const forget = (): void => {
    setTyped(undefined);
    setFinished(false);
  };
  // A new value from the application replaces the text.
  const [last, setLast] = useState(value);
  if (last !== value) {
    setLast(value);
    forget();
  }

  const read = typed ? form.parse(typed) : undefined;
  const possible = read && !isOff(read, limits);
  const problem = !typed || possible ? undefined : read ? text.notPossible : text.notDate(form.hint);
  const day = typed === undefined ? value : possible ? read : null;
  const finish = (): void => {
    if (typed === undefined) return;
    if (problem) {
      setFinished(true);
      return;
    }
    forget();
    if (day !== value) onValue(day);
  };
  return {
    field: {
      value: typed ?? (value ? form.format(value) : ''),
      placeholder: form.hint,
      // Only white space is an empty field, also for `required`.
      onChange: (next) => {
        setTyped(next.trim() === '' ? '' : next);
      },
      onFinish: finish,
    },
    day,
    problem,
    fault: finished ? problem : undefined,
    forget,
  };
}
