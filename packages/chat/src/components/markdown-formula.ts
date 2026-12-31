// It loads later: KaTeX. The browser draws the MathML, so there are few elements, no fonts to load and no styles.
import { render } from 'katex';

/** Draws a formula in an element. A formula with a fault shows its source. */
export function drawFormula(place: HTMLElement, formula: string, display: boolean): void {
  const box = document.createElement('span');
  try {
    render(formula, box, {
      output: 'mathml',
      displayMode: display,
      throwOnError: true,
      strict: 'ignore',
      trust: false,
      // A text can come from a program that nobody trusts.
      maxExpand: 500,
      maxSize: 20,
    });
    // Without the element around it, which is for the styles of KaTeX.
    place.replaceChildren(box.querySelector('math') ?? formula);
  } catch {
    place.textContent = formula;
  }
}
