/** The texts of `FindBar`. The search of a conversation and of files has the same ones. */
export const findEnglish = {
  nextHit: 'Next place',
  noResult: 'No result',
  /** The search looked only at a part of the text. */
  notAllLoaded: 'Not all loaded',
  placeOf: (place: number, count: number): string => `${String(place)} of ${String(count)}`,
  /** The other parts come, so the count can be larger. */
  placeOfMore: (place: number, count: number): string => `${String(place)} of ${String(count)}+`,
  previousHit: 'Previous place',
  searching: 'Searching',
};

export type FindWords = typeof findEnglish;
