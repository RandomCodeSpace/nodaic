export interface DocsConfig {
  name: string;
  /** Public address of the site, including its base path. */
  url: string;
  /** Address of the docs folder on GitHub. */
  source: string;
  /** Local folder with the component sources, relative to the site. */
  components: string;
}

export function basePath(config: DocsConfig) {
  return new URL(config.url).pathname.replace(/\/$/, '');
}
