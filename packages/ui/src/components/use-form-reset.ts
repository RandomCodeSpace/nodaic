import { useEffect, useState, type RefObject } from 'react';

type FormElement = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/**
 * Runs after a reset of the form around the control, and renders the control again. Thus a value from
 * the application comes back, because the browser puts its first value into the element.
 */
export function useFormReset(control: RefObject<FormElement | null>, onReset?: () => void): void {
  const [, renderAgain] = useState({});
  useEffect(() => {
    const form = control.current?.form;
    const reset = (event: Event): void => {
      // The browser resets its own values after this event. The next render must come later.
      setTimeout(() => {
        if (event.defaultPrevented) return;
        renderAgain({});
        onReset?.();
      });
    };
    form?.addEventListener('reset', reset);
    return () => {
      form?.removeEventListener('reset', reset);
    };
  }, [control, onReset]);
}
