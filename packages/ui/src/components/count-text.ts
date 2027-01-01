import { useWords } from './words.tsx';

// A list can have a thousand counts, and it is slow to make one of these.
const formats = new Map<string, Intl.NumberFormat>();

/** A number with the sign for thousands of the language, for example "1,944". It keeps all digits after the point. */
export function countText(count: number, locale = 'en'): string {
  // The first format of a page costs 10 ms, and most counts are small.
  if (locale === 'en' && Number.isInteger(count) && count >= 0 && count < 1000) return String(count);
  const format = formats.get(locale) ?? new Intl.NumberFormat(locale, { maximumFractionDigits: 20 });
  formats.set(locale, format);
  return format.format(count);
}

/** The same in the language of `Translation`. The server knows it too, so both write the same text. */
export function useCountText(): (count: number) => string {
  const { locale } = useWords();
  return (count) => countText(count, locale);
}
