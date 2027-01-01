// The heights of all items of a long list, also of the ones that are not in the page. Pure, so that it is easy to test.

/** So many heights have one sum. A question then needs some hundred steps, also in a list of 50,000 items. */
const group = 128;

export class Heights {
  #sizes = new Float64Array(0);
  #sums = new Float64Array(0);
  /** The first group with a sum that is not correct any more. */
  #from = 0;
  #count = 0;
  #total = 0;

  get count(): number {
    return this.#count;
  }

  /** The height of all items. */
  get total(): number {
    this.#add();
    return this.#total;
  }

  /** Takes the heights of a new list. */
  reset(count: number, sizeOf: (index: number) => number): void {
    if (this.#sizes.length < count) this.#sizes = new Float64Array(Math.max(count, this.#sizes.length * 2));
    for (let index = 0; index < count; index += 1) this.#sizes[index] = sizeOf(index);
    this.#count = count;
    this.#from = 0;
  }

  get(index: number): number {
    return index >= 0 && index < this.#count ? (this.#sizes[index] ?? 0) : 0;
  }

  set(index: number, size: number): void {
    if (index < 0 || index >= this.#count || this.#sizes[index] === size) return;
    this.#sizes[index] = size;
    this.#from = Math.min(this.#from, Math.floor(index / group));
  }

  /** The height of all items before this one. */
  before(index: number): number {
    const end = Math.min(Math.max(index, 0), this.#count);
    this.#add();
    const own = Math.floor(end / group);
    let sum = own > 0 ? (this.#sums[own - 1] ?? 0) : 0;
    for (let at = own * group; at < end; at += 1) sum += this.#sizes[at] ?? 0;
    return sum;
  }

  /** The item at this place, or the nearest one. */
  at(place: number): number {
    if (this.#count === 0) return 0;
    this.#add();
    let [low, high] = [0, Math.ceil(this.#count / group) - 1];
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((this.#sums[middle] ?? 0) > place) high = middle;
      else low = middle + 1;
    }
    let sum = low > 0 ? (this.#sums[low - 1] ?? 0) : 0;
    const end = Math.min((low + 1) * group, this.#count);
    for (let index = low * group; index < end; index += 1) {
      sum += this.#sizes[index] ?? 0;
      if (sum > place) return index;
    }
    return end - 1;
  }

  /** Each sum has all groups before it too. */
  #add(): void {
    const groups = Math.ceil(this.#count / group);
    if (this.#from >= groups && this.#from !== 0) return;
    if (this.#sums.length < groups) {
      const sums = new Float64Array(Math.max(groups, this.#sums.length * 2));
      sums.set(this.#sums);
      this.#sums = sums;
    }
    let sum = this.#from > 0 ? (this.#sums[this.#from - 1] ?? 0) : 0;
    for (let own = this.#from; own < groups; own += 1) {
      const end = Math.min((own + 1) * group, this.#count);
      for (let index = own * group; index < end; index += 1) sum += this.#sizes[index] ?? 0;
      this.#sums[own] = sum;
    }
    this.#total = sum;
    // Nothing to do until the next change. An empty list has no group.
    this.#from = Math.max(groups, 1);
  }
}
