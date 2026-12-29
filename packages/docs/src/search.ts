export const searchOptions = {
  fields: ['title', 'description', 'text'],
  storeFields: ['title'],
  searchOptions: { prefix: true, boost: { title: 4, description: 2 } },
};
