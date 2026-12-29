import type { DocsConfig } from '@nodaic/docs';

export default {
  name: 'Nodaic',
  url: 'https://randomcodespace.github.io/nodaic/',
  source: 'https://github.com/RandomCodeSpace/nodaic/blob/main/site/docs',
  mark: 'mark.tsx',
  components: '../packages',
  styles: {
    '@nodaic/chat': '@nodaic/chat/styles.css',
    '@nodaic/dates': '@nodaic/dates/styles.css',
    '@nodaic/table': '@nodaic/table/styles.css',
  },
} satisfies DocsConfig;
