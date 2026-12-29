import { useMemo, useState } from 'react';
import type { DateLimits } from './calendar.tsx';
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
  /** Why the text is not a possible date. */
  fault: string | undefined;
  /** Forgets the text and shows the value again. */
  forget: () => void;
}

/** A text field for a date. The text becomes a value when the user leaves the field or presses Enter. */
export function useTyped(
  value: IsoDate | null,
  onValue: (value: IsoDate | null) => void,
  { min, max, unavailable, locale = 'en' }: { [Name in keyof DateLimits]: DateLimits[Name] | undefined },
  text: DatesWords,
): Typed {
  const form = useMemo(() => dateForm(locale, text.letters), [locale, text]);
  const [typed, setTyped] = useState<string>();
  const [fault, setFault] = useState<string>();

  const forget = (): void => {
    setTyped(undefined);
    setFault(undefined);
  };
  const finish = (): void => {
    if (typed === undefined) return;
    const day = form.parse(typed);
    if (typed.trim() === '') {
      forget();
      if (value !== null) onValue(null);
    } else if (!day) {
      setFault(text.notDate(form.hint));
    } else if ((min && day < min) || (max && day > max) || unavailable?.(day)) {
      setFault(text.notPossible);
    } else {
      forget();
      if (day !== value) onValue(day);
    }
  };
  return {
    field: {
      value: typed ?? (value ? form.format(value) : ''),
      placeholder: form.hint,
      onChange: setTyped,
      onFinish: finish,
    },
    fault,
    forget,
  };
}
