import MiniSearch from 'minisearch';
import { searchOptions } from './search.ts';

export async function openIndex() {
  const response = await fetch(import.meta.env.BASE_URL + 'search.json');
  if (!response.ok) throw new Error('Cannot load the search index.');
  const index = MiniSearch.loadJSON(await response.text(), searchOptions);
  return (query: string) =>
    index
      .search(query)
      .slice(0, 12)
      .map((hit) => {
        const link = document.createElement('a');
        link.href = String(hit.id);
        link.textContent = String(hit.title);
        return link;
      });
}
