---
title: Content policy
description: Serve the site with a strict Content Security Policy. Keep scripts, styles and fonts on your own server.
order: 3
---

## Set the response header

Send this header with each HTML response. Put the value on one line.

```http
Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; require-trusted-types-for 'script'
```

The browser can load files from the site. It blocks inline scripts, inline styles,
form submissions and pages inside frames.

> [!WARNING]
> This policy blocks all form submissions. If your app sends a form, set
> `form-action` to the address that receives it.

## Keep files local

Import the [look and font files](looks.md#choose-a-look) in your app. Put page
styles in a CSS file. Use a class for a state such as a selected row.
For a value that changes, such as progress, use an SVG attribute.

## Check the result

Run `pnpm --dir site build` and then `pnpm --dir site preview`.
Open the local address. In the browser developer tools, check the response
header for the page. Open Search and try a [button](components/actions/button.md).
Check the console for policy errors.

## Use a static host

Each page also has a policy in a `meta` element. This works on GitHub Pages.
Only the response header can set `frame-ancestors`. Use the header to block
other sites from putting the page in a frame.
