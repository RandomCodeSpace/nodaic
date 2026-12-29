// Only a response header can restrict the pages that may frame this site.
export const pagePolicy =
  "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'";
export const headerPolicy = pagePolicy.replace(
  'require-trusted-types-for',
  "frame-ancestors 'none'; require-trusted-types-for",
);
