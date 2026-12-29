export interface DocsConfig {
  name: string;
  /** Public address of the site, including its base path. */
  url: string;
  /** Address of the docs folder on GitHub. */
  source: string;
  /** A file with a component that draws the icon of the product, in the colors of the page. */
  mark?: string;
  /** Local folder with the component sources, relative to the site. */
  components: string;
  /**
   * Style files of more packages: the name of the package and its file, for example
   * `{ '@acme/charts': '@acme/charts/styles.css' }`. A page loads a file only if one of its examples
   * imports that package.
   */
  styles?: Record<string, string>;
}

/** The package that draws the diagrams. */
export const graph = '@nodaic/graph';

/** The address of the style file that the build makes for a package. */
export function styleUrl(name: string) {
  return '/assets/' + name.replace(/^@/, '').replaceAll('/', '-') + '.css';
}

export function basePath(config: DocsConfig) {
  return new URL(config.url).pathname.replace(/\/$/, '');
}
